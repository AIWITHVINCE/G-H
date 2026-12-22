const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

export function formatPhp(amountInCentavos: number): string {
  return pesoFormatter.format(amountInCentavos / 100);
}

export function formatManilaDateTime(value: string): string {
  return dateFormatter.format(new Date(value));
}
