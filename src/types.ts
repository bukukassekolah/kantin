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
  takaranPerProduk: number;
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
