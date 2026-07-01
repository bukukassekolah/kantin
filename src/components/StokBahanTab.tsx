import React, { useState } from 'react';
import { Package, AlertCircle, PlusCircle, ArrowUpRight, ArrowDownRight, RefreshCw, Send, CheckCircle } from 'lucide-react';
import { DatabaseState, StockItem } from '../types';

interface StokBahanTabProps {
  db: DatabaseState;
  currentOutletId: string;
  onAddStockMovement: (mvt: { stockItemId: string; tipe: 'masuk' | 'keluar'; jumlah: number; tanggal: string }) => Promise<void>;
  isSubmitting: boolean;
  currentUserRole: 'owner' | 'kasir';
}

export default function StokBahanTab({
  db,
  currentOutletId,
  onAddStockMovement,
  isSubmitting,
  currentUserRole,
}: StokBahanTabProps) {
  // Form movement variables
  const [targetId, setTargetId] = useState<string>('');
  const [tipeMvt, setTipeMvt] = useState<'masuk' | 'keluar'>('masuk');
  const [jumlahInt, setJumlahInt] = useState<string>('');
  const [tanggalInput, setTanggalInput] = useState<string>(new Date().toISOString().split('T')[0]);

  // Load items for this outlet
  const isOwner = currentUserRole === 'owner';
  const outletItems = db.stockItems.filter(item => item.outletId === currentOutletId);

  // Auto set target item
  React.useEffect(() => {
    if (outletItems.length > 0 && !targetId) {
      setTargetId(outletItems[0].id);
    }
  }, [outletItems, targetId]);

  // Alerts of running-out stocks
  const alerts: { item: StockItem; limit: number; desc: string }[] = [];
  outletItems.forEach(item => {
    // Arbitrary threshold definitions based on common culinary setups
    let limit = 1000; // default (gram/ml)
    let desc = 'Minyak/Saus/Barang Umum';
    if (item.namaBahan.toLowerCase().includes('kopi') || item.namaBahan.toLowerCase().includes('espresso')) {
      limit = 1000; // 1kg
      desc = 'Biji kopi matang';
    } else if (item.namaBahan.toLowerCase().includes('susu') || item.namaBahan.toLowerCase().includes('uht')) {
      limit = 2000; // 2L
      desc = 'Susu cair segar';
    } else if (item.namaBahan.toLowerCase().includes('cup') || item.namaBahan.toLowerCase().includes('lid') || item.namaBahan.toLowerCase().includes('cup')) {
      limit = 35; // 35 units
      desc = 'Wadah kemasan gelas';
    }

    if (item.stokSaatIni <= limit) {
      alerts.push({ item, limit, desc });
    }
  });

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId) {
      alert('Silahkan tambahkan bahan baku terlebih dahulu.');
      return;
    }
    if (!jumlahInt || parseFloat(jumlahInt) <= 0) {
      alert('Harap masukkan jumlah kuantitas valid (> 0).');
      return;
    }

    const mvt = {
      stockItemId: targetId,
      tipe: tipeMvt,
      jumlah: parseFloat(jumlahInt),
      tanggal: tanggalInput,
    };

    try {
      await onAddStockMovement(mvt);
      setJumlahInt('');
      alert('Histori stock mutasi terekam & saldo bahan baku diperbarui secara real-time!');
    } catch (e: any) {
      alert('Gagal merekam stock movement: ' + e.message);
    }
  };

  // Build movement logs
  const movementLogs = db.stockMovements.filter(m => {
    const it = db.stockItems.find(si => si.id === m.stockItemId);
    return it && it.outletId === currentOutletId;
  }).sort((a, b) => b.id.localeCompare(a.id));

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Overview Title */}
      <div>
        <h2 className="text-xl font-bold text-[#0E4D3C]">Stok Bahan Baku & Logistik</h2>
        <p className="text-xs text-gray-400 mt-1">Kelola perputaran bahan utama, pantau ketersediaan, serta rekam stok masuk/keluar.</p>
      </div>

      {/* Stock Depletion Alerts */}
      {alerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-250 p-4 rounded-xl space-y-3">
          <div className="flex items-center gap-2 text-[#D9822B] text-xs font-bold">
            <AlertCircle className="w-4 h-4" />
            Notifikasi Stok Menipis!
          </div>
          <p className="text-xs text-gray-500">Minyak, kopi, susu, atau wadah berikut telah menyentuh batas minimum pemesanan ulang (Reorder Point):</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {alerts.map(({ item, limit, desc }) => (
              <div key={item.id} className="bg-white p-3 rounded-lg border border-amber-150 shadow-2xs flex flex-col justify-between">
                <div>
                  <span className="text-[10px] bg-amber-50 font-bold border border-amber-200 text-[#D9822B] px-1.5 py-0.5 rounded-md">
                    Warning
                  </span>
                  <p className="text-xs font-bold text-gray-700 mt-1.5">{item.namaBahan}</p>
                  <p className="text-[10px] text-gray-400 font-medium">{desc}</p>
                </div>
                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-xs font-semibold font-mono">
                  <span className="text-gray-450">Stok Saat Ini:</span>
                  <span className="text-[#D9822B] font-bold">{item.stokSaatIni} {item.satuan}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Balances Board (Left 7 columns) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-sm">
            <div className="flex items-center justify-between border-b pb-4 mb-4">
              <h3 className="font-bold text-[#0E4D3C] text-base flex items-center gap-2">
                <Package className="w-4 h-4" />
                Daftar Bahan Baku ({outletItems.length})
              </h3>
              <span className="text-xs text-[#1B7A5C] font-semibold bg-[#ECF5EF] px-2.5 py-1 rounded-md border border-[#1B7A5C]/15">
                Stok Aktif
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {outletItems.map((item) => {
                const isDepleted = alerts.some(a => a.item.id === item.id);
                return (
                  <div key={item.id} className="py-3.5 flex items-center justify-between hover:bg-gray-50/40 px-2 rounded-lg transition-all">
                    <div>
                      <p className="text-xs font-bold text-gray-800">{item.namaBahan}</p>
                      <p className="text-[10px] text-gray-400 font-semibold font-mono mt-0.5 uppercase">ID: {item.id}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold font-mono ${isDepleted ? 'text-[#D9822B]' : 'text-[#1B7A5C]'}`}>
                        {item.stokSaatIni} <span className="text-[10px] font-normal">{item.satuan}</span>
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {isDepleted ? 'Segera Belanja' : 'Status: Normal'}
                      </p>
                    </div>
                  </div>
                );
              })}
              {outletItems.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-10 italic font-semibold">
                  Belum ada bahan baku terdaftar di outlet pilihan.
                </p>
              )}
            </div>
          </div>

          {/* Historical Logs summary */}
          <div className="bg-white rounded-2xl p-6 border border-gray-150 shadow-sm overflow-hidden">
            <h3 className="font-bold text-[#0E4D3C] text-base mb-4">Riwayat Aktivitas Logistik</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-650">
                <thead>
                  <tr className="bg-[#F7F8F5] border-b border-gray-250 text-gray-400 font-bold">
                    <th className="px-4 py-3">ID Mvt</th>
                    <th className="px-4 py-3">Bahan Baku</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">Jumlah</th>
                    <th className="px-4 py-3">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {movementLogs.map(m => {
                    const item = db.stockItems.find(si => si.id === m.stockItemId);
                    return (
                      <tr key={m.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-mono font-bold text-[#0E4D3C]">{m.id}</td>
                        <td className="px-4 py-3 font-semibold text-gray-800">{item ? item.namaBahan : 'Tidak diketahui'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 font-bold rounded-lg ${
                            m.tipe === 'masuk' ? 'bg-[#ECF5EF] text-[#1B7A5C]' : 'bg-amber-50 text-[#D9822B]'
                          }`}>
                            {m.tipe === 'masuk' ? 'Masuk (+)' : 'Keluar (-)'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold">{m.jumlah} {item?.satuan}</td>
                        <td className="px-4 py-3 font-mono font-bold text-gray-405">{m.tanggal}</td>
                      </tr>
                    );
                  })}
                  {movementLogs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-400 font-semibold italic">
                        Belum ada riwayat mutasi stok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Action Intake forms (Right 5 columns) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-[#0E4D3C] text-base">Rekam Mutasi Stok</h3>
            <p className="text-xs text-gray-400 mt-0.5">Catat penambahan stok (kulakan) atau pengeluaran bahan ke dapur cafe.</p>
          </div>

          <form onSubmit={handleSubmitMovement} className="space-y-4">
            {/* Target Item */}
            <div>
              <label htmlFor="target-item-select" className="block text-xs font-bold text-gray-500 mb-1">Pilih Bahan Baku</label>
              <select
                id="target-item-select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full text-xs bg-gray-50 border border-gray-250 p-2.5 rounded-lg font-semibold focus:ring-1 focus:ring-[#1B7A5C] cursor-pointer outline-hidden text-gray-700"
              >
                {outletItems.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.namaBahan} (Saldo: {item.stokSaatIni} {item.satuan})
                  </option>
                ))}
              </select>
            </div>

            {/* Shift Mutasi direction */}
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">Aksi Mutasi</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  id="stock-mvt-masuk"
                  type="button"
                  onClick={() => setTipeMvt('masuk')}
                  className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                    tipeMvt === 'masuk'
                      ? 'bg-[#ECF5EF] text-[#1B7A5C] border-[#1B7A5C]/40'
                      : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  Belanja / Masuk (+)
                </button>
                <button
                  id="stock-mvt-keluar"
                  type="button"
                  onClick={() => setTipeMvt('keluar')}
                  className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                    tipeMvt === 'keluar'
                      ? 'bg-amber-50 text-[#D9822B] border-[#D9822B]/40'
                      : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  Ke Dapur / Keluar (-)
                </button>
              </div>
            </div>

            {/* Qty */}
            <div>
              <label htmlFor="jumlah-mvt" className="block text-xs font-bold text-gray-500 mb-1">Kuantitas Kuantitas</label>
              <div className="relative">
                <input
                  id="jumlah-mvt"
                  type="number"
                  step="any"
                  placeholder="250"
                  required
                  value={jumlahInt}
                  onChange={(e) => setJumlahInt(e.target.value)}
                  className="w-full pr-16 pl-3.5 py-2.5 text-xs font-bold font-mono bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800"
                />
                <span className="absolute right-3.5 top-2.5 text-xs font-bold text-gray-400 font-mono">
                  {outletItems.find(i => i.id === targetId)?.satuan || ''}
                </span>
              </div>
            </div>

            {/* Tanggal */}
            <div>
              <label htmlFor="tanggal-stock" className="block text-xs font-bold text-gray-500 mb-1">Tanggal Mutasi</label>
              <input
                id="tanggal-stock"
                type="date"
                required
                value={tanggalInput}
                onChange={(e) => setTanggalInput(e.target.value)}
                className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-700 font-mono"
              />
            </div>

            {/* Action submit button */}
            <button
              id="save-mvt-btn"
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-[#0E4D3C] hover:bg-[#155a47] font-bold text-xs text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              {isSubmitting ? 'Menyinkronkan...' : 'Simpan Mutasi'}
            </button>
          </form>

          <div className="p-4 bg-gray-50 rounded-xl space-y-2 border">
            <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Perbedaan Role Akses</h4>
            <p className="text-[11px] text-gray-400 font-medium">BukuKas mengizinkan kasir menginput stok keluar dapur untuk menjamin akurasi. Namun Owner memegang kontrol utama audit margin yang terekam pada bagian dashboard.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
