import { movement, averageSale, change } from "../lib/analytics";
import test from "node:test";
import assert from "node:assert/strict";
import { open, report, add } from "../lib/db";
test("Общий FIFO и контрольные суммы", () => {
  const r = report(open(":memory:"));
  assert.deepEqual(
    r.parts.map((p) => [p.sale_id, p.receipt_id, p.price]),
    [
      [1, 1, 80000],
      [1, 2, 100000],
      [2, 2, 100000],
      [3, 3, 60000],
    ],
  );
  const demo = open(":memory:", true);
  assert.deepEqual(report(demo, r.start, r.end).rows, r.rows);
  const extended = report(demo);
  assert.equal(extended.rows.filter((x) => x.dimension === "sku").length, 10);
  assert.equal(extended.rows.filter((x) => x.dimension === "sale").length, 43);
  assert.equal(
    extended.rows.find((x) => x.dimension === "total")?.profit,
    4435100,
  );
  assert.equal(averageSale(r.rows), 230000);
  assert.equal(r.previous, null);
  assert.deepEqual(movement(r, "Товар А"), {
    opening: 0,
    openingValue: 0,
    purchased: 4,
    spent: 380000,
    sold: 3,
    cost: 280000,
    remaining: 1,
    value: 100000,
  });
  const t = r.rows.find((x) => x.dimension === "total")!;
  assert.deepEqual(
    [t.revenue, t.cost, t.expenses, t.profit],
    [690000, 400000, 129000, 161000],
  );
  assert.deepEqual([t.commission, t.shipping, t.ads], [69000, 27000, 33000]);
  assert.deepEqual(
    r.lots.map((l) => l.rest * l.price),
    [0, 100000, 180000],
  );
  assert.deepEqual(
    Object.fromEntries(
      r.rows
        .filter((x) => ["sku", "market"].includes(x.dimension))
        .map((x) => [x.label, x.profit]),
    ),
    { Ozon: 141000, WB: 20000, "Товар А": 85000, "Товар Б": 76000 },
  );
});
test("С 06.12 сохраняется история FIFO, остаток до продажи Б", () => {
  const db = open(":memory:");
  const r = report(db, "2026-12-06", "2026-12-06");
  const period = report(db, "2026-12-06", "2026-12-07").rows.find(
    (x) => x.dimension === "total",
  )!;
  assert.deepEqual(
    [period.revenue, period.cost, period.expenses, period.profit],
    [390000, 220000, 74000, 96000],
  );
  assert.equal(r.rows.find((x) => x.dimension === "total")?.cost, 100000);
  assert.equal(r.previousStart, "2026-12-05");
  assert.equal(r.previous?.profit, 65000);
  assert.equal(change(20000, r.previous!.profit), -69.2);
  assert.equal(change(123, 0), null);
  assert.equal(movement(r, "Товар А").openingValue, 200000);
  assert.equal(r.parts[0].receipt_id, 2);
  assert.equal(r.lots[2].rest, 5);
});
test("Откат при дефиците, повторная продажа и пересчёт задним числом", () => {
  const db = open(":memory:"),
    before = report(db);
  const f = new FormData();
  Object.entries({
    kind: "sale",
    product: "1",
    qty: "2",
    price: "12.01",
    market: "Ozon",
    at: "2026-12-04T10:00",
    ads: "5",
  }).forEach(([k, v]) => f.set(k, v));
  assert.throws(() => add(db, f), /№2/);
  assert.deepEqual(report(db), before);
  assert.equal(
    db.prepare("SELECT count(*) n FROM financial_operations").get()?.n,
    9,
  );

  f.set("at", "2026-12-07T14:00");
  f.set("price", "1500");
  f.delete("ads");
  assert.throws(() => add(db, f), /доступно 1/);
  assert.deepEqual(report(db), before);
  const receipt = new FormData();
  for (const [k, v] of Object.entries({
    kind: "receipt",
    product: "1",
    qty: "1",
    price: "900",
    at: "2026-12-07T14:00",
  }))
    receipt.set(k, v);
  add(db, receipt);
  add(db, f);
  const after = report(db);
  assert.equal(after.rows.find((x) => x.dimension === "total")?.profit, 271000);
  assert.deepEqual(
    after.parts.filter((p) => p.sale_id === 4).map((p) => p.price),
    [100000, 90000],
  );
  assert.equal(movement(after, "Товар А").remaining, 0);
  receipt.set("at", "2026-11-30T10:00");
  receipt.set("price", "700,01");
  add(db, receipt);
  assert.equal(report(db).rows.find((x) => x.id === 1)?.cost, 150001);
  assert.equal(
    report(db, "2026-12-06", "2026-12-06").rows.find((x) => x.id === 2)?.cost,
    100000,
  );
});
