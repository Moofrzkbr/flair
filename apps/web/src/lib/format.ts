/** Mise en forme française des montants et durées. */

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const euroRond = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export const eur = (n: number) => euro.format(n);
/** Sans centimes quand ils sont nuls : « 18 € », « 18,50 € » */
export const eurCourt = (n: number) => (Number.isInteger(n) ? euroRond.format(n) : euro.format(n));
/** Montant signé : « +14,20 € » / « −3,10 € » (vrai signe moins) */
export const eurSigne = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${euro.format(Math.abs(n))}`;
export const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))} %`;

/** Ancienneté compacte : « 4 s », « 2 min », « 3 h », « 5 j » */
export function age(fromMs: number, nowMs: number): string {
  const s = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} j`;
}

export function octets(n: number): string {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}
