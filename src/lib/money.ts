export function formatZar(n: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 2,
  }).format(n);
}

// Backwards-compatible export for older imports.
export const formatKes = formatZar;

