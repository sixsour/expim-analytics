export class Invalid extends Error {}
type Event = {
  id: number;
  at: string;
  qty: number;
  price: number;
  sale: number;
};
export function fifo(events: Event[]) {
  const lots: Event[] = [];
  const allocations: {
    sale: number;
    receipt: number;
    qty: number;
    price: number;
  }[] = [];
  let head = 0;
  for (const e of [...events].sort(
    (a, b) => a.at.localeCompare(b.at) || a.sale - b.sale || a.id - b.id,
  )) {
    if (!e.sale) {
      lots.push({ ...e });
      continue;
    }
    let left = e.qty;
    while (left) {
      const lot = lots[head];
      if (!lot)
        throw new Invalid(
          `Недостаточно товара для продажи №${e.id} от ${e.at.replace("T", " ")}. Нужно ${e.qty} шт., доступно ${e.qty - left} шт.`,
        );
      const qty = Math.min(left, lot.qty);
      allocations.push({ sale: e.id, receipt: lot.id, qty, price: lot.price });
      left -= qty;
      lot.qty -= qty;
      if (!lot.qty) head++;
    }
  }
  return allocations;
}
