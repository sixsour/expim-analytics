import type { DatabaseSync } from "node:sqlite";
import { catalog } from "./catalog";

// Additional demo events start after the entire assignment period.
export function seedDemo(db: DatabaseSync) {
  const receipt = db.prepare(
    "INSERT INTO receipts(product_id,at,qty,price) VALUES(?,?,?,?)",
  );
  const sale = db.prepare(
    "INSERT INTO sales(listing_id,at,qty,price) VALUES(?,?,?,?)",
  );
  const fee = db.prepare(
    "INSERT INTO financial_operations(sale_id,at,market,kind,amount) VALUES(?,?,?,?,?)",
  );
  const prices = [
    [920, 1690],
    [650, 1290],
    [1890, 3490],
    [480, 1190],
    [740, 1490],
    [2230, 3990],
    [3390, 5290],
    [1470, 2590],
    [850, 1190],
    [390, 890],
  ];
  const date = (day: number, hour: number) =>
    "2026-12-" + String(day).padStart(2, "0") + "T" + hour + ":00";
  for (const [sku, { id }] of Object.entries(catalog)) {
    if (id > 2) {
      db.prepare("INSERT INTO products VALUES(?,?)").run(id, sku);
      for (const market of ["Ozon", "WB"])
        db.prepare("INSERT INTO marketplace_listings VALUES(?,?,?,?)").run(
          2 * id - (market === "Ozon" ? 1 : 0),
          id,
          market,
          market + "-" + sku,
        );
    }
    const [cost, price] = prices[id - 1];
    receipt.run(id, date(8, 10), 6, cost * 100);
    receipt.run(id, date(12, 10), 8, (cost + 30) * 100);
    for (let n = 0; n < 4; n++) {
      const at = date(8 + ((id - 1 + 3 * n) % 10), 11 + n);
      const qty = 1 + ((id + n) % 3);
      const wb = (id + n) % 2;
      const market = wb ? "WB" : "Ozon";
      const amount = (price - (wb ? 60 : 0)) * 100;
      const sid = sale.run(2 * id - 1 + wb, at, qty, amount).lastInsertRowid;
      fee.run(
        sid,
        at,
        market,
        "commission",
        Math.round((amount * qty * (wb ? 14 : 11)) / 100),
      );
      fee.run(sid, at, market, "shipping", (wb ? 90 : 70) * qty * 100);
      fee.run(sid, at, market, "ads", (80 + id * 10) * 100);
    }
  }
}
