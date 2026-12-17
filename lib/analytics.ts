import type { Report, Row } from "./db";

export function shiftDay(day: string, by: number) {
  const d = new Date(day);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

export function change(current: number, previous: number) {
  if (!previous) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function averageSale(rows: Row[]) {
  const sales = rows.filter((x) => x.dimension === "sale");
  return sales.length
    ? Math.round(sales.reduce((a, x) => a + x.revenue, 0) / sales.length)
    : null;
}

export function movement(r: Report, sku: string) {
  const lots = r.lots.filter((l) => l.sku === sku);
  const incoming = lots.filter((l) => l.at >= r.start);
  const purchased = incoming.reduce((a, l) => a + l.qty, 0);
  const spent = incoming.reduce((a, l) => a + l.qty * l.price, 0);
  const sale = r.rows.find((x) => x.dimension === "sku" && x.label === sku);
  const sold = sale?.qty ?? 0;
  const cost = sale?.cost ?? 0;
  const remaining = lots.reduce((a, l) => a + l.rest, 0);
  const value = lots.reduce((a, l) => a + l.rest * l.price, 0);
  // Reverse only this period's movements from the closing FIFO balance.
  return {
    opening: remaining + sold - purchased,
    openingValue: value + cost - spent,
    purchased,
    spent,
    sold,
    cost,
    remaining,
    value,
  };
}
