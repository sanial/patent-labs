import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(process.cwd(), ".env.local"), override: true });

const PUBLIC_MODEL = "gemini-3-flash-preview";
const PUBLIC_COMPARE_MODEL = "gemini-3.1-pro-preview";
const PRIVACY_MODEL = "gemma-4-31b-it";

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Add it to .env.local to enable hosted Gemma and Gemini features.");
  }

  return new GoogleGenAI({ apiKey });
};

const getPatentAbstract = (record: any) => {
  const metadata = record?.applicationMetaData ?? {};
  const title = metadata.inventionTitle || record?.inventionTitle;
  const filingDate = metadata.filingDate || record?.filingDate;
  const status = metadata.applicationStatusDescriptionText || record?.applicationStatusDescriptionText;

  return [title, filingDate ? `Filed: ${filingDate}` : null, status ? `Status: ${status}` : null]
    .filter(Boolean)
    .join(". ");
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.post("/api/ai-search", async (req, res) => {
    try {
      const { query } = req.body;

      if (!query || typeof query !== "string") {
        return res.status(400).json({ results: [], error: "A search query is required." });
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: PUBLIC_MODEL,
        contents: [{ parts: [{ text: `Search for recent patents related to: ${query}. Provide a list of 5 patents with their ID, Title, and a brief Abstract.` }] }],
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              patents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    abstract: { type: Type.STRING },
                  },
                  required: ["id", "title", "abstract"],
                },
              },
            },
            required: ["patents"],
          },
        },
      });

      const data = JSON.parse(response.text || "{}");
      res.json({ results: data.patents || [] });
    } catch (error: any) {
      console.error("AI search error:", error.message);
      res.status(500).json({
        results: [],
        error: error.message || "AI search failed.",
      });
    }
  });

  // Patent Search Proxy (Multiple providers with fallbacks)
  app.post("/api/patent-search", async (req, res) => {
    try {
      const { query } = req.body;
      console.log(`Searching patents for: ${query}`);

      if (!query || typeof query !== "string") {
        return res.status(400).json({ results: [], error: "A search query is required." });
      }

      const usptoApiKey = process.env.USPTO_API_KEY;

      if (!usptoApiKey) {
        return res.status(503).json({
          results: [],
          error: "USPTO_API_KEY is missing. Add it to .env.local to enable live USPTO search.",
        });
      }

      const usptoResponse = await axios.post(
        "https://api.uspto.gov/api/v1/patent/applications/search",
        {
          q: query,
          pagination: {
            offset: 0,
            limit: 10,
          },
          sort: [
            {
              field: "applicationMetaData.filingDate",
              order: "Desc",
            },
          ],
          fields: ["applicationNumberText", "applicationMetaData"],
        },
        {
          timeout: 10000,
          headers: {
            "x-api-key": usptoApiKey,
          },
        }
      );

      const rawResults = usptoResponse.data?.patentFileWrapperDataBag ?? [];
      const results = rawResults.map((record: any) => ({
        id: String(record.applicationNumberText || record.applicationNumber || "").replace(/,/g, ""),
        title: record.applicationMetaData?.inventionTitle || "Untitled USPTO application",
        abstract: getPatentAbstract(record) || "No summary available from the USPTO applications endpoint.",
      }));

      console.log(`USPTO applications API returned ${results.length} result(s)`);
      res.json({ results });
    } catch (error: any) {
      console.error("Search Proxy Error:", error.response?.data || error.message);
      res.status(error.response?.status || 500).json({
        results: [],
        error: error.response?.status === 403
          ? "USPTO rejected the request. Verify USPTO_API_KEY in .env.local."
          : "USPTO search failed.",
      });
    }
  });

  app.post("/api/synthesize", async (req, res) => {
    try {
      const { patentText, privacyMode } = req.body;

      if (!patentText || typeof patentText !== "string") {
        return res.status(400).json({ error: "Patent text is required." });
      }

      const ai = getAiClient();
      const model = privacyMode ? PRIVACY_MODEL : PUBLIC_MODEL;
      const systemInstruction = `You are a technical patent analyst.
Synthesize the provided patent text into a Mermaid.js diagram (graph TD or sequenceDiagram).
Focus on the core technical architecture and claims.
Output ONLY the Mermaid code block.
IMPORTANT: Do not use commas in patent numbers (e.g., use 1234567 instead of 1,234,567).
${privacyMode ? "PRIVACY MODE ENABLED: Use Gemma 4 and focus on abstract technical structures." : ""}`;

      const response = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: `Patent Text: ${patentText}` }] }],
        config: {
          systemInstruction,
          temperature: 0.2,
        },
      });

      res.json({ code: response.text || "" });
    } catch (error: any) {
      console.error("Synthesis error:", error.message);
      res.status(500).json({ error: error.message || "Synthesis failed." });
    }
  });

  app.post("/api/compare", async (req, res) => {
    try {
      const { patents, privacyMode } = req.body;

      if (!Array.isArray(patents) || patents.length === 0) {
        return res.status(400).json({ error: "At least one patent is required." });
      }

      const ai = getAiClient();
      const model = privacyMode ? PRIVACY_MODEL : PUBLIC_COMPARE_MODEL;
      const systemInstruction = `You are a technical patent analyst.
Compare and contrast the following patents.
Synthesize the comparison into a Mermaid.js diagram showing overlapping and unique technologies.
Output ONLY the Mermaid code block.
IMPORTANT: Do not use commas in patent numbers (e.g., use 1234567 instead of 1,234,567).
${privacyMode ? "PRIVACY MODE ENABLED: Use Gemma 4 and focus on abstract technical structures." : ""}`;

      const response = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: `Patents to compare:\n${patents.join("\n---\n")}` }] }],
        config: {
          systemInstruction,
          temperature: 0.2,
        },
      });

      res.json({ code: response.text || "" });
    } catch (error: any) {
      console.error("Comparison error:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
