import { User } from 'firebase/auth';

// Helper to make API calls to Google Drive & Sheets
async function googleFetch(url: string, token: string, options: RequestInit = {}) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text();
    console.error(`Google API Error on ${url}:`, errText);
    throw new Error(`Google API Gagal: ${res.statusText} (${res.status}). Detail: ${errText}`);
  }
  return res.json();
}

export interface JurnalKasRow {
  No_Transaksi: string;
  Tanggal: string;
  Waktu: string;
  Jenis_Mutasi: 'Masuk' | 'Keluar';
  Kategori: string;
  Nominal: number;
  Metode_Bayar: string;
  Keterangan: string;
  OutletId: string;
}

export interface StockItem {
  id: string;
  namaBahan: string;
  satuan: string;
  stokSaatIni: number;
  outletId: string;
}

export interface StockMovement {
  id: string;
  stockItemId: string;
  tipe: 'masuk' | 'keluar';
  jumlah: number;
  tanggal: string;
}

export interface Recipe {
  id: string;
  namaProduk: string;
  hargaJual: number;
  outletId: string;
}

export interface RecipeIngredient {
  id: string;
  recipeId: string;
  stockItemId: string;
  takaranPerProduk: number; // in gram/ml
}

export interface Debt {
  id: string;
  namaPihak: string;
  nominal: number;
  jatuhTempo: string;
  status: 'lunas' | 'belum';
  tipe: 'utang' | 'piutang';
}

export interface Outlet {
  id: string;
  namaOutlet: string;
}

export interface UserRow {
  id: string;
  nama: string;
  email: string;
  role: 'owner' | 'kasir';
  outletId: string;
}

export interface DatabaseState {
  spreadsheetId: string;
  jurnalKas: JurnalKasRow[];
  stockItems: StockItem[];
  stockMovements: StockMovement[];
  recipes: Recipe[];
  recipeIngredients: RecipeIngredient[];
  debts: Debt[];
  outlets: Outlet[];
  users: UserRow[];
}

const DATABASE_FILE_NAME = 'BukuKas_Database';

