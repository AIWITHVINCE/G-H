export const MAX_MONEY_CENTAVOS = 2_147_483_647;

const wholePesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});
const centavoPesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const manilaMonthFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "2-digit",
  timeZone: "Asia/Manila",
  year: "numeric",
});

export function formatAdminPhp(amountInCentavos: number): string {
  const amountInPesos = amountInCentavos / 100;
  return Number.isInteger(amountInPesos)
    ? wholePesoFormatter.format(amountInPesos)
    : centavoPesoFormatter.format(amountInPesos);
}

export function getCurrentManilaMonth(): string {
  const parts = manilaMonthFormatter.formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  if (!year || !month) {
    throw new Error("The current Manila month could not be determined.");
  }
  return `${year}-${month}`;
}

export function formatMoneyInput(amountInCentavos: number): string {
  return (amountInCentavos / 100).toFixed(2);
}

export function parseMoneyInput(value: string): number | null {
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const pesos = Number(match[1]);
  const centavos = Number((match[2] ?? "").padEnd(2, "0"));
  const amount = pesos * 100 + centavos;
  return Number.isSafeInteger(amount) && amount <= MAX_MONEY_CENTAVOS ? amount : null;
}

export function getDaysUntilPurge(archivedAt: string, now = Date.now()): number {
  const purgeTime = new Date(archivedAt).getTime() + 3 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(purgeTime)) {
    return 0;
  }
  return Math.max(0, Math.ceil((purgeTime - now) / (24 * 60 * 60 * 1000)));
}
