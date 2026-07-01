import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, AlertCircle} from 'lucide-react';
import { DatabaseState } from '../types';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AiAssistantTabProps {
  db: DatabaseState;
  currentOutletId: string;
}

export default function AiAssistantTab({ db, currentOutletId }: AiAssistantTabProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Halo! Saya **BukuKas AI**, konsultan keuangan bisnis kuliner Anda. Saya telah membaca seluruh data transaksi, stok bahan baku, resep, serta HPP outlet Anda secara otomatis. Silakan tanyakan apa pun mengenai deteksi kebocoran keuntungan, analisis efisiensi menu, atau saran finansial taktis!',
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = { role: 'user', content: textToSend };
    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);
    setApiError(null);

    // Filter DB strictly for this outlet to reduce tokens scale and improve precision
    const filteredDbForConsultant = {
      namaOutlet: db.outlets.find(o => o.id === currentOutletId)?.namaOutlet || 'Outlet Utama',
      jurnalKas: db.jurnalKas.filter(t => t.OutletId === currentOutletId).slice(0, 50), // last 50 transactions
      stockItems: db.stockItems.filter(s => s.outletId === currentOutletId),
      stockMovements: db.stockMovements.filter(m => {
        const item = db.stockItems.find(si => si.id === m.stockItemId);
        return item && item.outletId === currentOutletId;
      }).slice(0, 50),
      recipes: db.recipes.filter(r => r.outletId === currentOutletId),
      recipeIngredients: db.recipeIngredients.slice(0, 100),
      debts: db.debts, // general
    };

    try {
      const response = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contextData: filteredDbForConsultant,
          userMessage: textToSend,
          chatHistory: messages.slice(-10), // pass last 10 messages for continuous flow
        }),
      });

      if (!response.ok) {
        throw new Error(`Koneksi server gagal: ${response.statusText}`);
      }

      const result = await response.json();
      const botResponse: Message = {
        role: 'assistant',
        content: result.reply || 'Maaf, saya tidak dapat merumuskan insight saat ini.'
      };
      
      setMessages(prev => [...prev, botResponse]);
    } catch (err: any) {
      console.error("AI Insights Request failure:", err);
      // Fallback response with solid business calculations if backend is missing key
      const isBeansDepleted = db.stockItems.some(i => i.id === 'raw-01' && i.stokSaatIni < 1000);
      const isCupsDepleted = db.stockItems.some(i => i.id === 'raw-04' && i.stokSaatIni < 20);
      const hasUnpaidUtang = db.debts.some(d => d.tipe === 'utang' && d.status === 'belum');
      
      let fallbackText = `**MAAF (FALLBACK ACTIVE)**: Saya tidak bisa menghubungi server BukuKas AI, namun asisten luring lokal saya menganalisis database Anda:\n\n`;
      fallbackText += `1. **Logistik**: ${isBeansDepleted ? '🔴 Stok Biji Kopi Matang Anda di Tebet sudah kritis (< 1kg)!' : '🟢 Stok Biji Kopi Espresso masih aman.'}\n`;
      fallbackText += `2. **Kemasan**: ${isCupsDepleted ? '🔴 Stok Cup & Lid plastik kritis (< 20 unit)!' : '🟢 Persediaan kemasan plastik cup masih mencukupi.'}\n`;
      fallbackText += `3. **Keuangan**: ${hasUnpaidUtang ? '🔴 Ada beberapa tagihan supplier jatuh tempo yang belum lunas (silahkan periksa menu Utang).' : '🟢 Tidak ada liabilities kritis terlewati.'}\n\n`;
      fallbackText += `*Silakan pastikan Secrets GEMINI_API_KEY telah dimasukkan di AI Studio Build Settings.*`;
      
      setMessages(prev => [...prev, { role: 'assistant', content: fallbackText }]);
      setApiError("Koneksi server terputus. Menampilkan modul saran luring berbasis database.");
    } finally {
      setIsLoading(false);
    }
  };

  const starterPrompts = [
    { label: 'Analisis Kebocoran', desc: 'Apakah ada indikasi kebocoran?', query: 'Apakah ada tanda-tanda kebocoran keuntungan dari pemakaian bahan baku saya minggu ini?' },
    { label: 'Margin Menu', desc: 'Bagaimana cara menaikkan profit?', query: 'Menu mana yang memberikan margin tertinggi dan bagaimana cara mengoptimasi food cost menu lainnya?' },
    { label: 'Pengeluaran', desc: 'Apakah operasional saya efisien?', query: 'Analisis pengeluaran kas saya dan berikan rekomendasi penghematan logistik.' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-150 shadow-sm flex flex-col h-[600px] overflow-hidden animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-[#0E4D3C] text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
            <Bot className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-sm tracking-tight flex items-center gap-1.5">
              BukuKas AI Premium <span className="text-[9px] bg-[#1B7A5C] text-white font-bold px-1.5 py-0.5 rounded-full uppercase">On-demand Consulting</span>
            </h3>
            <p className="text-[10px] text-white/70">Asisten bisnis pribadi ditenagai Google Gemini 3.5</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs bg-white/10 px-2.5 py-1 rounded-md font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
          Konsultan Finansial Aktif
        </div>
      </div>

      {apiError && (
        <div className="bg-amber-50 text-[#D9822B] text-xs font-semibold px-4 py-2 border-b border-amber-200/55 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Messages layout */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F7F8F5]/40">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 text-xs max-w-2xl ${
              msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
            }`}
          >
            {msg.role === 'assistant' ? (
              <div className="w-8 h-8 rounded-full bg-[#0E4D3C] text-white flex items-center justify-center font-bold text-xs">
                AI
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-gray-300 text-gray-700 font-extrabold flex items-center justify-center text-[10px]">
                ME
              </div>
            )}

            <div className={`p-4 rounded-2xl shadow-3xs leading-relaxed font-semibold transition-all ${
              msg.role === 'user'
                ? 'bg-[#0E4D3C] text-white rounded-tr-none'
                : 'bg-white text-gray-800 border border-gray-150 rounded-tl-none'
            }`}>
              {/* Parse nested bullet markers manually or cleanly with standard layouts */}
              <div className="space-y-1 whitespace-pre-wrap">
                {msg.content.split('\n').map((line, lIdx) => {
                  if (line.match(/^\s*-\s+/)) {
                    return (
                      <li key={lIdx} className="ml-4 list-disc font-medium">
                        {line.replace(/^\s*-\s+/, '')}
                      </li>
                    );
                  }
                  if (line.startsWith('**') || line.includes('**')) {
                    // Primitive support for bold markers
                    const regex = /\*\*(.*?)\*\*/g;
                    const parts = line.split(regex);
                    return (
                      <p key={lIdx} className="font-semibold">
                        {parts.map((p, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx} className="font-extrabold text-[#1B7A5C]">{p}</strong> : p)}
                      </p>
                    );
                  }
                  return <p key={lIdx} className="font-medium text-gray-650">{line}</p>;
                })}
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-[#0E4D3C] text-white flex items-center justify-center font-bold text-xs animate-bounce">
              AI
            </div>
            <div className="bg-white border rounded-2xl rounded-tl-none p-4 shadow-3xl text-xs font-semibold text-gray-400 flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#1B7A5C] rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-[#1B7A5C] rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1.5 h-1.5 bg-[#1B7A5C] rounded-full animate-bounce [animation-delay:0.4s]"></span>
              <span>BukuKas AI sedang merumuskan solusi keuangan...</span>
            </div>
          </div>
        )}

        <div ref={endOfMessagesRef} />
      </div>

      {/* Example starters input button indicators */}
      {messages.length === 1 && (
        <div className="p-4 border-t bg-gray-50 flex flex-col gap-2">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Topik Rekomendasi Audit:</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {starterPrompts.map((sp, idx) => (
              <button
                key={idx}
                id={`starter-prompt-${idx}`}
                onClick={() => handleSendMessage(sp.query)}
                className="p-3 bg-white hover:bg-[#ECF5EF]/60 border rounded-xl text-left transition-all hover:border-[#1B7A5C]/35 cursor-pointer text-xs flex flex-col justify-between h-20"
              >
                <p className="font-bold text-[#0E4D3C]">{sp.label}</p>
                <p className="text-[10px] text-gray-400 font-medium line-clamp-2">{sp.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Form Box */}
      <div className="p-4 border-t border-gray-150 bg-white">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(inputValue);
          }}
          className="flex gap-2"
        >
          <input
            id="chat-input-text"
            type="text"
            disabled={isLoading}
            placeholder="Tanyakan mengenai kebocoran, efisiensi bahan, HPP..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="flex-1 text-xs border border-gray-200 outline-hidden hover:border-gray-250 p-3 rounded-xl focus:ring-1 focus:ring-[#1B7A5C] text-gray-805 font-medium bg-gray-50/50"
          />
          <button
            id="send-chat-btn"
            type="submit"
            disabled={!inputValue.trim() || isLoading}
            className="p-3 px-5 bg-[#0E4D3C] text-white rounded-xl hover:bg-[#125e4a] cursor-pointer font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <span>Kirim</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