// Search and retrieve or create the database spreadsheet
export async function getOrCreateSpreadsheet(token: string, currentUser: User): Promise<string> {
  try {
    // 1. Search Google Drive for spreadsheet
    const query = encodeURIComponent(`name = '${DATABASE_FILE_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`);
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`;
    const searchResult = await googleFetch(searchUrl, token);
    
    if (searchResult.files && searchResult.files.length > 0) {
      return searchResult.files[0].id;
    }

    // 2. Not found, create it
    console.log('Database spreadsheet not found. Creating a new one...');
    const createUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
    const createBody = {
      properties: {
        title: DATABASE_FILE_NAME,
      },
      sheets: [
        { properties: { title: 'Jurnal_Kas' } },
        { properties: { title: 'StockItems' } },
        { properties: { title: 'StockMovements' } },
        { properties: { title: 'Recipes' } },
        { properties: { title: 'RecipeIngredients' } },
        { properties: { title: 'Debts' } },
        { properties: { title: 'Outlets' } },
        { properties: { title: 'Users' } },
      ],
    };
    
    const spreadsheet = await googleFetch(createUrl, token, {
      method: 'POST',
      body: JSON.stringify(createBody),
    });

    const spreadsheetId = spreadsheet.spreadsheetId;
    
    // 3. Populate headers & seed data
    await seedDatabase(token, spreadsheetId, currentUser);
    
    return spreadsheetId;
  } catch (error) {
    console.error('getOrCreateSpreadsheet Error:', error);
    throw error;
  }
}

// Seed sheets with demo data to showcase business intelligence
async function seedDatabase(token: string, spreadsheetId: string, currentUser: User) {
  const batchUpdateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;

  // Pre-configured assets
  const data = [
    // Headers
    { range: 'Jurnal_Kas!A1:I1', values: [['No_Transaksi', 'Tanggal', 'Waktu', 'Jenis_Mutasi', 'Kategori', 'Nominal', 'Metode_Bayar', 'Keterangan', 'OutletId']] },
    { range: 'StockItems!A1:E1', values: [['id', 'namaBahan', 'satuan', 'stokSaatIni', 'outletId']] },
    { range: 'StockMovements!A1:E1', values: [['id', 'stockItemId', 'tipe', 'jumlah', 'tanggal']] },
    { range: 'Recipes!A1:D1', values: [['id', 'namaProduk', 'hargaJual', 'outletId']] },
    { range: 'RecipeIngredients!A1:D1', values: [['id', 'recipeId', 'stockItemId', 'takaranPerProduk']] },
    { range: 'Debts!A1:F1', values: [['id', 'namaPihak', 'nominal', 'jatuhTempo', 'status', 'tipe']] },
    { range: 'Outlets!A1:B1', values: [['id', 'namaOutlet']] },
    { range: 'Users!A1:E1', values: [['id', 'nama', 'email', 'role', 'outletId']] },

    // Outlets Seed
    {
      range: 'Outlets!A2:B3',
      values: [
        ['OUTLET-01', 'Kopi Semesta - Tebet'],
        ['OUTLET-02', 'Kopi Semesta - Dago'],
      ],
    },
    // Users Seed
    {
      range: 'Users!A2:E3',
      values: [
        ['USER-01', currentUser.displayName || 'Owner BukuKas', currentUser.email || '', 'owner', 'OUTLET-01'],
        ['USER-02', 'Anisa Kasir', 'anisa@bukukas.com', 'kasir', 'OUTLET-01'],
      ],
    },
    // StockItems Seed
    {
      range: 'StockItems!A2:E5',
      values: [
        ['raw-01', 'Espresso Beans Roasted', 'gram', '640', 'OUTLET-01'], // 5000 in, 4360 out -> 640 remaining
        ['raw-02', 'Susu UHT Premium', 'ml', '1200', 'OUTLET-01'],       // 10000 in, 8800 out -> 1200 remaining
        ['raw-03', 'Gula Aren Cair', 'ml', '1500', 'OUTLET-01'],         // 2000 in, 500 out -> 1500 remaining
        ['raw-04', 'Cup & Lid Plastik', 'unit', '10', 'OUTLET-01'],       // 100 in, 90 out -> 10 remaining (Stok Menipis!)
      ],
    },
    // StockMovements Seed
    {
      range: 'StockMovements!A2:E13',
      values: [
        // Stock Inputs
        ['mvt-01', 'raw-01', 'masuk', '5000', '2026-06-14'],
        ['mvt-02', 'raw-02', 'masuk', '10000', '2026-06-14'],
        ['mvt-03', 'raw-03', 'masuk', '2000', '2026-06-14'],
        ['mvt-04', 'raw-04', 'masuk', '100', '2026-06-14'],

        // Stock Outputs (Used for coffee cups)
        // Let's assume we used some stock
        ['mvt-05', 'raw-01', 'keluar', '4360', '2026-06-19'], // 4.36kg coffee beans issued from stock
        ['mvt-06', 'raw-02', 'keluar', '8800', '2026-06-19'], // 8.8L susu issued
        ['mvt-07', 'raw-03', 'keluar', '500', '2026-06-19'],  // 500ml sugar
        ['mvt-08', 'raw-04', 'keluar', '90', '2026-06-19'],   // 90 cups issued
      ],
    },
    // Recipes Seed
    {
      range: 'Recipes!A2:D3',
      values: [
        ['rec-01', 'Es Kopi Susu Aren', '20000', 'OUTLET-01'],
        ['rec-02', 'Double Espresso', '15000', 'OUTLET-01'],
      ],
    },
    // RecipeIngredients Seed
    {
      range: 'RecipeIngredients!A2:D5',
      values: [
        // rec-01 (Kopi Susu Aren) requires: 18g beans, 150ml milk, 20ml sugar, 1 cup
        ['ri-01', 'rec-01', 'raw-01', '18'],
        ['ri-02', 'rec-01', 'raw-02', '150'],
        ['ri-03', 'rec-01', 'raw-03', '20'],
        ['ri-04', 'rec-01', 'raw-04', '1'],
      ],
    },
    // Debts Seed
    {
      range: 'Debts!A2:F3',
      values: [
        ['deb-01', 'Supplier Kopi Origin', '450000', '2026-06-25', 'belum', 'utang'],
        ['deb-02', 'Gofood (Kantor Pajak)', '890000', '2026-06-21', 'belum', 'piutang'],
      ],
    },
    // Jurnal_Kas Transactions Seed (6 days of transactions)
    // We want to simulate a leak!
    // If 4360g coffee beans were issued for OUTLET-01, divided by 18g/cup = 242 potential cups.
    // Let's assume some are registered, but let's make a big discrepancy on June 19.
    // 242 cups * Rp 20,000 = Rp 4,840,000 potential revenue.
    // Let's record only 180 cups in Jurnal_Kas (Rp 3,600,000 actual revenue), leaving a ~34% gap!
    {
      range: 'Jurnal_Kas!A2:I9',
      values: [
        ['TRX-00001', '2026-06-15', '09:00:00', 'Masuk', 'Penjualan', '1500000', 'QRIS', 'Omzet Harian - 75 Cup Kopi Susu', 'OUTLET-01'],
        ['TRX-00002', '2026-06-16', '18:30:00', 'Masuk', 'Penjualan', '1800000', 'Tunai', 'Omzet Harian - 90 Cup Kopi Susu', 'OUTLET-01'],
        ['TRX-00003', '2026-06-16', '20:15:00', 'Keluar', 'Sewa Tempat', '500000', 'Transfer', 'Biaya kebersihan dan dekorasi bulanan', 'OUTLET-01'],
        ['TRX-00004', '2026-06-17', '14:20:00', 'Masuk', 'Penjualan', '2100000', 'GoFood', 'Laporan Penerimaan Pesanan', 'OUTLET-01'],
        ['TRX-00005', '2026-06-18', '21:00:00', 'Masuk', 'Penjualan', '2400000', 'QRIS', 'Omzet Masuk Toko', 'OUTLET-01'],
        ['TRX-00006', '2026-06-19', '17:45:00', 'Masuk', 'Penjualan', '3600000', 'QRIS', 'Omzet Harian Toko (180 Cup)', 'OUTLET-01'], // Leak is here: 180 cups recorded, but 242 potential packages used!
        ['TRX-00007', '2026-06-19', '21:10:00', 'Keluar', 'Gaji Karyawan', '800000', 'Transfer', 'Gaji harian barista part-time', 'OUTLET-01'],
        ['TRX-00008', '2026-06-20', '15:30:00', 'Masuk', 'Penjualan', '1250000', 'Transfer', 'Pencatatan omzet harian siang', 'OUTLET-01'],
      ],
    },
  ];

  const body = {
    valueInputOption: 'USER_ENTERED',
    data,
  };

  await googleFetch(batchUpdateUrl, token, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// Fetch the entire database in one batch call
export async function fetchDatabase(token: string, spreadsheetId: string): Promise<DatabaseState> {
  const ranges = [
    'Jurnal_Kas!A2:I1000',
    'StockItems!A2:E200',
    'StockMovements!A2:E1000',
    'Recipes!A2:D200',
    'RecipeIngredients!A2:D1000',
    'Debts!A2:F200',
    'Outlets!A2:B50',
    'Users!A2:E50',
  ];

  const rangesQuery = ranges.map(r => `ranges=${encodeURIComponent(r)}`).join('&');
  const batchGetUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${rangesQuery}&valueRenderOption=FORMATTED_VALUE`;
  const result = await googleFetch(batchGetUrl, token);

  const valueRanges = result.valueRanges || [];

  const parseRow = (rangeData: any[] | undefined): any[] => rangeData || [];

  const jurnalKas: JurnalKasRow[] = parseRow(valueRanges[0]?.values).map((row: any) => ({
    No_Transaksi: row[0] || '',
    Tanggal: row[1] || '',
    Waktu: row[2] || '',
    Jenis_Mutasi: (row[3] || 'Masuk') as 'Masuk' | 'Keluar',
    Kategori: row[4] || '',
    Nominal: parseFloat((row[5] || '0').replace(/[^0-9.-]+/g, '')) || 0,
    Metode_Bayar: row[6] || '',
    Keterangan: row[7] || '',
    OutletId: row[8] || '',
  }));

  const stockItems: StockItem[] = parseRow(valueRanges[1]?.values).map((row: any) => ({
    id: row[0] || '',
    namaBahan: row[1] || '',
    satuan: row[2] || '',
    stokSaatIni: parseFloat(row[3]) || 0,
    outletId: row[4] || '',
  }));

  const stockMovements: StockMovement[] = parseRow(valueRanges[2]?.values).map((row: any) => ({
    id: row[0] || '',
    stockItemId: row[1] || '',
    tipe: (row[2] || 'masuk') as 'masuk' | 'keluar',
    jumlah: parseFloat(row[3]) || 0,
    tanggal: row[4] || '',
  }));

  const recipes: Recipe[] = parseRow(valueRanges[3]?.values).map((row: any) => ({
    id: row[0] || '',
    namaProduk: row[1] || '',
    hargaJual: parseFloat((row[2] || '0').replace(/[^0-9.-]+/g, '')) || 0,
    outletId: row[3] || '',
  }));

  const recipeIngredients: RecipeIngredient[] = parseRow(valueRanges[4]?.values).map((row: any) => ({
    id: row[0] || '',
    recipeId: row[1] || '',
    stockItemId: row[2] || '',
    takaranPerProduk: parseFloat(row[3]) || 0,
  }));

  const debts: Debt[] = parseRow(valueRanges[5]?.values).map((row: any) => ({
    id: row[0] || '',
    namaPihak: row[1] || '',
    nominal: parseFloat((row[2] || '0').replace(/[^0-9.-]+/g, '')) || 0,
    jatuhTempo: row[3] || '',
    status: (row[4] || 'belum') as 'lunas' | 'belum',
    tipe: (row[5] || 'utang') as 'utang' | 'piutang',
  }));

  const outlets: Outlet[] = parseRow(valueRanges[6]?.values).map((row: any) => ({
    id: row[0] || '',
    namaOutlet: row[1] || '',
  }));

  const users: UserRow[] = parseRow(valueRanges[7]?.values).map((row: any) => ({
    id: row[0] || '',
    nama: row[1] || '',
    email: row[2] || '',
    role: (row[3] || 'kasir') as 'owner' | 'kasir',
    outletId: row[4] || '',
  }));

  return {
    spreadsheetId,
    jurnalKas,
    stockItems,
    stockMovements,
    recipes,
    recipeIngredients,
    debts,
    outlets,
    users,
  };
}

// Append Row utility
export async function addRowToSheet(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  range: string,
  rowData: any[]
): Promise<void> {
  const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName + '!' + range)}:append?valueInputOption=USER_ENTERED`;
  const body = {
    values: [rowData],
  };
  await googleFetch(appendUrl, token, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// Update multiple rows (e.g. edit cell or overwrite whole sheet)
export async function updateValueRange(
  token: string,
  spreadsheetId: string,
  range: string,
  values: any[][]
): Promise<void> {
  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  const body = {
    values,
  };
  await googleFetch(updateUrl, token, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

// Specifically write all StockItems or rewrite to update quantities
export async function updateStockItemsList(
  token: string,
  spreadsheetId: string,
  items: StockItem[]
): Promise<void> {
  const range = 'StockItems!A2:E200';
  const values = items.map(item => [item.id, item.namaBahan, item.satuan, item.stokSaatIni, item.outletId]);
  
  // Clear first or just overwrite
  await updateValueRange(token, spreadsheetId, range, values);
}

// Add transaction with autoincrement No_Transaksi
export async function addTransaction(
  token: string,
  spreadsheetId: string,
  trx: Omit<JurnalKasRow, 'No_Transaksi'>,
  currentTrxCount: number
): Promise<JurnalKasRow> {
  const nextTrxNum = currentTrxCount + 1;
  const noTrans = `TRX-${String(nextTrxNum).padStart(5, '0')}`;
  
  const fullTrx: JurnalKasRow = {
    No_Transaksi: noTrans,
    ...trx,
  };

  await addRowToSheet(token, spreadsheetId, 'Jurnal_Kas', 'A:I', [
    fullTrx.No_Transaksi,
    fullTrx.Tanggal,
    fullTrx.Waktu,
    fullTrx.Jenis_Mutasi,
    fullTrx.Kategori,
    fullTrx.Nominal,
    fullTrx.Metode_Bayar,
    fullTrx.Keterangan,
    fullTrx.OutletId,
  ]);

  return fullTrx;
}

// Add stock movement & update stock item current value
export async function addStockMovement(
  token: string,
  spreadsheetId: string,
  movement: Omit<StockMovement, 'id'>,
  items: StockItem[],
  totalMovementsCount: number
): Promise<void> {
  const id = `MVT-${String(totalMovementsCount + 1).padStart(5, '0')}`;
  
  // Write movement row
  await addRowToSheet(token, spreadsheetId, 'StockMovements', 'A:E', [
    id,
    movement.stockItemId,
    movement.tipe,
    movement.jumlah,
    movement.tanggal,
  ]);

  // Adjust stock item level
  const updatedItems = items.map(item => {
    if (item.id === movement.stockItemId) {
      const delta = movement.tipe === 'masuk' ? movement.jumlah : -movement.jumlah;
      return {
        ...item,
        stokSaatIni: Math.max(0, item.stokSaatIni + delta),
      };
    }
    return item;
  });

  await updateStockItemsList(token, spreadsheetId, updatedItems);
}

// Add recipe
export async function addRecipeWithIngredients(
  token: string,
  spreadsheetId: string,
  recipe: Omit<Recipe, 'id'>,
  ingredients: { stockItemId: string; takaranPerProduk: number }[],
  totalRecipesCount: number,
  totalIngredientsCount: number
): Promise<void> {
  const recipeId = `REC-${String(totalRecipesCount + 1).padStart(3, '0')}`;
  
  // 1. Add recipe
  await addRowToSheet(token, spreadsheetId, 'Recipes', 'A:D', [
    recipeId,
    recipe.namaProduk,
    recipe.hargaJual,
    recipe.outletId,
  ]);

  // 2. Add ingredients
  let ingIdx = totalIngredientsCount + 1;
  for (const ing of ingredients) {
    const id = `RI-${String(ingIdx++).padStart(4, '0')}`;
    await addRowToSheet(token, spreadsheetId, 'RecipeIngredients', 'A:D', [
      id,
      recipeId,
      ing.stockItemId,
      ing.takaranPerProduk,
    ]);
  }
}

// Add Debt
export async function addDebt(
  token: string,
  spreadsheetId: string,
  debt: Omit<Debt, 'id'>,
  totalDebtsCount: number
): Promise<void> {
  const id = `DEB-${String(totalDebtsCount + 1).padStart(4, '0')}`;
  await addRowToSheet(token, spreadsheetId, 'Debts', 'A:F', [
    id,
    debt.namaPihak,
    debt.nominal,
    debt.jatuhTempo,
    debt.status,
    debt.tipe,
  ]);
}

// Update Debt Status
export async function updateDebtStatusOnSheet(
  token: string,
  spreadsheetId: string,
  debtId: string,
  status: 'lunas' | 'belum',
  allDebts: Debt[]
): Promise<void> {
  const updatedDebts = allDebts.map(d => {
    if (d.id === debtId) {
      return { ...d, status };
    }
    return d;
  });

  const range = 'Debts!A2:F200';
  const values = updatedDebts.map(d => [d.id, d.namaPihak, d.nominal, d.jatuhTempo, d.status, d.tipe]);
  await updateValueRange(token, spreadsheetId, range, values);
}
