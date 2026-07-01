import React from 'react';
import { User } from 'firebase/auth';
import { LogOut, RefreshCw, ShieldCheck, UserCheck, Store, Sun, Moon } from 'lucide-react';
import { Outlet } from '../types';

interface HeaderProps {
  currentUser: User;
  onLogout: () => void;
  outlets: Outlet[];
  currentOutletId: string;
  onOutletChange: (id: string) => void;
  currentUserRole: 'owner' | 'kasir';
  onRoleChange: (role: 'owner' | 'kasir') => void;
  onRefreshDatabase: () => void;
  isRefreshing: boolean;
  spreadsheetId: string;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export default function Header({
  currentUser,
  onLogout,
  outlets,
  currentOutletId,
  onOutletChange,
  currentUserRole,
  onRoleChange,
  onRefreshDatabase,
  isRefreshing,
  spreadsheetId,
  isDarkMode,
  onToggleDarkMode,
}: HeaderProps) {
  const activeOutlet = outlets.find(o => o.id === currentOutletId);

  return (
    <header className="bg-white dark:bg-[#121A17] border-b border-gray-150 dark:border-[#23352F] sticky top-0 z-40 shadow-xs px-6 py-4 transition-all duration-300">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Branding */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#0E4D3C] dark:bg-[#1B7A5C] rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-sm">
            B
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0E4D3C] dark:text-[#52cfa4] tracking-tight flex items-center gap-2">
              BukuKas <span className="text-xs bg-[#ECF5EF] dark:bg-[#142d24] text-[#1B7A5C] dark:text-[#52cfa4] font-semibold px-2 py-0.5 rounded-full border border-[#1B7A5C]/20 dark:border-emerald-500/20">Business Guardian</span>
            </h1>
            <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">Intelijen Kebocoran Untung UMKM Kuliner</p>
          </div>
        </div>

        {/* Controllers */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
          {/* Outlet Selector */}
          <div className="flex items-center gap-2 bg-[#F7F8F5] dark:bg-[#1A2521] border border-gray-200 dark:border-[#23352F] px-3 py-1.5 rounded-lg text-sm text-gray-700 dark:text-gray-300 transition-all duration-300">
            <Store className="w-4 h-4 text-[#1B7A5C] dark:text-[#52cfa4]" />
            <select
              id="outlet-selector"
              value={currentOutletId}
              onChange={(e) => onOutletChange(e.target.value)}
              className="bg-transparent focus:outline-hidden font-semibold cursor-pointer text-gray-800 dark:text-white"
            >
              {outlets.map((o) => (
                <option key={o.id} value={o.id} className="bg-white dark:bg-[#121A17] text-gray-800 dark:text-white">
                  {o.namaOutlet}
                </option>
              ))}
            </select>
          </div>

          {/* Role Switcher */}
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-[#1A2521] p-0.5 rounded-lg border border-gray-200 dark:border-[#23352F] text-xs text-gray-600 dark:text-gray-450 transition-all duration-300">
            <button
              id="switch-owner-btn"
              onClick={() => onRoleChange('owner')}
              className={`px-3 py-1 rounded-md transition-all font-semibold flex items-center gap-1 ${
                currentUserRole === 'owner'
                  ? 'bg-white dark:bg-[#0E4D3C] text-[#0E4D3C] dark:text-white shadow-xs'
                  : 'hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Owner
            </button>
            <button
              id="switch-kasir-btn"
              onClick={() => onRoleChange('kasir')}
              className={`px-3 py-1 rounded-md transition-all font-semibold flex items-center gap-1 ${
                currentUserRole === 'kasir'
                  ? 'bg-white dark:bg-[#0E4D3C] text-gray-800 dark:text-white shadow-xs'
                  : 'hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Kasir
            </button>
          </div>

          {/* Refresh Action */}
          <button
            id="refresh-db-btn"
            onClick={onRefreshDatabase}
            disabled={isRefreshing}
            className="p-2 rounded-lg bg-gray-50 dark:bg-[#1A2521] border border-gray-200 dark:border-[#23352F] hover:bg-[#ECF5EF] dark:hover:bg-[#0E4D3C] hover:border-[#1B7A5C]/20 dark:hover:border-emerald-500/20 transition-all text-gray-600 dark:text-gray-300 hover:text-[#1B7A5C] dark:hover:text-[#52cfa4] disabled:opacity-50 cursor-pointer"
            title="Sinkronkan dengan Google Sheets"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#1B7A5C]' : ''}`} />
          </button>

          {/* Theme Switcher Button */}
          <button
            id="theme-toggle-btn"
            onClick={onToggleDarkMode}
            className="p-2 rounded-lg bg-gray-50 dark:bg-[#1A2521] border border-gray-200 dark:border-[#23352F] hover:bg-[#ECF5EF] dark:hover:bg-[#0E4D3C] hover:border-[#1B7A5C]/20 dark:hover:border-emerald-500/20 transition-all text-gray-600 dark:text-gray-300 hover:text-[#1B7A5C] dark:hover:text-[#52cfa4] cursor-pointer"
            title={isDarkMode ? 'Mode Terang' : 'Mode Gelap'}
          >
            {isDarkMode ? (
              <Sun className="w-4 h-4 text-amber-500" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {/* User Profile Info & Logout */}
          <div className="flex items-center gap-3 border-l pl-3 border-gray-200 dark:border-[#23352F] ml-1">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-gray-800 dark:text-white truncate max-w-[120px]">
                {currentUser.displayName || 'Pemilik BukuKas'}
              </p>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate max-w-[120px]">
                {currentUser.email}
              </p>
            </div>
            
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt="Profile photo"
                className="w-8 h-8 rounded-full border border-gray-200 dark:border-[#23352F]"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-8 h-8 bg-gray-200 dark:bg-[#1C2824] rounded-full flex items-center justify-center text-xs font-bold text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#23352F]">
                {currentUser.displayName ? currentUser.displayName[0] : 'U'}
              </div>
            )}

            <button
              id="logout-btn"
              onClick={onLogout}
              className="p-1.5 rounded-lg bg-gray-50 dark:bg-[#1A2521] border border-transparent dark:border-[#23352F] hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-100 dark:hover:border-red-900/30 hover:text-red-600 dark:hover:text-red-400 text-gray-400 dark:text-gray-500 transition-all cursor-pointer"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
      
      {/* Spreadsheet Status Bar */}
      <div className="max-w-7xl mx-auto mt-2 pt-2 border-t border-gray-100 dark:border-[#23352F] flex items-center justify-between text-[11px] text-gray-400 font-mono transition-all duration-300">
        <span className="flex items-center gap-1 text-[#1B7A5C] dark:text-[#52cfa4] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1B7A5C] dark:bg-[#52cfa4] animate-pulse"></span>
          Terhubung ke Google Sheets
        </span>
        <a 
          href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`} 
          target="_blank" 
          rel="noopener noreferrer"
          className="hover:underline flex items-center gap-1 hover:text-[#1B7A5C] dark:hover:text-[#52cfa4]"
        >
          Spreadsheet ID: {spreadsheetId?.substring(0, 12)}...
        </a>
      </div>
    </header>
  );
}
