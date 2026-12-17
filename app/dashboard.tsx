"use client";
import { catalog } from "../lib/catalog";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  PackageOpen,
  Download,
  CalendarDays,
  ChevronDown,
  Plus,
  TrendingUp,
  Wallet,
  Layers,
  ReceiptText,
  Package,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  X,
  ArrowLeft,
  Check,
  Boxes,
} from "lucide-react";
import type { Report, Row } from "../lib/db";
import { averageSale, movement, change, shiftDay } from "../lib/analytics";
import { load } from "./actions";
function currency(kopecks: number) {
  const whole = Math.trunc(Math.abs(kopecks) / 100)
    .toLocaleString("ru-RU")
    .replace(/(\d)(?=\d{3}(?:$))/g, "$1 ");
  const fraction = Math.abs(kopecks % 100);
  return (
    (kopecks < 0 ? "-" : "") +
    whole +
    (fraction ? "," + String(fraction).padStart(2, "0") : "") +
    " ₽"
  );
}
const margin = (r: { profit: number; revenue: number }) =>
  r.revenue
    ? ((100 * r.profit) / r.revenue).toLocaleString("ru", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + "%"
    : "н/д";
const day = (d: string) => d.slice(0, 10).split("-").reverse().join(".");
const short = (d: string) =>
  new Date(d).toLocaleDateString("ru", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
function compactPeriod(start: string, end: string) {
  if (start === end) return day(start);
  if (start.slice(0, 7) === end.slice(0, 7))
    return Number(start.slice(-2)) + "–" + short(end) + " " + end.slice(0, 4);
  return day(start) + " — " + day(end);
}
const fees = { commission: "Комиссия", shipping: "Логистика", ads: "Реклама" };
const keys = Object.keys(fees) as (keyof typeof fees)[];
const nav = ["Обзор", "Продажи", "Поступления"];
const headings = [
  "Продано",
  "Выручка",
  "Себестоимость",
  "Расходы",
  "Прибыль",
  "Маржа",
];
const values = (r: Row) => [
  r.qty + " шт.",
  currency(r.revenue),
  currency(r.cost),
  currency(r.expenses),
  currency(r.profit),
  margin(r),
];
const sum = (lots: Report["lots"]) =>
  lots.reduce(
    (a, l) => ({ qty: a.qty + l.rest, cost: a.cost + l.rest * l.price }),
    { qty: 0, cost: 0 },
  );
const productName = (key: string) => catalog[key]?.title ?? key;
function Photo({ sku }: { sku: string }) {
  return (
    <Image
      className="photo"
      src={catalog[sku].image}
      alt=""
      width={72}
      height={72}
    />
  );
}
function Badge({ name }: { name: string }) {
  if (catalog[name])
    return (
      <span className="badge">
        <Photo sku={name} />
        <span>{productName(name)}</span>
      </span>
    );
  return (
    <span className="badge">
      <b className={name}>{name === "WB" ? "WB" : "O"}</b>
      {name === "WB" ? "Wildberries" : name}
    </span>
  );
}
function Chart({ rows, show }: { rows: Row[]; show: (r: Row) => void }) {
  const [group, set] = useState("day");
  const items = rows.filter((x) => x.dimension === group);
  const plot = useRef<HTMLDivElement>(null);
  const [size, resize] = useState(3);
  const [offset, slide] = useState(0);
  useEffect(() => {
    const node = plot.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      resize(Math.max(1, Math.floor(entry.contentRect.width / 142))),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [items.length]);
  useEffect(() => slide(0), [rows, group, size]);
  const last = Math.max(0, items.length - size);
  const stop = Math.max(1, items.length - offset);
  const first = Math.max(0, stop - size);
  const peak = items.reduce(
    (m, r) => Math.max(m, r.revenue, Math.abs(r.profit)),
    100,
  );
  const labelFor = (r: Row) =>
    group === "day" ? short(r.label) : productName(r.label);
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = Math.ceil(peak / 4 / unit) * unit;
  const min = items.reduce(
    (m, r) => Math.min(m, Math.floor(r.profit / step)),
    0,
  );
  const max = items.reduce(
    (m, r) => Math.max(m, Math.ceil(r.revenue / step)),
    1,
  );
  const ticks = Array.from({ length: max + 1 - min }, (_, i) => max - i);
  const pct = (n: number) => (100 * n) / (max - min) + "%";
  return (
    <section className="chart">
      <div className="line">
        <h2>Выручка и прибыль</h2>
        <label className="selector">
          <select
            aria-label="Группировка графика"
            value={group}
            onChange={(e) => set(e.target.value)}
          >
            <option value="day">По дням</option>
            <option value="sku">По товарам</option>
            <option value="market">По площадкам</option>
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="legend">
        <i />
        Выручка
        <i />
        Прибыль
        {last > 0 && (
          <div className="chart-pager">
            <button
              aria-label="Раньше"
              disabled={!first}
              onClick={() => slide(offset + size)}
            >
              <ChevronLeft />
            </button>
            {first + 1}–{stop} из {items.length}
            <button
              aria-label="Позже"
              disabled={!offset}
              onClick={() => slide(Math.max(0, offset - size))}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      {!items.length ? (
        <p>Нет продаж за период</p>
      ) : (
        <>
          <div className="mobile-chart">
            {items.map((item) => (
              <button key={item.label} onClick={() => show(item)}>
                <span>{labelFor(item)}</span>
                {[item.revenue, item.profit].map((v, index) => (
                  <span className="metric-bar" key={index}>
                    <span className="track">
                      <span
                        style={{
                          width: (100 * Math.abs(v)) / peak + "%",
                          background:
                            v < 0
                              ? "#c03548"
                              : index
                                ? "var(--c2)"
                                : "var(--c0)",
                        }}
                      />
                    </span>
                    <span
                      aria-label={index ? "Прибыль" : "Выручка"}
                      className={v < 0 ? "red" : ""}
                    >
                      {currency(v)}
                    </span>
                  </span>
                ))}
              </button>
            ))}
          </div>
          <div className="plot" ref={plot}>
            {ticks.map((n) => (
              <div
                className="gridline"
                key={n}
                style={{ bottom: pct(n - min) }}
              >
                <span>
                  {((n * step) / 100).toLocaleString("ru", {
                    notation: "compact",
                  })}
                </span>
              </div>
            ))}
            <div className="bars">
              {items.slice(first, stop).map((r) => (
                <button
                  key={r.label}
                  onClick={() => show(r)}
                  title={
                    r.label +
                    " · Выручка " +
                    currency(r.revenue) +
                    " · Прибыль " +
                    currency(r.profit)
                  }
                >
                  {[r.revenue, r.profit].map((v, i) => (
                    <div
                      key={i}
                      style={{
                        height: pct(Math.abs(v) / step),
                        bottom: pct(Math.min(0, v / step) - min),
                      }}
                      className={v < 0 ? "negative" : ""}
                    >
                      <small>
                        {Math.abs(v) >= 1000000 ||
                        (Math.abs(v) >= 100000 && v % 100)
                          ? (v / 100).toLocaleString("ru", {
                              notation: "compact",
                              maximumFractionDigits: 1,
                            })
                          : currency(v)}
                      </small>
                    </div>
                  ))}
                  <span>
                    {group === "day"
                      ? short(r.label)
                      : (catalog[r.label]?.model ?? r.label)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
function Donut({
  row,
  show,
}: {
  row: Row;
  show: (key?: keyof typeof fees) => void;
}) {
  let offset = 0;
  return (
    <section className="donut">
      <h2>Структура расходов</h2>
      <div className="ring">
        <svg viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="51"
            fill="none"
            stroke="#f1f2f7"
            strokeWidth="15"
          />
          {keys.map((k, i) => {
            const n = row.expenses ? (100 * row[k]) / row.expenses : 0;
            const start = offset;
            offset += n;
            return (
              n > 0 && (
                <circle
                  key={k}
                  cx="60"
                  cy="60"
                  r="51"
                  fill="none"
                  stroke={"var(--c" + i + ")"}
                  strokeWidth="15"
                  pathLength="100"
                  strokeDasharray={
                    Math.max(0.01, n - (n === 100 ? 0 : Math.min(0.7, n / 4))) +
                    " 100"
                  }
                  strokeDashoffset={-start}
                  onClick={() => show(k)}
                />
              )
            );
          })}
        </svg>
        <button onClick={() => show()}>
          Всего<strong>{currency(row.expenses)}</strong>
        </button>
      </div>
      {keys.map((k, i) => (
        <button className="fee" key={k} onClick={() => show(k)}>
          <i style={{ background: "var(--c" + i + ")" }} />
          {fees[k]}
          <b>{currency(row[k])}</b>
          <span>
            {row.expenses
              ? Math.round((row[k] * 100) / row.expenses) + "%"
              : "—"}
          </span>
        </button>
      ))}
    </section>
  );
}
const ranking = {
  profit: "По прибыли",
  revenue: "По выручке",
  qty: "По количеству",
  expenses: "По расходам",
  margin: "По марже",
};
type Rank = keyof typeof ranking;
function score(x: Row, rank: Rank) {
  return rank === "margin"
    ? x.revenue
      ? x.profit / x.revenue
      : -Infinity
    : x[rank];
}
type Panel = "period" | "add" | "stock" | "list" | "detail";
export default function Dashboard({
  initial,
  expanded,
}: {
  initial: Report;
  expanded: boolean;
}) {
  const skus = Object.keys(catalog).filter(
    (k) => expanded || catalog[k].id <= 2,
  );
  const [selectedSku, pick] = useState(skus[0]);
  const [r, set] = useState(initial),
    [page, go] = useState(0),
    [group, groupBy] = useState("sku"),
    [rank, sortBy] = useState<Rank>("profit"),
    [panel, open] = useState<Panel | null>(null),
    [sale, select] = useState<Row>(),
    [filter, filterBy] = useState<Row>(),
    [title, name] = useState(""),
    [kind, choose] = useState("sale"),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [toast, notify] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (error)
      dialog.current
        ?.querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [error]);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
    fail("");
  }, [panel]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const rows = (key: string) => r.rows.filter((x) => x.dimension === key);
  const t =
    rows("total")[0] ||
    ({
      profit: 0,
      revenue: 0,
      cost: 0,
      expenses: 0,
      qty: 0,
      commission: 0,
      shipping: 0,
      ads: 0,
      label: "Итого",
    } as Row);
  const stock = sum(r.lots);
  const average = averageSale(r.rows);
  const ranked = rows(group).sort((a, b) => score(b, rank) - score(a, rank));
  const sales = rows("sale").sort(
    (a, b) => b.at!.localeCompare(a.at!) || b.id! - a.id!,
  );
  const tableRows = page ? sales : ranked;
  const bought = r.lots
    .filter((l) => l.at >= r.start)
    .reduce((a, l) => a + l.qty * l.price, 0);

  const previous = r.previous;
  const previousValues = previous
    ? [
        previous.profit,
        previous.revenue,
        previous.cost,
        previous.expenses,
        stock.cost + t.cost - bought,
      ]
    : [];
  const compared = [t.profit, t.revenue, t.cost, t.expenses, stock.cost];
  const historySku = filter?.dimension === "sku" ? filter.label : null;
  const list = sales.filter(
    (x) =>
      !filter ||
      (filter.dimension === "sku" && x.label === filter.label) ||
      (filter.dimension === "market" && x.market === filter.label) ||
      (filter.dimension === "day" && x.at!.startsWith(filter.label)),
  );
  const receipts = r.lots.filter((l) => l.at >= r.start).reverse();
  function show(label: string, row?: Row) {
    filterBy(row);
    name(productName(label));
    open("list");
  }
  function detail(x: Row) {
    select(x);
    open("detail");
  }
  async function refresh(start?: string, end?: string, f?: FormData) {
    wait(true);
    fail("");
    try {
      const result = await load(expanded, start, end, f);
      if (result.data) {
        set(result.data);
        open(null);
        if (f)
          notify(
            (kind === "sale" ? "Продажа добавлена" : "Поступление добавлено") +
              (start !== result.data.start || end !== result.data.end
                ? " · Период расширен"
                : ""),
          );
      } else fail(result.error!);
    } catch {
      fail("Не удалось получить отчёт. Обновите страницу для проверки данных.");
    } finally {
      wait(false);
    }
  }
  const cards = [
    ["Прибыль", currency(t.profit), TrendingUp, "Маржа " + margin(t)],
    ["Выручка", currency(t.revenue), Wallet, t.qty + " шт. продано"],
    ["Себестоимость", currency(t.cost), Layers, "Метод FIFO"],
    [
      "Расходы",
      currency(t.expenses),
      ReceiptText,
      t.revenue
        ? ((t.expenses * 100) / t.revenue).toLocaleString("ru", {
            maximumFractionDigits: 1,
          }) + "% выручки"
        : "Нет выручки",
    ],
    ["Остатки", currency(stock.cost), Package, stock.qty + " шт. на складе"],
  ] as const;
  function download() {
    // A SKU may have stock at closing even when it had no sales in this period.
    const unsold =
      group === "sku"
        ? skus.filter(
            (sku) =>
              r.lots.some((l) => l.sku === sku && l.rest > 0) &&
              !ranked.some((x) => x.label === sku),
          )
        : [];
    const data =
      page === 2
        ? [
            ["Дата", "Товар", "Количество", "Цена", "Сумма"],
            ...receipts.map((l) => [
              l.at,
              productName(l.sku),
              l.qty,
              currency(l.price),
              currency(l.qty * l.price),
            ]),
          ]
        : page === 1
          ? [
              [
                "Дата",
                "Товар",
                "Площадка",
                ...headings,
                ...Object.values(fees),
              ],
              ...sales.map((x) => [
                x.at,
                productName(x.label),
                x.market,
                ...values(x),
                ...keys.map((k) => currency(x[k])),
              ]),
            ]
          : [
              [
                "Группа",
                ...headings,
                ...Object.values(fees),
                "Остаток, шт.",
                "Стоимость остатка",
              ],
              ...[
                ...ranked,
                ...unsold.map((label) => ({
                  ...t,
                  label,
                  qty: 0,
                  revenue: 0,
                  cost: 0,
                  profit: 0,
                  expenses: 0,
                  commission: 0,
                  shipping: 0,
                  ads: 0,
                })),
                t,
              ].map((x) => {
                const s =
                  x === t
                    ? stock
                    : sum(r.lots.filter((l) => l.sku === x.label));
                return [
                  productName(x.label),
                  ...values(x),
                  ...keys.map((k) => currency(x[k])),
                  ...(group === "sku" || x === t
                    ? [s.qty, currency(s.cost)]
                    : ["", ""]),
                ];
              }),
            ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + data.map((x) => x.join(";")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    a.download = nav[page] + "_" + r.start + "_" + r.end + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <header>
        <div className="wrap">
          <button className="logo" onClick={() => go(0)}>
            <svg width="33" height="31" viewBox="0 0 33 31" fill="currentColor">
              <path d="M7 2H33L28 9H2ZM7 12H28L23 19H2ZM7 22H33L28 29H2Z" />
            </svg>
            EXPIM
          </button>
          <nav>
            {[LayoutDashboard, ShoppingCart, PackageOpen].map((Icon, i) => (
              <button
                key={i}
                className={page === i ? "active" : ""}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {nav[i]}
              </button>
            ))}
          </nav>
          <label className="scenario selector">
            <select
              aria-label="Набор данных"
              value={expanded ? "full" : "base"}
              onChange={(e) =>
                window.location.assign(
                  e.target.value === "full" ? "/?demo=full" : "/",
                )
              }
            >
              <option value="base">ТЗ · 2 товара</option>
              <option value="full">Витрина · 10 товаров</option>
            </select>
            <ChevronDown />
          </label>
          <button
            title="Экспорт CSV"
            aria-label="Экспорт CSV"
            className="export"
            onClick={download}
          >
            <Download />
            Экспорт CSV
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="toolbar">
          <h1>{page ? nav[page] : "Финансовый обзор"}</h1>
          <button className="btn date" onClick={() => open("period")}>
            <CalendarDays />
            <span className="full-dates">
              {day(r.start)} — {day(r.end)}
            </span>
            <span className="compact-dates">
              {compactPeriod(r.start, r.end)}
            </span>
            <ChevronDown size={15} />
          </button>
          <button
            className="btn primary"
            onClick={() => {
              choose(page === 2 ? "receipt" : "sale");
              open("add");
            }}
          >
            <Plus />
            Добавить операцию
          </button>
        </div>
        {!page && (
          <>
            {previous && (
              <div className="comparison">
                Сравнение с периодом{" "}
                {compactPeriod(r.previousStart, r.previousEnd)}
              </div>
            )}
            <div className="cards">
              {cards.map(([label, value, Icon, hint], i) => (
                <button
                  key={label}
                  onClick={() => (i === 4 ? open("stock") : show(label))}
                >
                  <span>
                    <em>
                      <Icon />
                    </em>
                    {label}
                    <ArrowUpRight />
                  </span>
                  <strong className={value.length >= 10 ? "long-amount" : ""}>
                    {value}
                  </strong>
                  <small>{hint}</small>
                  {previous && (
                    <span className="delta">
                      Было {currency(previousValues[i])}
                      <b>
                        {change(compared[i], previousValues[i])
                          ?.toLocaleString("ru", {
                            signDisplay: "exceptZero",
                            maximumFractionDigits: 1,
                          })
                          ?.concat("%") ?? "—"}
                      </b>
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="charts">
              <Chart
                rows={r.rows}
                show={(x) =>
                  show(x.dimension === "day" ? day(x.label) : x.label, x)
                }
              />
              <Donut row={t} show={(k) => show(k ? fees[k] : "Расходы")} />
            </div>
          </>
        )}
        <section className="table">
          <div className="line">
            <h2>
              {page === 2
                ? "Партии за период"
                : page
                  ? "Продажи за период"
                  : "Детализация"}
            </h2>
            {!page && (
              <div className="rank-tools">
                <label className="selector">
                  <select
                    aria-label="Рейтинг по убыванию"
                    value={rank}
                    onChange={(e) => sortBy(e.target.value as Rank)}
                  >
                    {Object.entries(ranking).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                <div className="switch">
                  <button
                    aria-pressed={group === "sku"}
                    className={group === "sku" ? "on" : ""}
                    onClick={() => groupBy("sku")}
                  >
                    По товарам
                  </button>
                  <button
                    aria-pressed={group === "market"}
                    className={group === "market" ? "on" : ""}
                    onClick={() => groupBy("market")}
                  >
                    По площадкам
                  </button>
                </div>
              </div>
            )}
            {page === 2 && (
              <button className="link" onClick={() => open("stock")}>
                <Boxes />
                Остатки
              </button>
            )}
          </div>
          {page !== 0 && (
            <div className="operation-summary">
              {page === 1 ? (
                <>
                  <span>
                    Продаж <b>{tableRows.length}</b>
                  </span>
                  <span>
                    Выручка <b>{currency(t.revenue)}</b>
                  </span>
                  <span>
                    Средняя продажа{" "}
                    <b>{average === null ? "н/д" : currency(average)}</b>
                  </span>
                  <span>
                    Прибыль{" "}
                    <b className={t.profit < 0 ? "red" : "green"}>
                      {currency(t.profit)}
                    </b>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Партий <b>{receipts.length}</b>
                  </span>
                  <span>
                    Поступило{" "}
                    <b>{receipts.reduce((a, l) => a + l.qty, 0)} шт.</b>
                  </span>
                  <span>
                    Сумма закупок <b>{currency(bought)}</b>
                  </span>
                </>
              )}
            </div>
          )}
          <div className="mobile-rows">
            {page === 2
              ? receipts.map((l) => (
                  <div className="mobile-row" key={l.id}>
                    <span className="row-meta">
                      Партия №{l.id} · {day(l.at)} {l.at.slice(11)}
                    </span>
                    <span className="row-name">
                      <Badge name={l.sku} />
                      <b>{currency(l.qty * l.price)}</b>
                    </span>
                    <span className="row-meta">
                      {l.qty} шт. × {currency(l.price)}
                    </span>
                  </div>
                ))
              : tableRows.map((x) => (
                  <button
                    className="mobile-row"
                    key={x.id ?? x.label}
                    onClick={() => (page ? detail(x) : show(x.label, x))}
                  >
                    {page === 1 && (
                      <span className="row-meta">
                        {day(x.at!)} {x.at!.slice(11)} ·{" "}
                        {x.market === "WB" ? "Wildberries" : x.market}
                      </span>
                    )}
                    <span className="row-name">
                      <Badge name={x.label} />
                      <ChevronRight />
                    </span>
                    <span className="metrics">
                      {values(x).map((v, i) => (
                        <span key={i}>
                          <small>{headings[i]}</small>
                          <b
                            className={
                              i === 4 ? (x.profit < 0 ? "red" : "green") : ""
                            }
                          >
                            {v}
                          </b>
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
          </div>
          <div
            className="scroll"
            key={[page, group, rank, r.start, r.end].join("-")}
          >
            <table
              className={
                page === 1
                  ? "operations sales"
                  : page === 2
                    ? "operations receipts"
                    : undefined
              }
            >
              <thead>
                <tr>
                  {(page === 2
                    ? [
                        "Дата",
                        "Партия",
                        "Товар",
                        "Количество",
                        "Цена закупки",
                        "Сумма",
                      ]
                    : page
                      ? ["Дата", "Товар", "Площадка", ...headings, ""]
                      : [
                          group === "sku" ? "Товар" : "Площадка",
                          ...headings,
                          "",
                        ]
                  ).map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page === 2
                  ? receipts.map((l) => (
                      <tr key={l.id}>
                        {[
                          day(l.at) + " " + l.at.slice(11),
                          "№" + l.id,
                          <Badge key={l.id} name={l.sku} />,
                          l.qty + " шт.",
                          currency(l.price),
                          currency(l.price * l.qty),
                        ].map((v, i) => (
                          <td key={i}>{v}</td>
                        ))}
                      </tr>
                    ))
                  : tableRows.map((x) => {
                      const click = () => (page ? detail(x) : show(x.label, x));
                      return (
                        <tr
                          className="click"
                          key={x.id || x.label}
                          onClick={click}
                        >
                          {page !== 0 && (
                            <>
                              <td>
                                {day(x.at!)}{" "}
                                <span className="time">{x.at!.slice(11)}</span>
                              </td>
                              <td>
                                <Badge name={x.label} />
                              </td>
                            </>
                          )}
                          <td>
                            <button
                              aria-label={
                                page
                                  ? "Продажа №" +
                                    x.id +
                                    " · " +
                                    productName(x.label) +
                                    " · " +
                                    x.market
                                  : productName(x.label)
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                click();
                              }}
                            >
                              <Badge name={page ? x.market! : x.label} />
                            </button>
                          </td>
                          {values(x).map((v, i) => (
                            <td
                              key={i}
                              className={
                                i === 4 ? (x.profit < 0 ? "red" : "green") : ""
                              }
                            >
                              {v}
                            </td>
                          ))}
                          <td>
                            <ChevronRight />
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
          {!(page === 2 ? receipts.length : rows("sale").length) && (
            <p>
              За этот период операций нет.{" "}
              <button className="link" onClick={() => open("period")}>
                Выбрать другой период
              </button>
            </p>
          )}
        </section>
      </main>
      <dialog
        aria-labelledby="modal-heading"
        ref={dialog}
        onCancel={() => open(null)}
        onClick={(e) => {
          if (e.target === dialog.current) open(null);
        }}
      >
        <article>
          <div className="line">
            <h2 id="modal-heading">
              {panel === "detail" && !page && (
                <button aria-label="Назад" onClick={() => open("list")}>
                  <ArrowLeft />
                </button>
              )}
              {panel === "period"
                ? "Период отчёта"
                : panel === "stock"
                  ? "Остатки на " + day(r.end)
                  : panel === "add"
                    ? "Добавить операцию"
                    : panel === "detail"
                      ? "Продажа №" + sale?.id
                      : historySku
                        ? "История продаж"
                        : title}
            </h2>
            <button aria-label="Закрыть" onClick={() => open(null)}>
              <X />
            </button>
          </div>
          {panel === "period" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                refresh(String(f.get("start")), String(f.get("end")));
              }}
            >
              <div className="quick-period full">
                <small>
                  До последней операции включительно · {day(r.last)}
                </small>
                {[1, 3, 7].map((n) => (
                  <button
                    type="button"
                    className="btn"
                    key={n}
                    disabled={busy}
                    onClick={() => refresh(shiftDay(r.last, 1 - n), r.last)}
                  >
                    {n === 1 ? "1 день" : n === 3 ? "3 дня" : "7 дней"}
                  </button>
                ))}
              </div>
              <label className="date-field">
                С
                <input
                  required
                  name="start"
                  type="date"
                  defaultValue={r.start}
                />
              </label>
              <label className="date-field">
                По
                <input required name="end" type="date" defaultValue={r.end} />
              </label>
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={() => refresh()}
              >
                Весь период
              </button>
              <button className="btn primary" disabled={busy}>
                Применить
              </button>
            </form>
          )}
          {panel === "add" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                refresh(r.start, r.end, new FormData(e.currentTarget));
              }}
            >
              <div className="switch full">
                {["sale", "receipt"].map((k, i) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={kind === k}
                    className={kind === k ? "on" : ""}
                    onClick={() => {
                      choose(k);
                      fail("");
                    }}
                  >
                    {i ? "Поступление" : "Продажа"}
                  </button>
                ))}
              </div>
              <input type="hidden" name="kind" value={kind} />
              <label className={kind === "sale" ? "full sale-date" : "full"}>
                Дата и время
                <input
                  name="at"
                  required
                  type="datetime-local"
                  defaultValue={r.end + "T14:00"}
                />
              </label>
              {kind === "sale" && (
                <label className="full sale-market">
                  Площадка
                  <select name="market">
                    <option>Ozon</option>
                    <option value="WB">Wildberries</option>
                  </select>
                </label>
              )}
              {expanded ? (
                <div className="product-select full">
                  <Photo sku={selectedSku} />
                  <label>
                    Товар
                    <select
                      value={selectedSku}
                      onChange={(e) => pick(e.target.value)}
                    >
                      {skus.map((sku) => (
                        <option key={sku} value={sku}>
                          {productName(sku)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input
                    type="hidden"
                    name="product"
                    value={catalog[selectedSku].id}
                  />
                </div>
              ) : (
                <div
                  className="picker full"
                  role="radiogroup"
                  aria-label="Товар"
                >
                  {Object.entries(catalog)
                    .slice(0, 2)
                    .map(([sku, item]) => (
                      <label key={sku}>
                        <input
                          type="radio"
                          name="product"
                          value={item.id}
                          defaultChecked={item.id === 1}
                        />
                        <Badge name={sku} />
                      </label>
                    ))}
                </div>
              )}
              <label>
                Количество, шт.
                <input
                  name="qty"
                  type="number"
                  inputMode="numeric"
                  required
                  min="1"
                  max="1000000"
                  defaultValue="1"
                />
              </label>
              <label>
                <span>
                  Цена
                  <span className="price-type">
                    {" "}
                    {kind === "sale" ? "продажи" : "закупки"}
                  </span>
                  , ₽/шт.
                </span>
                <input
                  key={kind}
                  name="price"
                  inputMode="decimal"
                  placeholder="0,00"
                  required
                />
              </label>
              {kind === "sale" &&
                keys.map((k) => (
                  <label className="fee-field" key={k}>
                    {fees[k]}, ₽
                    <input name={k} inputMode="decimal" placeholder="0" />
                  </label>
                ))}
              <button className="btn primary full" disabled={busy}>
                Добавить {kind === "sale" ? "продажу" : "поступление"}
              </button>
            </form>
          )}
          {panel === "stock" && (
            <>
              <small>
                Движение за {compactPeriod(r.start, r.end)} · в закупочных ценах
              </small>
              {skus.map((sku) => {
                const m = movement(r, sku);
                const lots = r.lots.filter((x) => x.sku === sku && x.rest),
                  s = sum(lots);
                return (
                  <div key={sku}>
                    <h3>
                      <Badge name={sku} />{" "}
                      <span>
                        {s.qty} шт. · {currency(s.cost)}
                      </span>
                    </h3>
                    <div className="movement">
                      {[
                        ["Было", m.opening, m.openingValue],
                        ["Поступило", m.purchased, m.spent],
                        ["Продано", m.sold, m.cost],
                        ["Осталось", m.remaining, m.value],
                      ].map(([label, qty, value]) => (
                        <div key={label}>
                          <span>{label}</span>
                          <span>{qty} шт.</span>
                          <span>{currency(Number(value))}</span>
                        </div>
                      ))}
                    </div>
                    {lots.map((l) => (
                      <div className="pair muted" key={l.id}>
                        Партия №{l.id} от {day(l.at)}
                        <b>
                          {l.rest} × {currency(l.price)}
                        </b>
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          )}
          {panel === "list" && (
            <>
              {historySku ? (
                <>
                  <h3 className="history-product">
                    <Photo sku={historySku} />
                    <span>
                      {productName(historySku)}
                      <small>
                        {compactPeriod(r.start, r.end)} · {filter?.qty} шт.
                      </small>
                    </span>
                  </h3>
                  {list.map((x) => (
                    <button
                      className="history-sale"
                      key={x.id}
                      onClick={() => detail(x)}
                    >
                      <span>
                        {day(x.at!)} · {x.at!.slice(11)}
                        <small>
                          {x.market === "WB" ? "Wildberries" : x.market} ·{" "}
                          {x.qty} шт.
                        </small>
                      </span>
                      <span>
                        {currency(x.revenue)}
                        <small className={x.profit < 0 ? "red" : "green"}>
                          Прибыль {currency(x.profit)}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                </>
              ) : (
                list.map((x) => (
                  <button
                    className="entry"
                    key={x.id}
                    onClick={() => detail(x)}
                  >
                    <Photo sku={x.label} />
                    <span>
                      {productName(x.label)}
                      <small>
                        {x.market} · {day(x.at!)} · {x.qty} шт.
                      </small>
                    </span>
                    <span>
                      {currency(
                        x[
                          keys.find((k) => fees[k] === title) ??
                            (title === "Выручка"
                              ? "revenue"
                              : title === "Себестоимость"
                                ? "cost"
                                : title === "Расходы"
                                  ? "expenses"
                                  : "profit")
                        ],
                      )}
                      <small>
                        {[
                          ...Object.values(fees),
                          "Выручка",
                          "Себестоимость",
                          "Расходы",
                        ].includes(title)
                          ? title
                          : "Прибыль"}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))
              )}
              {!list.length && <p>Нет продаж за период</p>}
            </>
          )}
          {panel === "detail" && sale && (
            <>
              <h3>
                <Photo sku={sale.label} />
                <span>
                  {productName(sale.label)}
                  <small>
                    {sale.market} · {day(sale.at!)} {sale.at!.slice(11)}
                  </small>
                </span>
              </h3>
              <div className="pair">
                Выручка · {sale.qty} × {currency(sale.price!)}
                <b>{currency(sale.revenue)}</b>
              </div>
              <div className="pair">
                Себестоимость FIFO<b>{currency(sale.cost)}</b>
              </div>
              {r.parts
                .filter((p) => p.sale_id === sale.id)
                .map((p) => (
                  <div className="pair muted" key={p.receipt_id}>
                    Партия №{p.receipt_id} от {day(p.at)}
                    <span>
                      {p.qty} × {currency(p.price)}
                    </span>
                  </div>
                ))}
              <div className="pair">
                Расходы<b>{currency(sale.expenses)}</b>
              </div>
              {keys.map((k) => (
                <div className="pair muted" key={k}>
                  {fees[k]}
                  <span>{currency(sale[k])}</span>
                </div>
              ))}
              <div className="pair">
                Прибыль<b>{currency(sale.profit)}</b>
              </div>
              <div className="pair">
                Маржа<b>{margin(sale)}</b>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="red">
              {error}
            </p>
          )}
        </article>
      </dialog>
      {toast && (
        <div role="status">
          <Check />
          {toast}
        </div>
      )}
    </>
  );
}
