import { REPORT_TYPES } from "../api";

export const REPORT_TYPE_OPTIONS = [
  {
    id: REPORT_TYPES.DEBTOR_SUMMARY,
    label: 'Deudas por deudor',
    description: 'Agrupa asignaciones y transacciones extra por deudor.'
  },
  {
    id: REPORT_TYPES.EXPENSES_BY_CATEGORY,
    label: 'Gastos por categoria',
    description: 'Agrupa gastos del estado por categoria para detectar en que se gasta.'
  }
];