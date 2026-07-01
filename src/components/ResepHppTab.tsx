import React, { useState } from 'react';
import { ChefHat, Plus, Trash2, Send, Percent, HelpCircle, AlertOctagon } from 'lucide-react';
import { DatabaseState, Recipe, RecipeIngredient, StockItem } from '../types';

interface ResepHppTabProps {
  db: DatabaseState;
  currentOutletId: string;
  onAddRecipe: (
    recipe: Omit<Recipe, 'id'>,
    ingredients: { stockItemId: string; takaranPerProduk: number }[]
  ) => Promise<void>;
  isSubmitting: boolean;
  currentUserRole: 'owner' | 'kasir';
}

export default function ResepHppTab({
  db,
  currentOutletId,
  onAddRecipe,
  isSubmitting,
  currentUserRole,
}: ResepHppTabProps) {
  // Formulation states
  const [namaProduk, setNamaProduk] = useState<string>('');
  const [hargaJual, setHargaJual] = useState<string>('');
  const [chosenIngredients, setChosenIngredients] = useState<{ stockItemId: string; takaranPerProduk: number }[]>([
    { stockItemId: '', takaranPerProduk: 0 }
  ]);

  const outletItems = db.stockItems.filter(item => item.outletId === currentOutletId);
  const isOwner = currentUserRole === 'owner';

  // Helper to approximate price of ingredient per gram / micro unit
  const getApproxPricePerGram = (id: string): number => {
    if (id === 'raw-01') return 250; // Beans
    if (id === 'raw-02') return 18;  // Susu Premium
    if (id === 'raw-03') return 25;  // Sugar Gula
    if (id === 'raw-04') return 1000; // Plastic cup
    return 200; // average default unit cost
  };

  // Calculate HPP of given item
  const getRecipeDetails = (r: Recipe) => {
    const rIngredients = db.recipeIngredients.filter(ri => ri.recipeId === r.id);
    const hpp = rIngredients.reduce((sum, ri) => {
      const price = getApproxPricePerGram(ri.stockItemId);
      return sum + (ri.takaranPerProduk * price);
    }, 0);

    const marginValue = r.hargaJual - hpp;
    const marginPercent = r.hargaJual > 0 ? (marginValue / r.hargaJual) * 100 : 0;
    const foodCostPercent = r.hargaJual > 0 ? (hpp / r.hargaJual) * 100 : 0;

    return {
      hpp,
      marginValue,
      marginPercent,
      foodCostPercent,
      ingredientsCount: rIngredients.length,
      ingredientsList: rIngredients.map(ri => {
        const item = db.stockItems.find(si => si.id === ri.stockItemId);
        return {
          nama: item ? item.namaBahan : 'Bahan Hilang',
          takaran: ri.takaranPerProduk,
          satuan: item ? item.satuan : '',
          biaya: ri.takaranPerProduk * getApproxPricePerGram(ri.stockItemId),
        };
      })
    };
  };

  // Add row of ingredient in creator form
  const handleAddIngredientRow = () => {
    const defaultIngId = outletItems.length > 0 ? outletItems[0].id : '';
    setChosenIngredients([...chosenIngredients, { stockItemId: defaultIngId, takaranPerProduk: 0 }]);
  };

  // Update ingredient row field value
  const handleUpdateIngredientRow = (index: number, field: 'stockItemId' | 'takaranPerProduk', value: any) => {
    const clone = [...chosenIngredients];
    if (field === 'stockItemId') {
      clone[index].stockItemId = value;
    } else {
      clone[index].takaranPerProduk = parseFloat(value) || 0;
    }
    setChosenIngredients(clone);
  };

  // Remove ingredient row from creator form
  const handleRemoveIngredientRow = (index: number) => {
    const clone = [...chosenIngredients];
    clone.splice(index, 1);
    setChosenIngredients(clone);
  };

  const handleCreateRecipeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaProduk.trim()) {
      alert('Nama produk kuliner tidak boleh kosong.');
      return;
    }
    const sellPrice = parseFloat(hargaJual);
    if (isNaN(sellPrice) || sellPrice <= 0) {
      alert('Harga jual produk harus bernilai lebih dari Rp 0.');
      return;
    }

    // Filter invalid selections
    const validIngredients = chosenIngredients.filter(ci => ci.stockItemId && ci.takaranPerProduk > 0);
    if (validIngredients.length === 0) {
      alert('BukuKas mewajibkan resep memiliki minimal satu takaran bahan baku yang valid.');
      return;
    }

    const recipeInfo: Omit<Recipe, 'id'> = {
      namaProduk: namaProduk.trim(),
      hargaJual: sellPrice,
      outletId: currentOutletId,
    };

    try {
      await onAddRecipe(recipeInfo, validIngredients);
      setNamaProduk('');
      setHargaJual('');
      setChosenIngredients([{ stockItemId: outletItems[0]?.id || '', takaranPerProduk: 0 }]);
      alert('Pencatatan HPP & Resep menu baru terekam! Sekarang database BukuKas Anda siap memvalidasi audit kebocoran porsi.');
    } catch (err: any) {
      alert('Gagal membuat resep baru: ' + err.message);
    }
  };

  const outletRecipes = db.recipes.filter(r => r.outletId === currentOutletId);

  // Formatting currency helper IDR
  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fadeIn">
      {/* Recipe List Board (Left 7 columns) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-sm">
          <div className="flex items-center justify-between border-b pb-4 mb-4">
            <div>
              <h3 className="font-bold text-[#0E4D3C] text-lg flex items-center gap-2">
                <ChefHat className="w-5 h-5" />
                Resep & Analisis HPP
              </h3>
              <p className="text-xs text-gray-400 mt-1">Daftar produk kuliner, komposisi penyusun, serta audit margin profit kotor.</p>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 bg-[#ECF5EF] text-[#1B7A5C] rounded-md border border-[#1B7A5C]/20">
              {outletRecipes.length} Menu Terdaftar
            </span>
          </div>

          <div className="space-y-6">
            {outletRecipes.map(r => {
              const details = getRecipeDetails(r);
              // Healthy food cost bounds are typically between 25% and 35%
              const foodCostType = details.foodCostPercent > 35 
                ? 'tinggi' 
                : details.foodCostPercent < 15 
                  ? 'sangat_hemat' 
                  : 'sehat';

              return (
                <div key={r.id} className="bg-gray-50 rounded-xl p-5 border border-gray-200/60 transition-all hover:border-[#1B7A5C]/15 shadow-2xs">
                  <div className="flex items-start justify-between border-b pb-3 mb-3.5">
                    <div>
                      <h4 className="font-extrabold text-gray-800 text-sm">{r.namaProduk}</h4>
                      <p className="text-[10px] text-gray-400 font-semibold font-mono mt-0.5">ID RESEP: {r.id}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold font-mono text-[#0E4D3C]">{formatIDR(r.hargaJual)}</p>
                      <p className="text-[10px] text-gray-400 font-semibold">Harga Jual Pokok</p>
                    </div>
                  </div>

                  {/* Financial Metrics */}
                  <div className="grid grid-cols-3 gap-3 text-center mb-4">
                    <div className="bg-white p-2 rounded-lg border border-gray-150">
                      <p className="text-[10px] text-gray-400 font-semibold uppercase">HPP Menu</p>
                      <p className="text-sm font-bold font-mono text-gray-800 mt-0.5">{formatIDR(details.hpp)}</p>
                    </div>
                    
                    <div className="bg-white p-2 rounded-lg border border-gray-150">
                      <p className="text-[10px] text-gray-400 font-semibold uppercase">Margin Kotor</p>
                      <p className="text-sm font-bold font-mono text-[#1B7A5C] mt-0.5">+{details.marginPercent.toFixed(0)}%</p>
                    </div>

                    <div className="bg-white p-2 rounded-lg border border-gray-150">
                      <p className="text-[10px] text-gray-400 font-semibold uppercase">Food Cost</p>
                      <span className={`text-[11px] font-bold inline-block px-1.5 py-0.5 rounded-md mt-1 ${
                        foodCostType === 'tinggi'
                          ? 'bg-amber-50 text-amber-700'
                          : foodCostType === 'sehat'
                            ? 'bg-[#ECF5EF] text-[#1B7A5C]'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {details.foodCostPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Ingredients breakdown */}
                  <div>
                    <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Komposisi Takaran Resep:</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {details.ingredientsList.map((ing, i) => (
                        <div key={i} className="bg-white px-3 py-2 rounded-lg border border-gray-100 flex items-center justify-between shadow-3xs font-medium">
                          <div>
                            <span className="font-semibold text-gray-700">{ing.nama}</span>
                            <span className="text-[10px] text-gray-400 font-bold font-mono ml-1">({ing.takaran} {ing.satuan})</span>
                          </div>
                          <span className="font-bold text-gray-500 font-mono text-[11px]">{formatIDR(ing.biaya)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
            
            {outletRecipes.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-12 italic font-semibold">
                Belum ada resep terdaftar di outlet pilihan. Gunakan form di sebelah kanan untuk menambahkan.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Recipe Creator Form (Right 5 columns) */}
      <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm space-y-6">
        <div>
          <h3 className="font-bold text-[#0E4D3C] text-base">Buat Resep & Kalkulasi HPP</h3>
          <p className="text-xs text-gray-400 mt-0.5">Definisikan menu Anda, takaran gram/ml, harga, untuk audit kebocoran otomatis.</p>
        </div>

        <form onSubmit={handleCreateRecipeSubmit} className="space-y-4">
          {/* Menu Name */}
          <div>
            <label htmlFor="nama-produk" className="block text-xs font-bold text-gray-500 mb-1">Nama Produk Kuliner</label>
            <input
              id="nama-produk"
              type="text"
              placeholder="mis: Avocado Latte Float"
              required
              value={namaProduk}
              onChange={(e) => setNamaProduk(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800 font-semibold"
            />
          </div>

          {/* Sell Price */}
          <div>
            <label htmlFor="harga-jual" className="block text-xs font-bold text-gray-500 mb-1">Harga Jual Pokok</label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-xs font-bold text-gray-400 font-mono">Rp</span>
              <input
                id="harga-jual"
                type="number"
                placeholder="25000"
                required
                value={hargaJual}
                onChange={(e) => setHargaJual(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-xs font-bold font-mono bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800"
              />
            </div>
          </div>

          {/* Dynamic Ingredients section */}
          <div className="space-y-2 border-t pt-2 shadow-3xs">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-gray-500 mb-1">Formulas Komposisi Bahan</label>
              <button
                id="add-ing-row-btn"
                type="button"
                onClick={handleAddIngredientRow}
                className="p-1 px-2.5 bg-[#ECF5EF] hover:bg-[#dcede1] text-[#0E4D3C] rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Bahan
              </button>
            </div>

            <div className="space-y-3.5 max-h-56 overflow-y-auto pr-1">
              {chosenIngredients.map((row, idx) => {
                const currentItem = outletItems.find(i => i.id === row.stockItemId);
                return (
                  <div key={idx} className="flex gap-2 items-center bg-gray-50 p-2.5 rounded-xl border border-gray-200">
                    {/* Material Selector */}
                    <div className="flex-1 min-w-0">
                      <select
                        aria-label="Pilih Bahan Baku"
                        value={row.stockItemId}
                        onChange={(e) => handleUpdateIngredientRow(idx, 'stockItemId', e.target.value)}
                        className="w-full text-xs bg-white border border-gray-250 p-2 rounded-lg font-semibold focus:outline-hidden text-gray-700"
                      >
                        <option value="">-- Pilih Bahan --</option>
                        {outletItems.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.namaBahan}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Dosage */}
                    <div className="w-24 relative">
                      <input
                        aria-label="Takaran Takaran"
                        type="number"
                        step="any"
                        placeholder="18"
                        required
                        value={row.takaranPerProduk || ''}
                        onChange={(e) => handleUpdateIngredientRow(idx, 'takaranPerProduk', e.target.value)}
                        className="w-full bg-white border border-gray-250 p-2 pr-8 rounded-lg text-xs font-mono font-bold focus:outline-hidden text-gray-800"
                      />
                      <span className="absolute right-2 top-2 text-[10px] font-bold text-gray-400 font-mono">
                        {currentItem ? currentItem.satuan : ''}
                      </span>
                    </div>

                    {/* Delete row */}
                    {chosenIngredients.length > 1 && (
                      <button
                        title="Hapus baris"
                        type="button"
                        onClick={() => handleRemoveIngredientRow(idx)}
                        className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Action submit button */}
          <button
            id="save-recipe-btn"
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-[#0E4D3C] hover:bg-[#155a47] font-bold text-xs text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-2"
          >
            <ChefHat className="w-4 h-4" />
            {isSubmitting ? 'Mencatat...' : 'Daftarkan Resep & Hitung HPP'}
          </button>
        </form>

        {/* HPP benchmark help */}
        <div className="bg-[#ECF5EF]/60 p-4 rounded-xl border border-[#1B7A5C]/20 text-xs text-gray-600 space-y-2">
          <h4 className="font-extrabold text-[#0E4D3C] flex items-center gap-1">
            <Percent className="w-4 h-4" />
            Aturan Emas Industri Kuliner:
          </h4>
          <p className="font-medium text-gray-500 text-[11px] leading-relaxed">
            HPP (Food Cost) ideal untuk bisnis minuman & kopi berkisar antara <span className="font-bold text-[#1B7A5C]">25% - 35%</span>. 
            Jika menyentuh di bawah 20%, kualitas menu di lapangan perlu diamati agar pelanggan tetap loyal. Jika di atas 40%, tingkat kebocoran porsi atau salah penetapan harga jual patut dievaluasi.
          </p>
        </div>
      </div>
    </div>
  );
}
