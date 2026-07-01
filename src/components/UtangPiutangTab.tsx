import React, { useState } from 'react';
import { Landmark, ArrowUpRight, ArrowDownRight, CheckCircle, Clock, PlusCircle } from 'lucide-react';
import { DatabaseState, Debt } from '../types';

interface UtangPiutangTabProps {
  db: DatabaseState;
  onAddDebt: (debt: Omit<Debt, 'id'>) => Promise<void>;
  onMarkAsPaid: (id: string, status: 'lunas' | 'belum') => Promise<void>;
  isSubmitting: boolean;
  currentUserRole: 'owner' | 'kasir';
}

export default function UtangPiutangTab({
  db,
  onAddDebt,
  onMarkAsPaid,
  isSubmitting,
  currentUserRole,
}: UtangPiutangTabProps) {
  // Filter variables
  const [filterPaid, setFilterPaid] = useState<'Semua' | 'lunas' | 'belum'>('belum');
  const [filterTipe, setFilterTipe] = useState<'Semua' | 'utang' | 'piutang'>('Semua');

  // Form input variables
  const [namaPihak, setNamaPihak] = useState<string>('');
  const [nominal, setNominal] = useState<string>('');
  const [jatuhTempo, setJatuhTempo] = useState<string>(new Date().toISOString().split('T')[0]);
  const [tipeDebt, setTipeDebt] = useState<'utang' | 'piutang'>('utang');

  const filteredDebts = db.debts.filter(d => {
    if (filterPaid !== 'Semua' && d.status !== filterPaid) return false;
    if (filterTipe !== 'Semua' && d.tipe !== filterTipe) return false;
    return true;
  });

  const getTotals = () => {
    const totalUtang = db.debts.filter(d => d.tipe === 'utang' && d.status === 'belum').reduce((sum, d) => sum + d.nominal, 0);
    const totalPiutang = db.debts.filter(d => d.tipe === 'piutang' && d.status === 'belum').reduce((sum, d) => sum + d.nominal, 0);
    return { totalUtang, totalPiutang };
  };

  const { totalUtang, totalPiutang } = getTotals();

  const handleCreateDebtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaPihak.trim()) {
      alert('Nama pihak penanggung utang/piutang tidak boleh kosong.');
      return;
    }
    const debtNominal = parseFloat(nominal);
    if (isNaN(debtNominal) || debtNominal <= 0) {
      alert('Harap masukkan nominal tagihan valid (> Rp 0).');
      return;
    }

    const newDebt: Omit<Debt, 'id'> = {
      namaPihak: namaPihak.trim(),
      nominal: debtNominal,
      jatuhTempo,
      status: 'belum',
      tipe: tipeDebt,
    };

    try {
      await onAddDebt(newDebt);
      setNamaPihak('');
      setNominal('');
      alert('Arsip pencatatan finansial utang/piutang baru terekam di database Sheets!');
    } catch (e: any) {
      alert('Gagal merekam data utang/piutang: ' + e.message);
    }
  };

  const handleUpdatePaidStatus = async (debtId: string, currentStatus: 'lunas' | 'belum') => {
    const newStatus = currentStatus === 'lunas' ? 'belum' : 'lunas';
    const msg = `Ubah status catatan tagihan ini menjadi ${newStatus === 'lunas' ? 'LUNAS' : 'BELUM LUNAS'}?`;
    if (!window.confirm(msg)) return;

    try {
      await onMarkAsPaid(debtId, newStatus);
      alert('Status pelunasan terekam di Cloud Google Sheets!');
    } catch (e: any) {
      alert('Gagal merekam status pembayaran: ' + e.message);
    }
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fadeIn">
      {/* Board Panel (Left 8 columns) */}
      <div className="lg:col-span-8 space-y-6">
        {/* Balances widgets */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-xl p-5 border border-gray-150 shadow-xs">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold text-gray-400">TOTAL UTANG (HARUS BAYAR)</span>
              <span className="p-1.5 rounded-full bg-red-50 text-red-600">
                <ArrowDownRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-xl font-bold font-mono text-red-650">{formatIDR(totalUtang)}</p>
            <p className="text-[10px] text-gray-400 mt-1">Tagihan supplier / operasional yang belum diselesaikan</p>
          </div>

          <div className="bg-white rounded-xl p-5 border border-gray-150 shadow-xs">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold text-gray-400">TOTAL PIUTANG (HARUS TAGIH)</span>
              <span className="p-1.5 rounded-full bg-[#ECF5EF] text-[#1B7A5C]">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-xl font-bold font-mono text-[#1B7A5C]">{formatIDR(totalPiutang)}</p>
            <p className="text-[10px] text-gray-400 mt-1">Dana luar / katering / Gofood yang belum masuk rekas</p>
          </div>
        </div>

        {/* Filters bar */}
        <div className="bg-white p-5 rounded-2xl border border-gray-150 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
          <h4 className="font-bold text-[#0E4D3C] text-base flex items-center gap-2">
            <Landmark className="w-4.5 h-4.5" />
            Buku Catatan Kewajiban Finansial
          </h4>

          <div className="flex gap-3 text-xs">
            <select
              aria-label="Filter Tipe Kewajiban"
              value={filterTipe}
              onChange={(e) => setFilterTipe(e.target.value as any)}
              className="bg-gray-50 border border-gray-200 p-2 rounded-lg font-semibold cursor-pointer outline-hidden focus:ring-1 focus:ring-[#1B7A5C] text-gray-700"
            >
              <option value="Semua">Tipe: Semua Jenis</option>
              <option value="utang">Tipe: Utang Kita</option>
              <option value="piutang">Tipe: Piutang Luar</option>
            </select>

            <select
              aria-label="Filter Pelunasan"
              value={filterPaid}
              onChange={(e) => setFilterPaid(e.target.value as any)}
              className="bg-gray-50 border border-gray-200 p-2 rounded-lg font-semibold cursor-pointer outline-hidden focus:ring-1 focus:ring-[#1B7A5C] text-gray-700"
            >
              <option value="Semua">Pelunasan: Semua</option>
              <option value="lunas">Pelunasan: Lunas</option>
              <option value="belum">Pelunasan: Belum Lunas</option>
            </select>
          </div>
        </div>

        {/* Debts Table list */}
        <div className="bg-white rounded-2xl border border-gray-150 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-medium text-gray-750">
              <thead>
                <tr className="bg-[#F7F8F5] border-b border-gray-200 text-gray-400 font-bold">
                  <th className="px-6 py-4">Pihak Penanggung</th>
                  <th className="px-6 py-4">Tipe Kewajiban</th>
                  <th className="px-6 py-4">Jatuh Tempo</th>
                  <th className="px-6 py-4">Status Tagihan</th>
                  <th className="px-6 py-4 text-right">Nominal</th>
                  <th className="px-6 py-4 text-center">Opsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDebts.map(d => (
                  <tr key={d.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-4 font-extrabold text-gray-800">{d.namaPihak}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold ${
                        d.tipe === 'utang' ? 'bg-amber-50 text-[#D9822B]' : 'bg-[#ECF5EF] text-[#1B7A5C]'
                      }`}>
                        {d.tipe === 'utang' ? 'Utang Usaha' : 'Piutang Luar'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-450 font-mono font-bold">{d.jatuhTempo}</td>
                    <td className="px-6 py-4">
                      {d.status === 'lunas' ? (
                        <span className="flex items-center gap-1 text-[#1B7A5C] font-semibold">
                          <CheckCircle className="w-4 h-4" /> Lunas
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-amber-655 font-semibold">
                          <Clock className="w-4 h-4" /> Belum
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-bold font-mono text-sm text-gray-800">
                      {formatIDR(d.nominal)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        id={`mark-paid-${d.id}`}
                        onClick={() => handleUpdatePaidStatus(d.id, d.status)}
                        className={`text-[10px] font-extrabold px-3 py-1.5 rounded-lg border shadow-3xs cursor-pointer transition-all ${
                          d.status === 'lunas'
                            ? 'bg-amber-50 text-[#D9822B] border-amber-200 hover:bg-amber-100'
                            : 'bg-[#ECF5EF] text-[#1B7A5C] border-[#1B7A5C]/30 hover:bg-[#dcede1]'
                        }`}
                      >
                        {d.status === 'lunas' ? 'Batalkan Pelunasan' : 'Tandai Lunas'}
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredDebts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-gray-400 italic font-semibold">
                      Tidak ada catatan kewajiban utang/piutang sesuai filter filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Form section (Right 4 columns) */}
      <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-gray-150 shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-[#0E4D3C] text-base">Arsipkan Kewajiban</h3>
          <p className="text-xs text-gray-400">Simpan agenda jatuh tempo pembayaran agar tidak terlewatkan.</p>
        </div>

        <form onSubmit={handleCreateDebtSubmit} className="space-y-4">
          {/* Tipe selector */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Arah Kewajiban</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="debt-type-utang"
                type="button"
                onClick={() => setTipeDebt('utang')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                  tipeDebt === 'utang'
                    ? 'bg-amber-50 text-[#D9822B] border-[#D9822B]/40'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Utang (Payables)
              </button>
              <button
                id="debt-type-piutang"
                type="button"
                onClick={() => setTipeDebt('piutang')}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition-all border ${
                  tipeDebt === 'piutang'
                    ? 'bg-[#ECF5EF] text-[#1B7A5C] border-[#1B7A5C]/40'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Piutang (Receivables)
              </button>
            </div>
          </div>

          {/* Nama Pihak */}
          <div>
            <label htmlFor="nama-pihak" className="block text-xs font-bold text-gray-500 mb-1">Pihak Terkait</label>
            <input
              id="nama-pihak"
              type="text"
              placeholder="mis: Supplier Kopi Gayo / Pak Heru"
              required
              value={namaPihak}
              onChange={(e) => setNamaPihak(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800 font-semibold"
            />
          </div>

          {/* Nominal */}
          <div>
            <label htmlFor="debt-nominal" className="block text-xs font-bold text-gray-500 mb-1">Jumlah Nominal (Rupiah)</label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-xs font-bold text-gray-400 font-mono">Rp</span>
              <input
                id="debt-nominal"
                type="number"
                placeholder="450000"
                required
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-xs font-bold font-mono bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800"
              />
            </div>
          </div>

          {/* Datetime */}
          <div>
            <label htmlFor="jatuh-tempo" className="block text-xs font-bold text-gray-500 mb-1">Batas Jatuh Tempo</label>
            <input
              id="jatuh-tempo"
              type="date"
              required
              value={jatuhTempo}
              onChange={(e) => setJatuhTempo(e.target.value)}
              className="w-full text-xs bg-gray-50 border border-gray-200 p-2.5 rounded-lg focus:ring-1 focus:ring-[#1B7A5C] outline-hidden text-gray-800 font-mono font-bold"
            />
          </div>

          <button
            id="save-debt-btn"
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-[#0E4D3C] hover:bg-[#155a47] font-bold text-xs text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            {isSubmitting ? 'Mengarsip...' : 'Daftarkan Catatan Baru'}
          </button>
        </form>
      </div>
    </div>
  );
}
