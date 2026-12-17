import { seedDemo } from "./demo";
import { shiftDay } from "./analytics";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fifo, Invalid } from "./fifo";

const schema = readFileSync(process.cwd() + "/lib/schema.sql", "utf8");
const sql = readFileSync(process.cwd() + "/lib/report.sql", "utf8");
type DB = DatabaseSync;
function transaction(db: DB, fn: () => void) {
  db.exec("BEGIN IMMEDIATE");
  try {
    fn();
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function open(
  file = process.env.EXPIM_DB || "expim.sqlite",
  expanded = false,
) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=5000");
  if (!db.prepare("PRAGMA user_version").get()?.user_version)
    transaction(db, () => {
      if (db.prepare("PRAGMA user_version").get()?.user_version) return;
      db.exec(schema);
      if (expanded) seedDemo(db);
      for (const row of db.prepare("SELECT id FROM products").all())
        replay(db, Number(row.id));
      db.exec("PRAGMA user_version=1");
    });
  return db;
}
function replay(db: DB, product: number) {
  const events = db
    .prepare(
      `SELECT id,at,qty,price,0 sale FROM receipts WHERE product_id=?
 UNION ALL SELECT id,at,qty,price,1 FROM transactions WHERE product_id=?`,
    )
    .all(product, product) as Parameters<typeof fifo>[0];
  db.prepare(
    "DELETE FROM fifo_allocations WHERE sale_id IN (SELECT id FROM transactions WHERE product_id=?)",
  ).run(product);
  const insert = db.prepare("INSERT INTO fifo_allocations VALUES(?,?,?,?)");
  for (const a of fifo(events)) insert.run(a.sale, a.receipt, a.qty, a.price);
}
function dateValid(day: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().startsWith(day)
  );
}
export function add(db: DB, data: FormData) {
  const at = String(data.get("at")),
    product = Number(data.get("product")),
    qty = Number(data.get("qty")),
    kind = data.get("kind");
  if (
    !dateValid(at.slice(0, 10)) ||
    !/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(at)
  )
    throw new Invalid("Проверьте дату и время");
  if (
    !Number.isSafeInteger(product) ||
    !db.prepare("SELECT id FROM products WHERE id=?").get(product) ||
    !["sale", "receipt"].includes(String(kind))
  )
    throw new Invalid("Выберите товар и операцию");
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000000)
    throw new Invalid("Количество должно быть целым от 1 до 1 000 000");
  function money(key: string) {
    const value = String(data.get(key) || (key === "price" ? "" : "0")).replace(
      ",",
      ".",
    );
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(value))
      throw new Invalid(
        "Введите сумму от 0 до 99 999 999,99 ₽ с точностью до копейки",
      );
    const [rub, kop = ""] = value.split(".");
    return Number(rub) * 100 + Number(kop.padEnd(2, "0"));
  }
  const price = money("price");
  if (!Number.isSafeInteger(qty * price))
    throw new Invalid("Слишком большая сумма операции");
  transaction(db, () => {
    if (kind === "receipt")
      db.prepare(
        "INSERT INTO receipts(product_id,at,qty,price) VALUES(?,?,?,?)",
      ).run(product, at, qty, price);
    else {
      const market = String(data.get("market"));
      const listing = db
        .prepare(
          "SELECT id FROM marketplace_listings WHERE product_id=? AND market=?",
        )
        .get(product, market);
      if (!listing) throw new Invalid("Выберите площадку");
      const sale = db
        .prepare("INSERT INTO sales(listing_id,at,qty,price) VALUES(?,?,?,?)")
        .run(listing.id, at, qty, price).lastInsertRowid;
      for (const key of ["commission", "shipping", "ads"])
        db.prepare(
          "INSERT INTO financial_operations(sale_id,at,market,kind,amount) VALUES(?,?,?,?,?)",
        ).run(sale, at, market, key, money(key));
    }
    // Bound lifetime sums before commit so even a multi-period report and
    // opening stock calculations remain exact in integer JS kopecks.
    const limit = db
      .prepare(
        `SELECT
       (SELECT COALESCE(SUM(price*qty),0) FROM sales) > ? OR
       (SELECT COALESCE(SUM(price*qty),0) FROM receipts) +
       (SELECT COALESCE(SUM(amount),0) FROM financial_operations) > ? AS exceeded`,
      )
      .get(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
    if (limit?.exceeded)
      throw new Invalid(
        "Сумма превышает предел точного расчёта в копейках. Проверьте цену и количество.",
      );
    replay(db, product);
  });
}
export type Row = {
  dimension: string;
  label: string;
  id: number | null;
  at: string | null;
  market: string | null;
  price: number | null;
  qty: number;
  revenue: number;
  cost: number;
  expenses: number;
  profit: number;
  commission: number;
  shipping: number;
  ads: number;
};
export function report(db: DB, from?: string, to?: string) {
  const bounds = db
    .prepare(
      "SELECT min(substr(at,1,10)) first,max(substr(at,1,10)) last FROM (SELECT at FROM receipts UNION ALL SELECT at FROM sales)",
    )
    .get() as { first: string; last: string };
  const start = from || bounds.first,
    end = to || bounds.last;
  if (!dateValid(start) || !dateValid(end) || start > end)
    throw new Invalid("Проверьте границы периода");
  const rows = db.prepare(sql).all({ start, end: end + "T23:59" }) as Row[];
  const lots = db
    .prepare(
      `SELECT r.*,sku,r.qty-coalesce(used,0) rest FROM receipts r JOIN products p ON p.id=r.product_id
 LEFT JOIN (SELECT receipt_id,sum(a.qty) used FROM fifo_allocations a JOIN sales s ON s.id=a.sale_id WHERE s.at<=? GROUP BY receipt_id) x ON x.receipt_id=r.id
 WHERE r.at<=? ORDER BY r.at,r.id`,
    )
    .all(end + "T23:59", end + "T23:59") as {
    id: number;
    at: string;
    sku: string;
    price: number;
    qty: number;
    rest: number;
  }[];
  const parts = db
    .prepare(
      `SELECT a.*,r.at FROM fifo_allocations a JOIN receipts r ON r.id=receipt_id JOIN sales s ON s.id=sale_id WHERE s.at BETWEEN ? AND ? ORDER BY r.at,r.id`,
    )
    .all(start, end + "T23:59") as {
    sale_id: number;
    receipt_id: number;
    qty: number;
    price: number;
    at: string;
  }[];
  const length = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  const previousStart = shiftDay(start, -length);
  const previousEnd = shiftDay(start, -1);
  const previous =
    previousStart >= bounds.first && previousStart <= bounds.last
      ? ((
          db
            .prepare(sql)
            .all({ start: previousStart, end: previousEnd + "T23:59" }) as Row[]
        ).find((x) => x.dimension === "total") ?? null)
      : null;
  return {
    start,
    end,
    ...bounds,
    rows,
    lots,
    parts,
    previous,
    previousStart,
    previousEnd,
  };
}
export type Report = ReturnType<typeof report>;
