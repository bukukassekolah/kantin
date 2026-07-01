import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { 
  googleSignIn, 
  logout, 
  initAuth 
} from './lib/firebaseAuth';
import { 
  getOrCreateSpreadsheet, 
  fetchDatabase, 
  addTransaction, 
  addStockMovement, 
  addRecipeWithIngredients, 
  addDebt, 
  updateDebtStatusOnSheet,
  DatabaseState, 
  JurnalKasRow, 
  StockItem, 
  StockMovement, 
  Recipe, 
  Debt 
} from './lib/sheetsService';
import Header from './components/Header';
import DashboardTab from './components/DashboardTab';
import BukuKasTab from './components/BukuKasTab';
import ResepHppTab from './components/ResepHppTab';
import StokBahanTab from './components/StokBahanTab';
import UtangPiutangTab from './components/UtangPiutangTab';
import AiAssistantTab from './components/AiAssistantTab';
import LaporanTab from './components/LaporanTab';

import { 
  ShieldAlert, 
  LayoutDashboard, 
  FileSpreadsheet, 
  ChefHat, 
  Box, 
  Landmark, 
  Sparkles, 
  BarChart3, 
  Loader2, 
  Lock 
} from 'lucide-react';

export default function App() {
  // Theme state
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme-mode') === 'dark';
  });

  const [needsAuth, setNeedsAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme-mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme-mode', 'light');
    }
  }, [isDarkMode]);
  
  // Sheet Loading indicators
  const [spreadsheetId, setSpreadsheetId] = useState<string>('');
  const [isSheetsLoading, setIsSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState<string | null>(null);

  // Core sheets database state
  const [dbState, setDbState] = useState<DatabaseState | null>(null);
  const [currentOutletId, setCurrentOutletId] = useState<string>('OUTLET-01');
  const [currentUserRole, setCurrentUserRole] = useState<'owner' | 'kasir'>('owner');

  // Interactive views parameters
  const [activeTab, setActiveTab] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState(false);

  // Initialize auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        // Automatically fetch database once token is present
        loadDatabaseFlow(token, user);
      },
      () => {
        setNeedsAuth(true);
        setCurrentUser(null);
        setAccessToken(null);
        setDbState(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch or Setup sheet workbook flow
  const loadDatabaseFlow = async (token: string, user: User) => {
    setIsSheetsLoading(true);
    setSheetsError(null);
    try {
      const sheetId = await getOrCreateSpreadsheet(token, user);
      setSpreadsheetId(sheetId);
      
      const db = await fetchDatabase(token, sheetId);
      setDbState(db);

      // Default current outlet
      if (db.outlets.length > 0) {
        setCurrentOutletId(db.outlets[0].id);
      }
    } catch (err: any) {
      console.error('Failed to load Google Sheets Database:', err);
      setSheetsError(`Gagal menyambungkan BukuKas Database. Detail: ${err.message}`);
    } finally {
      setIsSheetsLoading(false);
    }
  };

  const handleLoginClick = async () => {
    setIsLoggingIn(true);
    setSheetsError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setAccessToken(result.accessToken);
        setCurrentUser(result.user);
        setNeedsAuth(false);
        await loadDatabaseFlow(result.accessToken, result.user);
      }
    } catch (err: any) {
      console.error('Google Sign-in failed:', err);
      // Let the fallback active state handle it
      setSheetsError('Gagal masuk menggunakan Google OAuth. Harap muat ulang dan periksa koneksi Anda.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogoutClick = async () => {
    if (!window.confirm('Keluar dari BukuKas Guardian sekarang?')) return;
    try {
      await logout();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleRefreshDatabase = async () => {
    if (!accessToken || !spreadsheetId) return;
    setIsSyncing(true);
    try {
      const db = await fetchDatabase(accessToken, spreadsheetId);
      setDbState(db);
    } catch (err: any) {
      alert('Gagal menyelaraskan database Google Sheet: ' + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Create Transaction
  const handleAddTransaction = async (trx: Omit<JurnalKasRow, 'No_Transaksi'>) => {
    if (!accessToken || !spreadsheetId || !dbState) return;
    setIsSyncing(true);
    try {
      // Create transactions
      const nextTrx = await addTransaction(accessToken, spreadsheetId, trx, dbState.jurnalKas.length);
      
      // Update local state instantly to avoid wait flickering
      setDbState(prev => prev ? {
        ...prev,
        jurnalKas: [nextTrx, ...prev.jurnalKas],
      } : null);

    } catch (err: any) {
      throw new Error(`Gagal menyimpan transaksi ke Google Sheets: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Add stock movement
  const handleAddStockMovement = async (mvt: { stockItemId: string; tipe: 'masuk' | 'keluar'; jumlah: number; tanggal: string }) => {
    if (!accessToken || !spreadsheetId || !dbState) return;
    setIsSyncing(true);
    try {
      await addStockMovement(accessToken, spreadsheetId, mvt, dbState.stockItems, dbState.stockMovements.length);
      
      // Reload whole db to fetch updated material units
      const db = await fetchDatabase(accessToken, spreadsheetId);
      setDbState(db);
    } catch (err: any) {
      throw new Error(`Gagal menyimpan logistik stock ke Sheets: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Add recipe formulation
  const handleAddRecipeObj = async (
    recipe: Omit<Recipe, 'id'>,
    ingredients: { stockItemId: string; takaranPerProduk: number }[]
  ) => {
    if (!accessToken || !spreadsheetId || !dbState) return;
    setIsSyncing(true);
    try {
      await addRecipeWithIngredients(
        accessToken,
        spreadsheetId,
        recipe,
        ingredients,
        dbState.recipes.length,
        dbState.recipeIngredients.length
      );
      
      // Reload DB
      const db = await fetchDatabase(accessToken, spreadsheetId);
      setDbState(db);
    } catch (err: any) {
      throw new Error(`Gagal menyisipkan formulasi resep baru: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Add Debt
  const handleAddDebtObj = async (debt: Omit<Debt, 'id'>) => {
    if (!accessToken || !spreadsheetId || !dbState) return;
    setIsSyncing(true);
    try {
      await addDebt(accessToken, spreadsheetId, debt, dbState.debts.length);
      
      // Refresh
      const db = await fetchDatabase(accessToken, spreadsheetId);
      setDbState(db);
    } catch (err: any) {
      throw new Error(`Gagal mendaftarkan arsip tagihan: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Settle Debt
  const handleMarkAsPaidObj = async (debtId: string, status: 'lunas' | 'belum') => {
    if (!accessToken || !spreadsheetId || !dbState) return;
    setIsSyncing(true);
    try {
      await updateDebtStatusOnSheet(accessToken, spreadsheetId, debtId, status, dbState.debts);
      
      // Refresh
      const db = await fetchDatabase(accessToken, spreadsheetId);
      setDbState(db);
    } catch (err: any) {
      throw new Error(`Gagal mengubah status pelunasan: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Nav items configuration
  const navigationItems = [
    { title: 'Dashboard', icon: LayoutDashboard, role: 'owner' },
    { title: 'Buku Kas', icon: FileSpreadsheet, role: 'all' },
    { title: 'Resep & HPP', icon: ChefHat, role: 'owner' },
    { title: 'Stok Bahan', icon: Box, role: 'all' },
    { title: 'Utang Piutang', icon: Landmark, role: 'owner' },
    { title: 'BukuKas AI', icon: Sparkles, role: 'owner' },
    { title: 'Laporan', icon: BarChart3, role: 'owner' },
  ];

  // Screen 1: Outer Welcome / Authentication Screen
  if (needsAuth) {
    return (
      <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#0A0F0D] flex flex-col justify-center items-center p-6 animate-fadeIn transition-colors duration-300">
        <div className="max-w-md w-full bg-white dark:bg-[#121A17] border border-gray-150 dark:border-[#23352F] rounded-3xl p-8 shadow-sm space-y-6 text-center transition-colors duration-305">
          {/* Brand Vector */}
          <div className="w-16 h-16 bg-[#0E4D3C] dark:bg-[#1B7A5C] text-white rounded-2xl flex items-center justify-center font-extrabold text-3xl mx-auto shadow-sm">
            B
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-[#0E4D3C] dark:text-[#52cfa4] tracking-tight">Koneksikan BukuKas</h1>
            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium leading-relaxed px-2">
              Business Guardian untuk mendeteksi kebocoran keuntungan dan meniadakan selisih kas produk menggunakan sinkronisasi database Google Sheets.
            </p>
          </div>

          <div className="bg-[#ECF5EF]/60 dark:bg-[#142d24] p-4 rounded-xl border border-[#1B7A5C]/20 dark:border-emerald-500/10 text-xs text-[#0E4D3C] dark:text-[#52cfa4] text-left space-y-2 font-medium">
            <span className="font-bold flex items-center gap-1">🔒 Keamanan & Integrasi Mandiri:</span>
            <p className="text-gray-500 dark:text-gray-400 leading-normal text-[11px]">
              - Data Anda disimpan di spreadsheet Google Anda sendiri secara transparan.<br />
              - Hak akses terbatas hanya menulis ke file yang Anda buat ("BukuKas_Database").
            </p>
          </div>

          {sheetsError && (
            <div className="text-xs font-semibold p-3.5 bg-red-50 text-red-650 border border-red-200 rounded-xl text-left flex items-start gap-1.5 leading-snug">
              <ShieldAlert className="w-5 h-5 shrink-0 text-red-500" />
              <span>{sheetsError}</span>
            </div>
          )}

          {/* Real Google GSI Styled button */}
          <button
            id="oauth-login-btn"
            onClick={handleLoginClick}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center gap-3 bg-[#0E4D3C] dark:bg-[#1B7A5C] hover:bg-[#125c48] dark:hover:bg-[#228f6e] cursor-pointer text-white font-bold p-3.5 rounded-2xl transition-all shadow-md active:scale-98 disabled:opacity-50"
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Daftar & Hubungkan...
              </>
            ) : (
              <>
                <svg className="w-4.5 h-4.5 bg-white p-0.5 rounded-sm shrink-0" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                </svg>
                Masuk dengan Google
              </>
            )}
          </button>

          {/* Solusi Masalah Login "Google Verification" */}
          <div className="pt-4 border-t border-gray-150 dark:border-[#23352F] text-left space-y-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span className="font-bold flex items-center gap-1 text-gray-700 dark:text-gray-300">💡 Tips Sukses Login:</span>
            <div className="bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-900/20 rounded-xl p-3 space-y-1.5">
              <p className="leading-relaxed">
                <strong>Cara Termudah (100% Berhasil):</strong> Masuk menggunakan email utama Anda <strong>tripurwojianto7@gmail.com</strong>. Akun ini adalah pemilik proyek Google Cloud dan diizinkan secara otomatis oleh Google.
              </p>
              <p className="leading-relaxed">
                <strong>Ingin menggunakan email lain (seperti kulinasystem@gmail.com)?</strong>
                <br />
                Anda harus mendaftarkannya terlebih dahulu sebagai <strong>Test User</strong> di Google Cloud Console:
                <ol className="list-decimal pl-4 mt-1 space-y-0.5">
                  <li>Buka <a href="https://console.cloud.google.com/apis/credentials/consent" target="_blank" rel="noreferrer" className="text-emerald-600 dark:text-[#52cfa4] underline font-semibold">GCP OAuth Consent Screen</a>.</li>
                  <li>Cari bagian <strong>Test users</strong> di bagian bawah halaman.</li>
                  <li>Klik <strong>Add Users</strong> dan masukkan email <code>kulinasystem@gmail.com</code> (atau email lainnya), lalu klik <strong>Save</strong>.</li>
                </ol>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Screen 2: Database Preparation loader
  if (isSheetsLoading || !dbState) {
    return (
      <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#0A0F0D] flex flex-col justify-center items-center gap-4 animate-fadeIn transition-colors duration-300">
        <Loader2 className="w-8 h-8 text-[#0E4D3C] dark:text-[#52cfa4] animate-spin" />
        <div className="text-center space-y-1">
          <p className="text-xs font-bold text-[#0E4D3C] dark:text-[#52cfa4] tracking-tight">Menghubungkan BukuKas Database...</p>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">BukuKas sedang memindai Drive untuk menyinkronkan data Buku_Kas_Database</p>
        </div>
      </div>
    );
  }

  // Screen 3: Normal Master Layout of the App
  // Filter navigation tabs with respect to permissions
  const activeNavItem = navigationItems[activeTab];
  const isTabRestrictedForKasir = currentUserRole === 'kasir' && activeNavItem.role === 'owner';

  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#0A0F0D] flex flex-col pb-12 transition-colors duration-300">
      {/* Header element */}
      <Header
        currentUser={currentUser!}
        onLogout={handleLogoutClick}
        outlets={dbState.outlets}
        currentOutletId={currentOutletId}
        onOutletChange={setCurrentOutletId}
        currentUserRole={currentUserRole}
        onRoleChange={(role) => {
          setCurrentUserRole(role);
          // If we restrict tabs, send user back to Buku Kas tab (index 1) which is permitted
          if (role === 'kasir' && navigationItems[activeTab].role === 'owner') {
            setActiveTab(1);
          }
        }}
        onRefreshDatabase={handleRefreshDatabase}
        isRefreshing={isSyncing}
        spreadsheetId={spreadsheetId}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* Main navigation bento-rails or tabs */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex flex-col md:flex-row gap-8">
        {/* Navigation Rail (Left 3 columns) */}
        <aside className="w-full md:w-64 shrink-0 no-print">
          <div className="bg-white dark:bg-[#121A17] rounded-3xl p-4 border border-gray-150 dark:border-[#23352F] shadow-xs space-y-1.5 sticky top-28 transition-colors duration-300">
            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest px-3 mb-2">Portal Menu Utama</p>
            {navigationItems.map((item, index) => {
              const isRestricted = currentUserRole === 'kasir' && item.role === 'owner';
              
              return (
                <button
                  key={index}
                  id={`nav-tab-${index}`}
                  onClick={() => {
                    if (isRestricted) {
                      alert('Akses Portal Ditutup: Hanya akun Owner yang dapat melihat menu intelijen dashboard BukuKas.');
                      return;
                    }
                    setActiveTab(index);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-2xl text-xs font-bold transition-all relative cursor-pointer ${
                    isRestricted ? 'opacity-40 hover:opacity-50 font-normal text-gray-450 dark:text-gray-550' : ''
                  } ${
                    activeTab === index && !isRestricted
                      ? 'bg-[#0E4D3C] dark:bg-[#1B7A5C] text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:bg-[#ECF5EF]/40 dark:hover:bg-[#1A2521] hover:text-gray-800 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  {isRestricted && (
                    <Lock className="w-3.5 h-3.5 text-gray-400" />
                  )}
                  {item.title === 'BukuKas AI' && !isRestricted && (
                    <span className="text-[9px] bg-yellow-400 text-gray-900 px-1.5 py-0.5 rounded-md font-extrabold shadow-3xs uppercase tracking-wide">AI</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Dynamic Tab Container (Right portion) */}
        <div className="flex-1 min-w-0">
          {isTabRestrictedForKasir ? (
            <div className="bg-white dark:bg-[#121A17] rounded-3xl p-8 border border-gray-150 dark:border-[#23352F] shadow-xs text-center space-y-4 max-w-lg mx-auto py-16 transition-colors duration-300">
              <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/20 text-[#D9822B] rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                🔒
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-850 dark:text-gray-100">Akses Terbatas: Mode Kasir</h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 leading-relaxed">
                  Akun Anda sedang login sebagai **Barista/Kasir**. Atas dasar keamanan finansial, dilarang mengakses analisa kebocoran keuntungan, rasio HPP resep rahasia, audit laporan keuangan, dan asisten AI.
                </p>
              </div>
              <div className="text-xs font-semibold p-3.5 rounded-xl bg-gray-50 dark:bg-[#1A2521] border dark:border-[#23352F] relative italic text-gray-500 dark:text-gray-400">
                Hubungi Owner Anda atau klik pengubah peran "Owner" di toolbar header untuk menguji portal intelijen secara lengkap.
              </div>
            </div>
          ) : (
            <>
              {activeTab === 0 && (
                <DashboardTab 
                  db={dbState} 
                  currentOutletId={currentOutletId} 
                  onNavigateToTab={setActiveTab} 
                />
              )}
              {activeTab === 1 && (
                <BukuKasTab 
                  db={dbState} 
                  currentOutletId={currentOutletId} 
                  onAddTransaction={handleAddTransaction}
                  isSubmitting={isSyncing}
                  currentUserRole={currentUserRole}
                />
              )}
              {activeTab === 2 && (
                <ResepHppTab 
                  db={dbState} 
                  currentOutletId={currentOutletId}
                  onAddRecipe={handleAddRecipeObj} 
                  isSubmitting={isSyncing}
                  currentUserRole={currentUserRole}
                />
              )}
              {activeTab === 3 && (
                <StokBahanTab 
                  db={dbState} 
                  currentOutletId={currentOutletId} 
                  onAddStockMovement={handleAddStockMovement}
                  isSubmitting={isSyncing}
                  currentUserRole={currentUserRole}
                />
              )}
              {activeTab === 4 && (
                <UtangPiutangTab 
                  db={dbState}
                  onAddDebt={handleAddDebtObj} 
                  onMarkAsPaid={handleMarkAsPaidObj}
                  isSubmitting={isSyncing}
                  currentUserRole={currentUserRole}
                />
              )}
              {activeTab === 5 && (
                <AiAssistantTab 
                  db={dbState} 
                  currentOutletId={currentOutletId} 
                />
              )}
              {activeTab === 6 && (
                <LaporanTab 
                  db={dbState} 
                  currentOutletId={currentOutletId} 
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
