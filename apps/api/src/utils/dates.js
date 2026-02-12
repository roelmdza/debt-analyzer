export function parseDate(dateString) {
  if (!dateString) return null;
  
  // Si ya está en formato YYYY-MM-DD, retornarlo
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  
  // Intentar parsear DD/MM/YYYY
  const ddmmyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  // Intentar parsear MM/DD/YYYY (formato americano)
  const mmddyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mmddyyyyMatch) {
    const [, first, second, year] = mmddyyyyMatch;
    // Asumir DD/MM/YYYY por defecto (formato latinoamericano)
    return `${year}-${second.padStart(2, '0')}-${first.padStart(2, '0')}`;
  }
  
  return null;
}
