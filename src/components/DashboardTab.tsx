import React from 'react';
import { AlertTriangle, TrendingUp, DollarSign, PieChart, ArrowUpRight, ArrowDownRight, Coffee, ShieldAlert } from 'lucide-react';
import { DatabaseState } from '../types';
import { detectLeakage } from '../lib/leakDetector';

interface DashboardTabProps {
  db: DatabaseState;
  currentOutletId: string;
  onNavigateToTab: (index: number) => void;
}

export default function DashboardTab({ db, currentOutletId, onNavigateToTab }: DashboardTabProps) {
  // Run Leak Detection Analysis
  const analysis = detectLeakage(db, currentOutletId);

  // Filter cash entries
  const outletTrx = db.jurnalKas.filter(t => t.OutletId === currentOutletId);
  const totalIn = outletTrx.filter(t => t.Jenis_Mutasi === 'Masuk').reduce((sum, t) => sum + t.Nominal, 0);
  const totalOut = outletTrx.filter(t => t.Jenis_Mutasi === 'Keluar').reduce((sum, t) => sum + t.Nominal, 0);
  const flowBalance = totalIn - totalOut;

  // Formatting currency helper IDR
  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Find products with highest margin
  const recipes = db.recipes.filter(r => r.outletId === currentOutletId);
  const productMargins = recipes.map(r => {
    const ingredients = db.recipeIngredients.filter(ri => ri.recipeId === r.id);
    const hpp = ingredients.reduce((sum, ri) => {
      const item = db.stockItems.find(si => si.id === ri.stockItemId);
      // Let's approximate price per gram/ml based on a typical coffee shop cost or stock input
      // raw-01 beans: Rp 200,000/kg -> Rp 200/g
      // raw-02 milk: Rp 18,000/L -> Rp 18/ml
      // raw-03 sugar: Rp 25,000/L -> Rp 25/ml
      // raw-04 cups: Rp 1,000/unit
      let pricePerUnit = 200; // default
      if (ri.stockItemId === 'raw-01') pricePerUnit = 250; // beans
      if (ri.stockItemId === 'raw-02') pricePerUnit = 18;  // milk
      if (ri.stockItemId === 'raw-03') pricePerUnit = 25;  // sugar
      if (ri.stockItemId === 'raw-04') pricePerUnit = 1000; // cups
      return sum + (ri.takaranPerProduk * pricePerUnit);
    }, 0);

    const marginValue = r.hargaJual - hpp;
    const marginPercent = r.hargaJual > 0 ? (marginValue / r.hargaJual) * 100 : 0;

    return {
      ...r,
      hpp,
      marginValue,
      marginPercent,
    };
  }).sort((a, b) => b.marginPercent - a.marginPercent);

  // Group transactions for the last 6 days or 7 days including today
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split('T')[0];
    
    const dayTrx = outletTrx.filter(t => t.Tanggal === dateStr);
    const dayIn = dayTrx.filter(t => t.Jenis_Mutasi === 'Masuk').reduce((sum, t) => sum + t.Nominal, 0);
    const dayOut = dayTrx.filter(t => t.Jenis_Mutasi === 'Keluar').reduce((sum, t) => sum + t.Nominal, 0);

    // Format label harian (e.g. "Sen", "Sel")
    const daysIndo = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const label = `${daysIndo[d.getDay()]} ${d.getDate()}/${d.getMonth()+1}`;

    return {
      date: dateStr,
      label,
      masuk: dayIn,
      keluar: dayOut,
    };
  });

  const maxVal = Math.max(...last7Days.map(d => Math.max(d.masuk, d.keluar)), 100000);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Overview Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0E4D3C] tracking-tight">Dashboard Ringkasan</h2>
          <p className="text-sm text-gray-500">Monitor kesehatan omzet riil dan kebocoran keuntungan usaha.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 bg-[#ECF5EF] text-[#1B7A5C] rounded-lg border border-[#1B7A5C]/20">
          <TrendingUp className="w-3.5 h-3.5" />
          Koneksi Sinkron 100% Real-Time
        </div>
      </div>

      {/* Primary Financial Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-400">Total Omzet Aktual</span>
            <span className="p-1.5 rounded-lg bg-[#ECF5EF] text-[#1B7A5C]">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold font-mono text-[#0E4D3C] tracking-tight">
            {formatIDR(totalIn)}
          </p>
          <p className="text-xs text-gray-400 mt-2">Uang masuk tercatat di Jurnal Kas</p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-400">Total Pengeluaran</span>
            <span className="p-1.5 rounded-lg bg-red-50 text-red-600">
              <ArrowDownRight className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold font-mono text-gray-800 tracking-tight">
            {formatIDR(totalOut)}
          </p>
          <p className="text-xs text-gray-400 mt-2">Biaya operasional & modal tercatat</p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-400">Laba Bersih Kas</span>
            <span className="p-1.5 rounded-lg bg-[#ECF5EF] text-[#1B7A5C]">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold font-mono text-gray-900 tracking-tight">
            {formatIDR(flowBalance)}
          </p>
          <p className="text-xs text-gray-400 mt-2">Selisih kas berjalan outlet</p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-400">Potensi Omzet HPP</span>
            <span className="p-1.5 rounded-lg bg-[#F7F8F5] text-gray-600">
              <PieChart className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold font-mono text-gray-700 tracking-tight">
            {formatIDR(analysis.potensiOmzet)}
          </p>
          <p className="text-xs text-gray-400 mt-2">Hitungan potensi dari porsi bahan baku</p>
        </div>
      </div>

      {/* Main Intelligence Guard & Gauge row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Kebocoran Gauge Panel (Left 7 Columns) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b pb-4 mb-4">
              <div>
                <h3 className="font-bold text-[#0E4D3C] text-lg">Business Guardian Intelijen</h3>
                <p className="text-xs text-gray-400 font-medium">BukuKas mengawasi selisih antara bahan baku terpakai vs omzet aktual</p>
              </div>
              {analysis.isLeaking ? (
                <span className="px-3 py-1 bg-amber-50 border border-amber-200 text-[#D9822B] text-xs font-bold rounded-full flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Selisih Terdeteksi
                </span>
              ) : (
                <span className="px-3 py-1 bg-[#ECF5EF] border border-[#1B7A5C]/25 text-[#1B7A5C] text-xs font-bold rounded-full flex items-center gap-1">
                   Aman terawasi
                </span>
              )}
            </div>

            {/* Gauge visualization */}
            <div className="flex flex-col md:flex-row items-center gap-8 py-4">
              <div className="relative flex items-center justify-center w-40 h-40">
                {/* SVG Radial Gauge */}
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    stroke="#F3F4F6"
                    strokeWidth="12"
                    fill="transparent"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    stroke={analysis.isLeaking ? "#D9822B" : "#1B7A5C"}
                    strokeWidth="12"
                    fill="transparent"
                    strokeDasharray={402}
                    strokeDashoffset={402 - (402 * Math.min(100, Math.max(0, analysis.gapPercentage))) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold font-mono text-gray-800">
                    {analysis.gapPercentage.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase">Gap Selisih</span>
                </div>
              </div>

              <div className="flex-1 space-y-4 w-full">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-gray-500 mb-1">
                    <span>Omzet Aktual Tercatat ({((100 - analysis.gapPercentage)).toFixed(1)}%)</span>
                    <span className="font-mono text-gray-700">{formatIDR(analysis.omzetAktual)}</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-[#1B7A5C] h-full rounded-full" 
                      style={{ width: `${Math.max(5, 100 - analysis.gapPercentage)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-gray-500 mb-1">
                    <span>Kebocoran Estimasi Unrecorded ({analysis.gapPercentage.toFixed(1)}%)</span>
                    <span className="font-mono text-amber-600">{formatIDR(analysis.gapRupiah)}</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-[#D9822B] h-full rounded-full" 
                      style={{ width: `${analysis.gapPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="text-xs text-gray-400 bg-[#F7F8F5] p-3 rounded-lg border border-gray-100">
                  <span className="font-bold text-gray-600">Catatan Sistem:</span> Total bahan baku bernilai <span className="font-bold text-gray-600">{formatIDR(analysis.potensiOmzet)}</span> omzet keluar dari gudang, namun yang terekam sebagai omzet kas hanya <span className="font-bold text-gray-600">{formatIDR(analysis.omzetAktual)}</span>.
                </div>
              </div>
            </div>
          </div>

          {/* Causes proportional list */}
          {analysis.isLeaking ? (
            <div className="mt-4 bg-amber-50/50 border border-amber-200/50 p-4 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-[#D9822B] font-bold text-xs">
                <AlertTriangle className="w-4 h-4" />
                Daftar Kemungkinan Penyebab Kebocoran (Audit Mandiri):
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {analysis.possibleCauses.map((cause, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-gray-600 bg-white border border-gray-100 p-2.5 rounded-lg shadow-2xs">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 shrink-0" />
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[10px] text-gray-400 text-right italic font-medium">Data di atas terkomposisi otomatis berdasarkan kuantitas gap yang terhitung.</p>
            </div>
          ) : (
            <div className="mt-4 bg-[#ECF5EF]/60 border border-[#1B7A5C]/15 p-4 rounded-xl flex items-center gap-3 text-[#1B7A5C] text-xs">
              <div className="w-8 h-8 rounded-full bg-[#1B7A5C] text-white flex items-center justify-center font-bold">✓</div>
              <div>
                <p className="font-bold">Selamat! Selisih keuntungan Anda berada di batas aman (&lt; 5%)</p>
                <p className="text-gray-500 text-[11px]">Sistem mendeteksi pencatatan bahan baku keluar seimbang secara presisi dengan omzet kas harian.</p>
              </div>
            </div>
          )}
        </div>

        {/* Highest Margin & Shortcuts (Right 5 Columns) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm flex flex-col justify-between space-y-6">
          <div>
            <h3 className="font-bold text-[#0E4D3C] text-base mb-3 flex items-center gap-2">
              <Coffee className="w-4 h-4" />
              Margin Menu Tertinggi (HPP)
            </h3>
            <p className="text-xs text-gray-400 mb-4 font-medium">Bahan pembuat paling ekonomis dengan persentase keuntungan maksimal.</p>

            <div className="space-y-3">
              {productMargins.slice(0, 3).map((pm, idx) => (
                <div key={pm.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F8F5] border border-gray-150">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-[#0E4D3C] text-white font-bold rounded-lg flex items-center justify-center text-xs">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-gray-800">{pm.namaProduk}</p>
                      <p className="text-[10px] text-gray-400 font-semibold font-mono">HPP: {formatIDR(pm.hpp)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#1B7A5C] font-mono">{pm.marginPercent.toFixed(1)}% Margin</p>
                    <p className="text-[10px] text-gray-400 font-semibold font-mono">Jual: {formatIDR(pm.hargaJual)}</p>
                  </div>
                </div>
              ))}
              {productMargins.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-6">Belum ada data resep terbuat.</p>
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Aksi Cepat</h4>
            <div className="grid grid-cols-2 gap-3">
              <button
                id="goto-kas-btn"
                onClick={() => onNavigateToTab(1)}
                className="p-3 bg-[#0E4D3C] hover:bg-[#125d49] text-white rounded-xl text-xs font-bold transition-all text-center"
              >
                Catat Transaksi Kas
              </button>
              <button
                id="goto-stok-btn"
                onClick={() => onNavigateToTab(3)}
                className="p-3 bg-[#ECF5EF] hover:bg-[#dcede1] text-[#0E4D3C] rounded-xl text-xs font-bold transition-all text-center"
              >
                Cek & Update Stok
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Days Cash Flow Chart using pure custom visual SVG chart */}
      <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-sm">
        <h3 className="font-bold text-[#0E4D3C] text-base mb-2">Tren Aliran Kas 7 Hari Terakhir</h3>
        <p className="text-xs text-gray-400 mb-6 font-medium">Bandingkan aktivitas uang masuk (Omzet) vs keluar (Modal operasional).</p>

        {/* Custom graphic bars */}
        <div className="grid grid-cols-7 gap-4 md:gap-8 pt-6 h-60 items-end border-b border-gray-200">
          {last7Days.map((d, index) => {
            const hMasuk = d.masuk > 0 ? (d.masuk / maxVal) * 100 : 0;
            const hKeluar = d.keluar > 0 ? (d.keluar / maxVal) * 100 : 0;
            
            return (
              <div key={index} className="flex flex-col items-center h-full justify-end relative group">
                {/* Hover value indicator */}
                <div className="absolute bottom-full mb-2 bg-gray-800 text-white text-[10px] rounded-sm p-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10 w-24 text-center pointer-events-none shadow-md">
                  <p className="font-bold text-[#56d3b3]">IN: {formatIDR(d.masuk)}</p>
                  <p className="font-bold text-red-300">OUT: {formatIDR(d.keluar)}</p>
                </div>

                <div className="flex gap-1.5 h-full items-end justify-center w-full">
                  {/* Masuk Bar */}
                  <div
                    style={{ height: `${Math.max(2, hMasuk)}%` }}
                    className="w-4 bg-[#1B7A5C] rounded-t-sm hover:opacity-80 transition-all cursor-pointer"
                  />
                  {/* Keluar Bar */}
                  <div
                    style={{ height: `${Math.max(2, hKeluar)}%` }}
                    className="w-4 bg-amber-500 rounded-t-sm hover:opacity-80 transition-all cursor-pointer"
                  />
                </div>

                {/* Date Label */}
                <span className="text-[10px] text-gray-500 font-semibold mt-2 truncate w-full text-center">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
        
        {/* Legend */}
        <div className="flex justify-center gap-6 mt-4 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-[#1B7A5C] rounded-full" />
            <span className="text-gray-600">Uang Masuk (Omzet)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-amber-500 rounded-full" />
            <span className="text-gray-600">Uang Keluar (Operasional)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
