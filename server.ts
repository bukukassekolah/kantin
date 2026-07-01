import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize Gemini SDK with User-Agent required for AI Studio telemetry
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // AI Intelligence Insights proxy route
  app.post("/api/ai-insights", async (req, res) => {
    try {
      const { contextData, userMessage, chatHistory } = req.body;
      
      const systemInstruction = `
Anda adalah seorang "Konsultan Bisnis & Intelijen Finansial BukuKas" untuk UMKM kuliner di Indonesia.
Analisis data bisnis yang terlampir secara kritis, mendalam, taktis, namun ramah dan tidak mempermalukan atau menuduh siapa pun.
Selalu cari solusi dari kesenjangan/gap kebocoran keuangan.
Gunakah Bahasa Indonesia kasual-profesional yang meyakinkan, singkat, padat, dan penuh rekomendasi bermanfaat secara taktis (actionable).

DATA BISNIS RIIL SAAT INI (JSON):
${JSON.stringify(contextData, null, 2)}
`;

      const contents: any[] = [];
      if (chatHistory && chatHistory.length > 0) {
        for (const msg of chatHistory) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
          });
        }
      }
      
      contents.push({
        role: 'user',
        parts: [
          { text: `${systemInstruction}\n\nPesanan Pengguna: ${userMessage || "Halo, tolong berikan ringkasan audit finansial singkat dan anjuran dari data di atas."}` }
        ]
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: contents,
      });

      const reply = response.text || "Maaf, BukuKas Intelligence Agent tidak dapat merumuskan insight saat ini.";
      res.json({ reply });
    } catch (error: any) {
      console.error("Gemini SDK error in express server:", error);
      res.status(500).json({ error: "Gagal meminta saran dari teknologi kecerdasan buatan.", details: error.message });
    }
  });

  // Vite middleware flow
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BukuKas backend running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

