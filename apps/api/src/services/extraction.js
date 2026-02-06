import fs from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';
import { buildCategoryCatalogPrompt } from './transaction-categories.js';

const DEFAULT_MOCK = {
  statement: {
    periodStart: '2026-01-01',
    periodEnd: '2026-01-31',
    statementDate: '2026-02-02',
    cardName: 'Visa Platino',
    balance: 1875.4,
    creditLimit: 5000,
    currency: 'USD'
  },
  transactions: [
    {
      date: '2026-01-03',
      description: 'SUPER MART 1842',
      amount: 143.2,
      currency: 'USD',
      merchant: 'Super Mart',
      category: 'Supermercado y despensa'
    },
    {
      date: '2026-01-05',
      description: 'UBER TRIP 0129',
      amount: 22.15,
      currency: 'USD',
      merchant: 'Uber',
      category: 'Transporte'
    },
    {
      date: '2026-01-09',
      description: 'STREAMING PRO',
      amount: 12.99,
      currency: 'USD',
      merchant: 'Streaming Pro',
      category: 'Suscripciones digitales'
    },
    {
      date: '2026-01-16',
      description: 'RESTAURANT LUNA',
      amount: 64.5,
      currency: 'USD',
      merchant: 'Restaurante Luna',
      category: 'Restaurantes y cafeterias'
    },
    {
      date: '2026-01-21',
      description: 'PAGO MINIMO',
      amount: -100,
      currency: 'USD',
      merchant: 'Pago',
      category: 'Pagos y comisiones bancarias'
    }
  ]
};

export async function extractStatement({ filePath, mode, geminiApiKey, model }) {
  if (mode === 'mock') {
    return DEFAULT_MOCK;
  }

  if (!geminiApiKey) {
    throw new Error('Missing GEMINI_API_KEY for Gemini extraction');
  }

  if (!filePath) {
    throw new Error('Missing PDF file for Gemini extraction');
  }

  const pdfBytes = await fs.readFile(filePath);
  const pdfBase64 = pdfBytes.toString('base64');

  const contents = [
    {
      text: [
        'Extrae del PDF del estado de cuenta la informacion general y todas las transacciones.',
        'Devuelve JSON con fields: statement {periodStart, periodEnd, statementDate, cardName, balance, creditLimit, currency} y transactions [{date, description, amount, currency, merchant, category}].',
        'La categoria debe ser SIEMPRE una opcion exacta del siguiente catalogo en espanol (no inventes categorias nuevas):',
        buildCategoryCatalogPrompt(),
        "Si no estas seguro, usa 'Otros'."
      ].join('\n')
    },
    {
      inlineData: {
        mimeType: 'application/pdf',
        data: pdfBase64
      }
    }
  ];

  const resolvedModel = model || 'gemini-3-flash-preview';
  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents,
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  });

  const content = response?.text;
  if (!content) {
    throw new Error('Gemini extraction returned empty response');
  }

  try {
    return JSON.parse(stripJsonFence(content));
  } catch (error) {
    throw new Error('Gemini extraction did not return valid JSON');
  }
}

function stripJsonFence(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
  }
  return trimmed;
}
