import React, { useState } from 'react';
import { PlusCircle, Search, Calendar, Filter, Send, CloudLightning, FileText } from 'lucide-react';
import { DatabaseState, JurnalKasRow } from '../types';

interface BukuKasTabProps {
  db: DatabaseState;
  currentOutletId: string;
  onAddTransaction: (trxData: Omit<JurnalKasRow, 'No_Transaksi'>) => Promise<void>;
  isSubmitting: boolean;
  currentUserRole: 'owner' | 'kasir';
}

export default function BukuKasTab({
  db,
  currentOutletId,
  onAddTransaction,
  isSubmitting,
  currentUserRole,
}: BukuKasTabProps) {
  // Local state for the filter controls
  const [filterType, setFilterType] = useState<'Semua' | 'Masuk' | 'Keluar'>('Semua');
  const [filterCategory, setFilterCategory] = useState<string>('Semua');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Form input states
  const [jenisMutasi, setJenisMutasi] = useState<'Masuk' | 'Keluar'>('Masuk');
  const [kategori, setKategori] = useState<string>('Penjualan');
  const [customKategori, setCustomKategori] = useState<string>('');
  const [nominal, setNominal] = useState<string>('');
  const [metodeBayar, setMetodeBayar] = useState<string>('QRIS');
  const [keterangan, setKeterangan] = useState<string>('');
  const [tanggalInput, setTanggalInput] = useState<string>(new Date().toISOString().split('T')[0]);

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nominal || parseFloat(nominal) <= 0) {
      alert('Harap masukkan nominal transaksi valid yang lebih tinggi dari 0.');
      return;
    }

    const finalKategori = kategori === 'Lainnya' ? customKategori : kategori;
    if (kategori === 'Lainnya' && !customKategori.trim()) {
      alert('Harap isi kategori kustom Anda.');
      return;
    }

    // Capture precise Current Time
    const now = new Date();
    const waktuStr = now.toTimeString().split(' ')[0];

    const newTrx: Omit<JurnalKasRow, 'No_Transaksi'> = {
      Tanggal: tanggalInput,
      Waktu: waktuStr,
      Jenis_Mutasi: jenisMutasi,
      Kategori: finalKategori,
      Nominal: parseFloat(nominal),
      Metode_Bayar: metodeBayar,
      Keterangan: keterangan.trim() || 'Tanpa keterangan tambahan',
      OutletId: currentOutletId,
    };

    try {
      await onAddTransaction(newTrx);
      
      // Reset form controls
      setNominal('');
      setKeterangan('');
      setCustomKategori('');
    } catch (e: any) {
      alert('Gagal merekam transaksi: ' + e.message);
    }
  };

  // Categories based on Type
  const categoriesMasuk = ['Penjualan', 'Modal Sendiri', 'Piutang Cair', 'Investasi'];
  const categoriesKeluar = ['Bahan Baku', 'Sewa Tempat', 'Gaji Karyawan', 'Listrik & Utilitas', 'Pemasaran', 'Lainnya'];

  // Handle auto categories changes on mutation type toggle
  const handleMutasiTypeChange = (type: 'Masuk' | 'Keluar') => {
    setJenisMutasi(type);
    if (type === 'Masuk') {
      setKategori('Penjualan');
    } else {
      setKategori('Bahan Baku');
    }
  };

  // Filter calculations
  const filteredTrx = db.jurnalKas.filter(t => {
    if (t.OutletId !== currentOutletId) return false;
    if (filterType !== 'Semua' && t.Jenis_Mutasi !== filterType) return false;
    if (filterCategory !== 'Semua' && t.Kategori !== filterCategory) return false;
    if (startDate && t.Tanggal < startDate) return false;
    if (endDate && t.Tanggal > endDate) return false;
    if (searchTerm) {
      const matchText = (t.Keterangan + ' ' + t.Kategori + ' ' + t.No_Transaksi).toLowerCase();
      if (!matchText.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  }).sort((a, b) => b.No_Transaksi.localeCompare(a.No_Transaksi)); // Show newest TRX code first

  // Unique categories in database for filters
  const availableCategoriesInDb = Array.from(
    new Set(db.jurnalKas.filter(t => t.OutletId === currentOutletId).map(t => t.Kategori))
  );

  // Stats for the currently filtered transactions list
  const filteredInflow = filteredTrx.filter(t => t.Jenis_Mutasi === 'Masuk').reduce((sum, t) => sum + t.Nominal, 0);
  const filteredOutflow = filteredTrx.filter(t => t.Jenis_Mutasi === 'Keluar').reduce((sum, t) => sum + t.Nominal, 0);
  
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
      {/* Form Section (Left 4 columns) */}
      <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-[#0E4D3C] text-lg">Input Transaksi Baru</h3>
          <p className="text-xs text-gray-400">Pencatatan langsung terhubung cloud Google Sheets</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Tanggal & Waktu */}
          <div>
            <label htmlFor="tanggal-input" className="block text-xs font-bold text-gray-500 mb-1">Tanggal Transaksi</label>
            <input
              id="tanggal-input"
              type="date"
              required
              value={tanggalInput}
              onChange={(e) => setTanggalInput(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg font-mono focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-700"
            />
          </div>

          {/* Jenis Mutasi Toggles */}
          <div>
            <span className="block text-xs font-bold text-gray-500 mb-1">Jenis Mutasi</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="mutasi-masuk-btn"
                type="button"
                onClick={() => handleMutasiTypeChange('Masuk')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                  jenisMutasi === 'Masuk'
                    ? 'bg-[#ECF5EF] text-[#1B7A5C] border-[#1B7A5C]/40'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Pemasukan (Masuk)
              </button>
              <button
                id="mutasi-keluar-btn"
                type="button"
                onClick={() => handleMutasiTypeChange('Keluar')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                  jenisMutasi === 'Keluar'
                    ? 'bg-amber-50 text-[#D9822B] border-[#D9822B]/40'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Pengeluaran (Keluar)
              </button>
            </div>
          </div>

          {/* Nominal */}
          <div>
            <label htmlFor="nominal-input" className="block text-xs font-bold text-gray-500 mb-1">Jumlah Nominal (Rupiah)</label>
            <div className="relative">
              <span className="absolute left-3 top-3.5 text-xs text-gray-400 font-bold font-mono">Rp</span>
              <input
                id="nominal-input"
                type="number"
                placeholder="15000"
                required
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm font-bold font-mono bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800"
              />
            </div>
          </div>

          {/* Kategori */}
          <div>
            <label htmlFor="kategori-selector" className="block text-xs font-bold text-gray-500 mb-1">Kategori Transaksi</label>
            <select
              id="kategori-selector"
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg font-semibold focus:ring-1 focus:ring-[#1B7A5C] cursor-pointer outline-hidden text-gray-700"
            >
              {jenisMutasi === 'Masuk'
                ? categoriesMasuk.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))
                : categoriesKeluar.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
            </select>
          </div>

          {/* Custom Kategori (for Lainnya) */}
          {kategori === 'Lainnya' && (
            <div>
              <label htmlFor="custom-kategori" className="block text-xs font-bold text-gray-500 mb-1">Ketik Kategori Baru</label>
              <input
                id="custom-kategori"
                type="text"
                placeholder="mis: Pajak, Admin ATM..."
                required
                value={customKategori}
                onChange={(e) => setCustomKategori(e.target.value)}
                className="w-full text-xs bg-gray-50 border border-gray-250 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-700 font-semibold"
              />
            </div>
          )}

          {/* Metode Bayar */}
          <div>
            <label htmlFor="metode-selector" className="block text-xs font-bold text-gray-500 mb-1">Metode Pembayaran</label>
            <select
              id="metode-selector"
              value={metodeBayar}
              onChange={(e) => setMetodeBayar(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg font-semibold focus:ring-1 focus:ring-[#1B7A5C] cursor-pointer outline-hidden text-gray-700"
            >
              <option value="QRIS">QRIS (Gopay/OVO/Dana)</option>
              <option value="Tunai">Uang Tunai (Cash)</option>
              <option value="Transfer">Transfer Bank (BCA/Mandiri)</option>
              <option value="GoFood">GoFood / GrabFood / ShopeeFood</option>
            </select>
          </div>

          {/* Keterangan */}
          <div>
            <label htmlFor="keterangan-input" className="block text-xs font-bold text-gray-500 mb-1">Keterangan / Detil</label>
            <textarea
              id="keterangan-input"
              placeholder="mis: Penjualan Kopi Susu Aren - 15 Cup"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-700 h-20"
            />
          </div>

          {/* Submit Button */}
          <button
            id="save-trx-btn"
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-[#0E4D3C] hover:bg-[#155a47] font-bold text-xs text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <CloudLightning className="w-4 h-4 animate-bounce" />
                Merekam ke Cloud...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Simpan & Sinkronkan
              </>
            )}
          </button>
        </form>
      </div>

      {/* Ledger Records list (Right 8 columns) */}
      <div className="lg:col-span-8 space-y-6">
        {/* Ledger Filter Bar */}
        <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b pb-3.5">
            <h4 className="font-bold text-[#0E4D3C] text-base flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Catatan Jurnal Keuangan
            </h4>
            <div className="text-xs text-gray-400 font-semibold font-mono bg-gray-50 border px-3 py-1 rounded-md">
              Ditemukan: <span className="text-[#1B7A5C] font-bold">{filteredTrx.length} records</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3.5 text-gray-400" />
              <input
                id="ledger-search"
                type="text"
                placeholder="Cari transaksi..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-700 font-semibold"
              />
            </div>

            {/* Type Filter */}
            <div>
              <select
                id="type-filter"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className="w-full text-xs bg-gray-50 border border-gray-200 p-3 rounded-lg font-semibold focus:ring-1 focus:ring-[#1B7A5C] cursor-pointer outline-hidden text-gray-750"
              >
                <option value="Semua">Tipe: Semua Mutasi</option>
                <option value="Masuk">Tipe: Hanya Masuk (Omzet)</option>
                <option value="Keluar">Tipe: Hanya Keluar (Biaya)</option>
              </select>
            </div>

            {/* Category Filter */}
            <div>
              <select
                id="cat-filter"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full text-xs bg-gray-50 border border-gray-200 p-3 rounded-lg font-semibold focus:ring-1 focus:ring-[#1B7A5C] cursor-pointer outline-hidden text-gray-750"
              >
                <option value="Semua">Kategori: Semua</option>
                {availableCategoriesInDb.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="flex gap-2.5 items-center bg-gray-50 border border-gray-200 px-3 rounded-lg text-xs">
              <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
              <input
                id="start-date-filter"
                type="date"
                title="Tanggal Mulai"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent font-semibold font-mono text-gray-600 focus:outline-hidden w-full cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Dynamic List Summary Card */}
        <div className="p-4 bg-[#ECF5EF]/60 rounded-xl border border-[#1B7A5C]/15 flex items-center justify-between text-xs font-semibold text-[#1B7A5C]">
          <span>Ringkasan Filter Terpilih:</span>
          <div className="flex gap-4 font-mono font-bold">
            <span>Masuk: <span className="text-[#1B7A5C]">{formatIDR(filteredInflow)}</span></span>
            <span>Keluar: <span className="text-amber-600">{formatIDR(filteredOutflow)}</span></span>
            <span>Selisih: <span>{formatIDR(filteredInflow - filteredOutflow)}</span></span>
          </div>
        </div>

        {/* Ledger Table Panel */}
        <div className="bg-white rounded-2xl border border-gray-150 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#F7F8F5] border-b border-gray-200 text-xs font-bold text-gray-400">
                  <th className="px-6 py-4">No Transaksi</th>
                  <th className="px-6 py-4">Tanggal / Mutasi</th>
                  <th className="px-6 py-4">Kategori</th>
                  <th className="px-6 py-4">Keterangan</th>
                  <th className="px-6 py-4 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredTrx.map((row) => (
                  <tr key={row.No_Transaksi} className="hover:bg-gray-50/50 transition-all font-medium text-gray-700">
                    <td className="px-6 py-4 font-bold font-mono text-[#0E4D3C]">{row.No_Transaksi}</td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-mono text-gray-600">{row.Tanggal}</p>
                        <span className={`inline-block text-[10px] font-bold mt-1 px-2 py-0.5 rounded-full ${
                          row.Jenis_Mutasi === 'Masuk'
                            ? 'bg-[#ECF5EF] text-[#1B7A5C] border border-[#1B7A5C]/15'
                            : 'bg-amber-50 text-[#D9822B] border border-[#D9822B]/15'
                        }`}>
                          {row.Jenis_Mutasi}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-semibold bg-gray-100 px-2 py-1 rounded-md text-gray-650">{row.Kategori}</span>
                    </td>
                    <td className="px-6 py-4 max-w-[200px]">
                      <p className="line-clamp-2 text-gray-500 font-normal">{row.Keterangan}</p>
                      <p className="text-[10px] text-gray-400 mt-1">Caris/Cara: {row.Metode_Bayar}</p>
                    </td>
                    <td className={`px-6 py-4 text-right font-bold font-mono text-sm ${
                      row.Jenis_Mutasi === 'Masuk' ? 'text-[#1B7A5C]' : 'text-[#D9822B]'
                    }`}>
                      {row.Jenis_Mutasi === 'Masuk' ? '+' : '-'} {formatIDR(row.Nominal)}
                    </td>
                  </tr>
                ))}
                {filteredTrx.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-gray-400 italic font-semibold">
                      Tidak ada rekaman transaksi yang sesuai filter di outlet ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
