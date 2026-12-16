// SMALL HELPERS used everywhere: money, dates and lists.
export const CURRENCY = "KSH. ";

// 1500 -> "Ksh. 1,500.00"
export function formatPrice(value) {
  const number = Number(value) || 0;
  return `${CURRENCY} ${number.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// The API sends a plain array today, but if pagination is switched on later
// it sends { results: [...] }. This handles both.
export function asList(data) {
  if (Array.isArray(data)) return data;
  return data?.results ?? [];
  
}

// "2026-12-15T10:30:00Z" -> "15 Dec 2026"
export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
