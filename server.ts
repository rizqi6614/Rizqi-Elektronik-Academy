import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

// Load environment variables from .env
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON bodies
  app.use(express.json());

  // API Proxy Route for the OpenAI-compatible Chat endpoint
  app.post("/api/chat", async (req, res) => {
    try {
      const { model, messages, temperature } = req.body;
      
      const apiKey = process.env.STUDENT_BOT_API_KEY || "idr_TtBJREvPGJVgVVqfiy3TUBnX8x3Bajeg";
      const baseUrl = process.env.STUDENT_BOT_BASE_URL || "https://id.solution.qzz.io/v1";
      
      const selectedModel = model || "qd/DeepSeek-V4-Flash";

      console.log(`[PROXY] Requesting ${baseUrl}/chat/completions for model: ${selectedModel}`);

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: messages,
          temperature: temperature ?? 0.7,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(`[PROXY ERROR] External API status ${response.status}: ${errText}`);
        return res.status(response.status).json({
          error: `API returned error status ${response.status}`,
          details: errText,
        });
      }

      const data = await response.json();
      return res.json(data);
    } catch (error: any) {
      console.error("[PROXY FATAL ERROR]:", error);
      return res.status(500).json({
        error: "Internal Server Error in Chat Proxy",
        message: error.message,
      });
    }
  });

  // Serve static assets and bundle React app
  if (process.env.NODE_ENV !== "production") {
    console.log("[SERVER] Starting in DEVELOPMENT mode with Vite middleware.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("[SERVER] Starting in PRODUCTION mode.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER] Ready & running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("[SERVER REJECTION]:", err);
});
