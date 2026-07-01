import React, { useState } from 'react';
import { FileDown, Calendar, ArrowUpRight, ArrowDownRight, Printer, AlertCircle } from 'lucide-react';
import { DatabaseState } from '../types';

interface LaporanTabProps {
  db: DatabaseState;
  currentOutletId: string;
}

export default function LaporanTab({ db, currentOutletId }: LaporanTabProps) {
  const [reportPeriod, setReportPeriod] = useState<'harian' | 'mingguan' | 'bulanan'>('bulanan');

  // Filter transactions for calculations
  const outletTrx = db.jurnalKas.filter(t => t.OutletId === currentOutletId);

  // Filter by calendar time offsets
  const getFilteredTransactions = () => {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().split('T')[0];
    
    // Weekly offset (approx last 7 days)
    const sevenDaysAgoDate = new Date();
    sevenDaysAgoDate.setDate(today.getDate() - 7);
    const startOf7Days = sevenDaysAgoDate.toISOString().split('T')[0];

    // Monthly offset (30 days ago)
    const thirtyDaysAgoDate = new Date();
    thirtyDaysAgoDate.setDate(today.getDate() - 30);
    const startOf30Days = thirtyDaysAgoDate.toISOString().split('T')[0];

    if (reportPeriod === 'harian') {
      return outletTrx.filter(t => t.Tanggal === startOfToday);
    } else if (reportPeriod === 'mingguan') {
      return outletTrx.filter(t => t.Tanggal >= startOf7Days);
    } else {
      return outletTrx.filter(t => t.Tanggal >= startOf30Days);
    }
  };

  const periodTrx = getFilteredTransactions();

  // Financial sums
  const omzetTot = periodTrx.filter(t => t.Jenis_Mutasi === 'Masuk').reduce((sum, t) => sum + t.Nominal, 0);
  const pengeluaranTot = periodTrx.filter(t => t.Jenis_Mutasi === 'Keluar').reduce((sum, t) => sum + t.Nominal, 0);
  const labaKotor = omzetTot - pengeluaranTot;

  // Approximate HPP: Sum of material issued (Stock keluar) in this period
  const totalStockKeluarGram = db.stockMovements.filter(m => {
    const item = db.stockItems.find(si => si.id === m.stockItemId);
    const matchOutlet = item && item.outletId === currentOutletId;
    if (!matchOutlet) return false;
    if (m.tipe !== 'keluar') return false;
    
    // Perform date filtering
    const today = new Date();
    const thirtyDays = new Date();
    thirtyDays.setDate(today.getDate() - 30);
    const sevenDays = new Date();
    sevenDays.setDate(today.getDate() - 7);
    const todayStr = today.toISOString().split('T')[0];

    if (reportPeriod === 'harian') return m.tanggal === todayStr;
    if (reportPeriod === 'mingguan') return m.tanggal >= sevenDays.toISOString().split('T')[0];
    return m.tanggal >= thirtyDays.toISOString().split('T')[0];
  }).reduce((sum, m) => {
    // Estimations pricing per material
    let pricePerUnit = 200; // default
    if (m.stockItemId === 'raw-01') pricePerUnit = 250; // beans
    if (m.stockItemId === 'raw-02') pricePerUnit = 18;  // milk
    if (m.stockItemId === 'raw-03') pricePerUnit = 25;  // sugar
    if (m.stockItemId === 'raw-04') pricePerUnit = 1000; // cup
    return sum + (m.jumlah * pricePerUnit);
  }, 0);

  // Group by category to build structured breakdowns
  const categorySummary: { category: string; type: 'Masuk' | 'Keluar'; total: number }[] = [];
  const uniqCategories = Array.from(new Set(periodTrx.map(t => t.Kategori)));
  
  uniqCategories.forEach(cat => {
    const catTrx = periodTrx.filter(t => t.Kategori === cat);
    const catMasuk = catTrx.filter(t => t.Jenis_Mutasi === 'Masuk').reduce((sum, t) => sum + t.Nominal, 0);
    const catKeluar = catTrx.filter(t => t.Jenis_Mutasi === 'Keluar').reduce((sum, t) => sum + t.Nominal, 0);

    if (catMasuk > 0) {
      categorySummary.push({ category: cat, type: 'Masuk', total: catMasuk });
    }
    if (catKeluar > 0) {
      categorySummary.push({ category: cat, type: 'Keluar', total: catKeluar });
    }
  });

  const handlePrint = () => {
    window.print();
  };

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="space-y-8 animate-fadeIn printable-area">
      {/* Header controls for laporan */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-[#0E4D3C]">Laporan & Laba Rugi</h2>
          <p className="text-xs text-gray-400 mt-1">Audit berkala omzet riil dan penyusutan inventori HPP.</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Period selector */}
          <div className="flex bg-gray-100 p-1 rounded-xl border">
            <button
              id="report-period-day"
              onClick={() => setReportPeriod('harian')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                reportPeriod === 'harian' ? 'bg-[#0E4D3C] text-white' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Hari Ini
            </button>
            <button
              id="report-period-week"
              onClick={() => setReportPeriod('mingguan')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                reportPeriod === 'mingguan' ? 'bg-[#0E4D3C] text-white' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              7 Hari Terakhir
            </button>
            <button
              id="report-period-month"
              onClick={() => setReportPeriod('bulanan')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                reportPeriod === 'bulanan' ? 'bg-[#0E4D3C] text-white' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              30 Hari Terakhir
            </button>
          </div>

          {/* Export / Print */}
          <button
            id="print-report-btn"
            onClick={handlePrint}
            className="p-2.5 px-4 bg-white border border-gray-200 hover:bg-[#ECF5EF] hover:border-[#1B7A5C]/20 transition-all font-bold text-xs text-gray-700 hover:text-[#0E4D3C] rounded-xl cursor-pointer flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Main Corporate Statement Layout */}
      <div className="bg-white rounded-3xl p-8 border border-gray-150 shadow-sm space-y-8 print:border-none print:shadow-none">
        {/* Printable brand banner */}
        <div className="flex justify-between border-b pb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#0E4D3C] tracking-tight">Statement Keuangan BukuKas</h1>
            <p className="text-xs text-gray-400 font-semibold uppercase mt-1">Outlet: {db.outlets.find(o => o.id === currentOutletId)?.namaOutlet || 'Utama'}</p>
            <p className="text-[10px] text-gray-400 font-mono">Periode: {reportPeriod.toUpperCase()}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-gray-800">Tanggal Cetak:</p>
            <p className="text-xs font-mono text-gray-500">{new Date().toLocaleDateString('id-ID')}</p>
          </div>
        </div>

        {/* Triple Ledger metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div className="p-5 bg-[#F7F8F5] border rounded-2xl flex flex-col justify-between">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">OMZET KAS TERIMA (+)</span>
            <p className="text-xl font-bold font-mono text-[#1B7A5C] mt-2">{formatIDR(omzetTot)}</p>
            <p className="text-[10px] text-gray-400 mt-1">{periodTrx.filter(t => t.Jenis_Mutasi === 'Masuk').length} mutasi tercatat</p>
          </div>

          <div className="p-5 bg-[#F7F8F5] border rounded-2xl flex flex-col justify-between">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">BIAYA OPERASIONAL KELUAR (-)</span>
            <p className="text-xl font-bold font-mono text-amber-600 mt-2">{formatIDR(pengeluaranTot)}</p>
            <p className="text-[10px] text-gray-400 mt-1">{periodTrx.filter(t => t.Jenis_Mutasi === 'Keluar').length} mutasi tercatat</p>
          </div>

          <div className="p-5 bg-[#ECF5EF]/50 border border-[#1B7A5C]/20 rounded-2xl flex flex-col justify-between">
            <span className="text-[10px] font-bold text-[#1B7A5C] uppercase tracking-wider">SELISIH LABA KOTOR OUTLET</span>
            <p className="text-xl font-bold font-mono text-[#0E4D3C] mt-2">{formatIDR(labaKotor)}</p>
            <p className="text-[10px] text-gray-400 mt-1">Efisiensi Margin berjalan</p>
          </div>
        </div>

        {/* HPP & Gross Margin Breakdown */}
        <div className="bg-gray-50 border rounded-2xl p-6 space-y-4">
          <h4 className="font-bold text-xs text-gray-500 uppercase tracking-wider">Estimasi Penjualan HPP Logistik</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-gray-500">Omzet Penjualan Riil:</span>
                <span className="font-mono text-gray-800">{formatIDR(omzetTot)}</span>
              </div>
              <div className="flex justify-between font-semibold border-b pb-2">
                <span className="text-gray-550">Peluang Penyusutan HPP (Penggunaan Bahan Baku):</span>
                <span className="font-mono text-gray-850">({formatIDR(totalStockKeluarGram)})</span>
              </div>
              <div className="flex justify-between font-bold text-[#0E4D3C] text-sm pt-2">
                <span>Laba Penjualan Bersih HPP:</span>
                <span className="font-mono">{formatIDR(Math.max(0, omzetTot - totalStockKeluarGram))}</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border space-y-3 flex flex-col justify-between shadow-3xs">
              <span className="text-[10px] font-bold text-[#1B7A5C] bg-[#ECF5EF] self-start px-2 py-0.5 rounded-md">Analisis Finansial BukuKas</span>
              <p className="text-gray-500 leading-relaxed text-[11px] font-medium">
                Penyusutan bahan baku bernilai <span className="font-bold text-gray-700">{formatIDR(totalStockKeluarGram)}</span> digunakan di dapur Anda.
                Dengan harga ini, margin bahan baku yang dipertahankan adalah sekitar <span className="font-bold text-gray-700">
                  {omzetTot > 0 ? (((omzetTot - totalStockKeluarGram) / omzetTot) * 100).toFixed(1) : 0}% 
                </span> dari total omzet toko.
              </p>
            </div>
          </div>
        </div>

        {/* Category breakdown table */}
        <div className="space-y-4 pt-4">
          <h4 className="font-bold text-xs text-gray-500 uppercase tracking-wider border-b pb-2">Rincian Per Kategori Transaksi</h4>
          <div className="divide-y text-xs font-semibold">
            {categorySummary.map((cat, idx) => (
              <div key={idx} className="py-3 flex items-center justify-between text-gray-700 font-medium hover:bg-gray-50/40">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${cat.type === 'Masuk' ? 'bg-[#1B7A5C]' : 'bg-amber-500'}`} />
                  <span className="font-bold">{cat.category}</span>
                </div>
                <div className="text-right">
                  <span className="text-gray-450 uppercase text-[9px] font-bold mr-3">{cat.type}</span>
                  <span className="font-bold font-mono text-gray-850">{formatIDR(cat.total)}</span>
                </div>
              </div>
            ))}
            {categorySummary.length === 0 && (
              <p className="text-xs text-gray-400 py-6 text-center italic">Tidak ada transaksi tercatat dalam periode filter.</p>
            )}
          </div>
        </div>

        {/* Transaction History list in statements */}
        <div className="space-y-4 pt-4">
          <h4 className="font-bold text-xs text-gray-500 uppercase tracking-wider border-b pb-2">Jurnal Transaksi Detail</h4>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {periodTrx.map((row) => (
              <div key={row.No_Transaksi} className="flex justify-between items-center text-xs p-3 hover:bg-gray-50/50 rounded-lg border border-gray-100 font-medium">
                <div>
                  <p className="font-bold text-[#0E4D3C] font-mono">{row.No_Transaksi}</p>
                  <p className="text-gray-400 text-[10px]">{row.Tanggal} {row.Waktu} | {row.Kategori}</p>
                </div>
                <div className="text-right">
                  <p className={`font-bold font-mono ${row.Jenis_Mutasi === 'Masuk' ? 'text-[#1B7A5C]' : 'text-[#D9822B]'}`}>
                    {row.Jenis_Mutasi === 'Masuk' ? '+' : '-'} {formatIDR(row.Nominal)}
                  </p>
                  <p className="text-[10px] text-gray-400 font-normal">{row.Keterangan}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
