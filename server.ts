import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '2mb' }));

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/ai/assistant', async (req, res) => {
  try {
    const { question, history, businessContext } = req.body as {
      question?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      businessContext?: Record<string, unknown>;
    };

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'A question is required.' });
      return;
    }

    const ai = createGeminiClient();
    const systemInstruction = [
      'You are an executive business operations advisor inside a centralized SMB management platform.',
      'Analyze the provided real business metrics, services, customers, appointments, invoices, financial ledger, and team data.',
      'Answer concisely with concrete numbers, percentages, and actionable recommendations grounded strictly in the provided data.',
      'Format your answer clearly using short sections or bullet points. Avoid generic fluff and never fabricate numbers not present in the context.',
      `Current Business Snapshot:\n${JSON.stringify(businessContext ?? {}, null, 2)}`,
    ].join('\n\n');

    const contents = [
      ...(Array.isArray(history)
        ? history.slice(-8).map((item) => ({
            role: item.role === 'model' ? 'model' : 'user',
            parts: [{ text: String(item.text || '') }],
          }))
        : []),
      {
        role: 'user',
        parts: [{ text: question.trim() }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });

    res.json({
      answer: response.text ?? 'Unable to generate a response at this time.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process AI assistant request.';
    console.error('AI Assistant Error:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/insights', async (req, res) => {
  try {
    const { businessContext } = req.body as {
      businessContext?: Record<string, unknown>;
    };

    const ai = createGeminiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this business data snapshot and generate a structured performance summary, 3 key operational trends, and 3 concrete optimization actions.\n\nData:\n${JSON.stringify(businessContext ?? {}, null, 2)}`,
      config: {
        systemInstruction:
          'You are a pragmatic small-business operations analyst. Ground every insight strictly in the provided business numbers and records. Keep text crisp and executive.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: '2-3 sentence summary of revenue, profitability, bookings, and operational health.',
            },
            healthLabel: {
              type: Type.STRING,
              description: 'Short label like Strong Growth, Steady Operations, Needs Attention, or Early Stage.',
            },
            trends: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  metric: { type: Type.STRING },
                  detail: { type: Type.STRING },
                },
              },
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  priority: { type: Type.STRING },
                  action: { type: Type.STRING },
                  expectedImpact: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
    res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate AI insights.';
    console.error('AI Insights Error:', message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
