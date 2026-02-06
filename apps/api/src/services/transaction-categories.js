export const TRANSACTION_CATEGORY_CATALOG = [
  'Supermercado y despensa',
  'Restaurantes y cafeterias',
  'Transporte',
  'Gasolina',
  'Servicios y utilidades',
  'Salud y farmacia',
  'Educacion',
  'Entretenimiento',
  'Suscripciones digitales',
  'Compras y retail',
  'Viajes y hospedaje',
  'Seguros',
  'Pagos y comisiones bancarias',
  'Otros'
];

const CATEGORY_BY_KEYWORD = [
  {
    category: 'Supermercado y despensa',
    keywords: [
      'super',
      'supermercado',
      'despensa',
      'abarrotes',
      'market',
      'walmart',
      'costco',
      'soriana',
      'chedraui',
      'heb'
    ]
  },
  {
    category: 'Restaurantes y cafeterias',
    keywords: [
      'restaurant',
      'restaurante',
      'cafeteria',
      'cafe',
      'comida',
      'starbucks',
      'burger',
      'pizza',
      'taqueria',
      'mcdonald'
    ]
  },
  {
    category: 'Transporte',
    keywords: [
      'uber',
      'didi',
      'cabify',
      'taxi',
      'metro',
      'autobus',
      'camion',
      'movilidad',
      'peaje',
      'caseta',
      'estacionamiento',
      'parking'
    ]
  },
  {
    category: 'Gasolina',
    keywords: ['gasolina', 'gas', 'pemex', 'oxxo gas', 'shell', 'bp', 'mobil']
  },
  {
    category: 'Servicios y utilidades',
    keywords: [
      'luz',
      'agua',
      'internet',
      'telefono',
      'telcel',
      'at&t',
      'movistar',
      'telmex',
      'cfe',
      'izzi',
      'totalplay',
      'megacable'
    ]
  },
  {
    category: 'Salud y farmacia',
    keywords: [
      'farmacia',
      'medic',
      'doctor',
      'hospital',
      'clinica',
      'laboratorio',
      'analisis'
    ]
  },
  {
    category: 'Educacion',
    keywords: ['colegiatura', 'escuela', 'universidad', 'curso', 'udemy', 'platzi']
  },
  {
    category: 'Entretenimiento',
    keywords: ['cine', 'teatro', 'concierto', 'evento', 'juego', 'steam', 'xbox', 'playstation']
  },
  {
    category: 'Suscripciones digitales',
    keywords: [
      'suscripcion',
      'subscription',
      'netflix',
      'spotify',
      'disney',
      'hbo',
      'prime',
      'youtube premium',
      'apple music',
      'icloud'
    ]
  },
  {
    category: 'Compras y retail',
    keywords: [
      'amazon',
      'mercado libre',
      'ml',
      'liverpool',
      'sears',
      'zara',
      'h&m',
      'retail',
      'tienda',
      'departamental',
      'ecommerce'
    ]
  },
  {
    category: 'Viajes y hospedaje',
    keywords: [
      'hotel',
      'airbnb',
      'booking',
      'expedia',
      'vuelo',
      'flight',
      'aeromexico',
      'volaris',
      'viva aerobus'
    ]
  },
  {
    category: 'Seguros',
    keywords: ['seguro', 'poliza', 'aseguradora', 'gmm']
  },
  {
    category: 'Pagos y comisiones bancarias',
    keywords: [
      'pago',
      'abono',
      'comision',
      'interes',
      'anualidad',
      'cash advance',
      'disposicion',
      'ajuste'
    ]
  }
];

const EXACT_CATEGORY_ALIASES = new Map(
  [
    ['supermercado', 'Supermercado y despensa'],
    ['despensa', 'Supermercado y despensa'],
    ['restaurantes', 'Restaurantes y cafeterias'],
    ['restaurante', 'Restaurantes y cafeterias'],
    ['cafeterias', 'Restaurantes y cafeterias'],
    ['transporte', 'Transporte'],
    ['gasolina', 'Gasolina'],
    ['servicios', 'Servicios y utilidades'],
    ['servicios y utilidades', 'Servicios y utilidades'],
    ['salud', 'Salud y farmacia'],
    ['farmacia', 'Salud y farmacia'],
    ['educacion', 'Educacion'],
    ['entretenimiento', 'Entretenimiento'],
    ['suscripciones', 'Suscripciones digitales'],
    ['suscripciones digitales', 'Suscripciones digitales'],
    ['compras', 'Compras y retail'],
    ['retail', 'Compras y retail'],
    ['viajes', 'Viajes y hospedaje'],
    ['viajes y hospedaje', 'Viajes y hospedaje'],
    ['seguros', 'Seguros'],
    ['pagos', 'Pagos y comisiones bancarias'],
    ['pagos y comisiones', 'Pagos y comisiones bancarias'],
    ['pagos y comisiones bancarias', 'Pagos y comisiones bancarias'],
    ['otros', 'Otros']
  ].map(([key, value]) => [normalizeText(key), value])
);

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTransactionCategory({
  rawCategory,
  description,
  merchant,
  amount
}) {
  const categoryText = normalizeText(rawCategory);
  const sourceText = normalizeText([rawCategory, description, merchant].filter(Boolean).join(' '));

  if (EXACT_CATEGORY_ALIASES.has(categoryText)) {
    return EXACT_CATEGORY_ALIASES.get(categoryText);
  }

  for (const rule of CATEGORY_BY_KEYWORD) {
    if (rule.keywords.some((keyword) => sourceText.includes(normalizeText(keyword)))) {
      return rule.category;
    }
  }

  if (Number(amount || 0) <= 0) {
    return 'Pagos y comisiones bancarias';
  }

  return 'Otros';
}

export function buildCategoryCatalogPrompt() {
  return TRANSACTION_CATEGORY_CATALOG.map((category) => `- ${category}`).join('\n');
}
