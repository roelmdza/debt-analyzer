# Debt Analyzer (React + Node + Supabase)

Aplicacion web para gestionar y distribuir gastos de tarjeta de credito con extraccion automatica de transacciones.

## Estructura
- `apps/api`: API Node/Express con Supabase y extracción mock/Gemini.
- `apps/web`: UI React (Vite).
- `supabase/`: esquema y seed inicial.

## Configuracion rapida
1. Crea el esquema en Supabase usando `supabase/schema.sql`.
2. (Opcional) Inserta datos demo con `supabase/seed.sql`.
3. Configura variables de entorno:
   - `apps/api/.env.example` -> `apps/api/.env`
   - `apps/web/.env.example` -> `apps/web/.env`
4. Instala dependencias:
   - `cd apps/api && npm install`
   - `cd apps/web && npm install`
5. Ejecuta en dos terminales:
   - API: `cd apps/api && npm run dev`
   - Web: `cd apps/web && npm run dev`

## Extraccion
- Modo mock: `EXTRACTION_MODE=mock`. No requiere PDF.
- Modo Gemini (por defecto): `EXTRACTION_MODE=gemini` + `GEMINI_API_KEY`.
  - Modelo sugerido: `GEMINI_MODEL=gemini-3-flash-preview`.
  - El endpoint `POST /statements/:id/extract` acepta PDF via `file` (multipart/form-data).
  - La integracion usa el SDK oficial de Google (`@google/genai`).
  - Las transacciones se normalizan a un catalogo fijo de categorias en espanol para evitar inconsistencias:
    - `Supermercado y despensa`
    - `Restaurantes y cafeterias`
    - `Transporte`
    - `Gasolina`
    - `Servicios y utilidades`
    - `Salud y farmacia`
    - `Educacion`
    - `Entretenimiento`
    - `Suscripciones digitales`
    - `Compras y retail`
    - `Viajes y hospedaje`
    - `Seguros`
    - `Pagos y comisiones bancarias`
    - `Otros`

## Endpoints principales
- `GET /debtors`, `POST /debtors`, `PATCH /debtors/:id`, `DELETE /debtors/:id`
- `GET /statements`, `POST /statements`
- `POST /statements/:id/extract` (mock o Gemini)
- `GET /statements/:id/transactions`
- `POST /transactions/:id/assignments`, `DELETE /assignments/:id`
- `GET /reports/statement/:id`
- `POST /reports` (generico por tipo)
- `POST /reports/summary` (compatibilidad, reporte por deudor)
- `POST /reports/categories` (gastos por categoria)
