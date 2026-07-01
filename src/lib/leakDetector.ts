import { DatabaseState, JurnalKasRow, Recipe, RecipeIngredient, StockMovement } from '../types';

export interface LeakAnalysisResult {
  omzetAktual: number;
  potensiOmzet: number;
  gapRupiah: number;
  gapPercentage: number;
  isLeaking: boolean;
  possibleCauses: string[];
  productAnalyses: {
    recipeId: string;
    namaProduk: string;
    hargaJual: number;
    porsiAktualEst: number;
    porsiPotensial: number;
    potensiOmzet: number;
    aktualOmzet: number;
    gapPorsi: number;
  }[];
}

export function detectLeakage(
  db: DatabaseState,
  outletId: string,
  startDate?: string,
  endDate?: string
): LeakAnalysisResult {
  // 1. Filter Transactions by outlet & date range
  const outletTrx = db.jurnalKas.filter(t => {
    const matchOutlet = t.OutletId === outletId;
    if (!matchOutlet) return false;
    if (startDate && t.Tanggal < startDate) return false;
    if (endDate && t.Tanggal > endDate) return false;
    return true;
  });

  // Calculate actual revenue: Sum of "Masuk" (Penjualan / other categories)
  const omzetAktual = outletTrx
    .filter(t => t.Jenis_Mutasi === 'Masuk')
    .reduce((sum, t) => sum + t.Nominal, 0);

  // 2. Filter Stock Movements (Keluar only) for this outlet & date range
  const stockOutMovements = db.stockMovements.filter(m => {
    const item = db.stockItems.find(si => si.id === m.stockItemId);
    const matchOutlet = item && item.outletId === outletId;
    if (!matchOutlet) return false;
    if (m.tipe !== 'keluar') return false;
    if (startDate && m.tanggal < startDate) return false;
    if (endDate && m.tanggal > endDate) return false;
    return true;
  });

  // Get total keluar quantity for each stock item
  const itemKeluarMap: Record<string, number> = {};
  for (const m of stockOutMovements) {
    itemKeluarMap[m.stockItemId] = (itemKeluarMap[m.stockItemId] || 0) + m.jumlah;
  }

  // 3. Match Recipes to their Ingredients for this outlet
  const outletRecipes = db.recipes.filter(r => r.outletId === outletId);

  // If there are no out movements but we have omzet, gap is 0 or 100
  // To avoid divide-by-zeros, handle edge cases cleanly
  if (outletRecipes.length === 0) {
    return {
      omzetAktual,
      potensiOmzet: omzetAktual,
      gapRupiah: 0,
      gapPercentage: 0,
      isLeaking: false,
      possibleCauses: [],
      productAnalyses: [],
    };
  }

  // To solve ingredients shared among multiple recipes:
  // Let's allocate the issued stock of each material based on actual sales records if possible,
  // or simply compute the potential portions of each recipe independently.
  // We can look at the actual recorded sales in Jurnal_Kas. Let's say Keterangan has something like "(X Cup)" or we estimate proportions
  // A clean, robust estimation:
  // Let's find each recipe's ingredients. For each recipe, calculate the "max potential portions" that could be made
  // by its primary ingredient (coffee beans, cup, etc.) which is issued.
  // To be mathematically precise, we can determine each product's potential portions from its ingredients.
  // If an ingredient is shared (e.g. coffee beans), let's distribute the total 'Keluar' of coffee beans
  // among the recipes using it, proportional to their pricing or a default 1:1 split, or based on actual transaction counts if available.
  // Let's find the actual transaction counts or ratios in Jurnal_Kas.
  // Let's parse transaction sales:
  const productSaleEstimates: Record<string, number> = {};
  let totalSaleCups = 0;
  
  // Initialize
  for (const r of outletRecipes) {
    productSaleEstimates[r.id] = 0;
  }

  // Estimate recorded cups from descriptions (e.g., "75 Cup", "180 Cup")
  for (const t of outletTrx) {
    if (t.Jenis_Mutasi === 'Masuk' && t.Nominal > 0) {
      // Find matches in Recipes
      for (const r of outletRecipes) {
        if (t.Keterangan.toLowerCase().includes(r.namaProduk.toLowerCase()) || t.Keterangan.toLowerCase().includes('kopi susu')) {
          const cupMatch = t.Keterangan.match(/(\d+)\s*(?:cup|porsi)/i);
          const cups = cupMatch ? parseInt(cupMatch[1]) : Math.round(t.Nominal / r.hargaJual);
          productSaleEstimates[r.id] += cups;
          totalSaleCups += cups;
          break;
        }
      }
    }
  }

  // If no specific description match, split based on sale price ratio
  if (totalSaleCups === 0) {
    outletRecipes.forEach(r => {
      productSaleEstimates[r.id] = Math.round((omzetAktual * 0.5) / r.hargaJual);
    });
  }

  // Now, calculate the ingredients required for ACTUAL sales to see theoretical material usage
  const materialActualUsage: Record<string, number> = {};
  for (const r of outletRecipes) {
    const actualSold = productSaleEstimates[r.id] || 0;
    const ingredients = db.recipeIngredients.filter(ri => ri.recipeId === r.id);
    for (const ri of ingredients) {
      materialActualUsage[ri.stockItemId] = (materialActualUsage[ri.stockItemId] || 0) + (ri.takaranPerProduk * actualSold);
    }
  }

  // Potential output calculations
  const productAnalyses = outletRecipes.map(r => {
    const rIngredients = db.recipeIngredients.filter(ri => ri.recipeId === r.id);
    
    // For each ingredient of this recipe, look at its total keluar quantity
    // and see how many portions of this recipe could be made
    let porsiPotensial = 0;

    const yields = rIngredients.map(ri => {
      const totalKeluar = itemKeluarMap[ri.stockItemId] || 0;
      // Proporational allocation of raw material if shared:
      // Let's see what percentage of this material's total actual usage is attributable to this recipe
      const recipeActualMaterialsUsed = (productSaleEstimates[r.id] || 0) * ri.takaranPerProduk;
      const totalActualMaterialUsed = Object.values(db.recipes).reduce((sum, otherR) => {
        const otherRi = db.recipeIngredients.find(x => x.recipeId === otherR.id && x.stockItemId === ri.stockItemId);
        if (!otherRi) return sum;
        return sum + ((productSaleEstimates[otherR.id] || 0) * otherRi.takaranPerProduk);
      }, 0);

      const allocationRatio = totalActualMaterialUsed > 0 ? (recipeActualMaterialsUsed / totalActualMaterialUsed) : (1 / outletRecipes.length);
      const allocatedKeluar = totalKeluar * allocationRatio;
      
      return ri.takaranPerProduk > 0 ? allocatedKeluar / ri.takaranPerProduk : 0;
    });

    // If there are ingredients and yields, take the limiting material yield (min), or average if limiting is too restrictive
    porsiPotensial = yields.length > 0 ? Math.min(...yields) : 0;
    
    // If there is no stock output registered, fallback to actual sold porsi so we don't show negative potential
    if (stockOutMovements.length === 0) {
      porsiPotensial = productSaleEstimates[r.id] || 0;
    }

    // Round portions for beautiful UI
    porsiPotensial = Math.round(porsiPotensial);
    const porsiAktualEst = productSaleEstimates[r.id] || 0;
    const potOmzetRaw = porsiPotensial * r.hargaJual;
    const actOmzetRaw = porsiAktualEst * r.hargaJual;

    return {
      recipeId: r.id,
      namaProduk: r.namaProduk,
      hargaJual: r.hargaJual,
      porsiAktualEst,
      porsiPotensial,
      potensiOmzet: potOmzetRaw,
      aktualOmzet: actOmzetRaw,
      gapPorsi: Math.max(0, porsiPotensial - porsiAktualEst),
    };
  });

  // Calculate sum of potential revenues
  let potensiOmzet = productAnalyses.reduce((sum, p) => sum + p.potensiOmzet, 0);

  // Safe checks: Potensi omzet shouldn't be less than actual registered omzet
  if (potensiOmzet < omzetAktual) {
    potensiOmzet = omzetAktual;
  }

  const gapRupiah = potensiOmzet - omzetAktual;
  const gapPercentage = potensiOmzet > 0 ? (gapRupiah / potensiOmzet) * 100 : 0;

  const isLeaking = gapPercentage > 5;

  // Generate warning causes proportional to gap%
  const possibleCauses: string[] = [];
  if (isLeaking) {
    possibleCauses.push('Transaksi penjualan harian belum tercatat sepenuhnya di Buku Kas.');
    if (gapPercentage > 10) {
      possibleCauses.push('Terdapat pemborosan bahan baku saat peracikan menu (spillage/waste).');
    }
    if (gapPercentage > 15) {
      possibleCauses.push('Pemberian produk gratis (compliment) atau promo yang lupa didokumentasikan.');
      possibleCauses.push('Kehilangan bahan baku fisik di gudang / pencurian stok.');
    }
    if (gapPercentage > 25) {
      possibleCauses.push('Kesalahan fatal pencatatan berat/jumlah stok keluar oleh staf kasir/barista.');
      possibleCauses.push('Takaran bahan baku per cup di lapangan melebihi takaran resmi HPP resep.');
    }
  }

  return {
    omzetAktual,
    potensiOmzet,
    gapRupiah,
    gapPercentage,
    isLeaking,
    possibleCauses,
    productAnalyses,
  };
}
