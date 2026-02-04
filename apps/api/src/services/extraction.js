import fs from 'node:fs/promises';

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
      category: 'Supermercado'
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
      category: 'Suscripciones'
    },
    {
      date: '2026-01-16',
      description: 'RESTAURANT LUNA',
      amount: 64.5,
      currency: 'USD',
      merchant: 'Restaurante Luna',
      category: 'Restaurantes'
    },
    {
      date: '2026-01-21',
      description: 'PAGO MINIMO',
      amount: -100,
      currency: 'USD',
      merchant: 'Pago',
      category: 'Pagos'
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

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: 'Extrae del PDF del estado de cuenta la informacion general y todas las transacciones. Devuelve JSON con fields: statement {periodStart, periodEnd, statementDate, cardName, balance, creditLimit, currency} y transactions [{date, description, amount, currency, merchant, category}].'
          },
          {
            inline_data: {
              mime_type: 'application/pdf',
              data: pdfBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2
    }
  };

  const resolvedModel = model || 'gemini-1.5-pro';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${resolvedModel}:generateContent?key=${geminiApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini extraction failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) {
    throw new Error('Gemini extraction returned empty response');
  }

  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error('Gemini extraction did not return valid JSON');
  }
}
