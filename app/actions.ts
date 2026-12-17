"use server";
import { cookies } from "next/headers";
import { open, report, add } from "../lib/db";
import { Invalid } from "../lib/fifo";

const fields = [
  "kind",
  "at",
  "product",
  "qty",
  "price",
  "market",
  "commission",
  "shipping",
  "ads",
];
function readHistory(value?: string): string[][] {
  if (!value || value.length > 3400) return [];
  try {
    const rows = JSON.parse(Buffer.from(value, "base64url").toString());
    if (
      Array.isArray(rows) &&
      rows.length <= 40 &&
      rows.every(
        (row) =>
          Array.isArray(row) &&
          row.length === fields.length &&
          row.every((x) => typeof x === "string" && x.length <= 32),
      )
    )
      return rows;
  } catch {}
  return [];
}

export async function load(
  expanded: boolean,
  start?: string,
  end?: string,
  form?: FormData,
) {
  const hosted = process.env.VERCEL === "1" || process.env.EXPIM_HOSTED === "1";
  const jar = hosted ? await cookies() : null;
  const key = expanded ? "expim-full-v1" : "expim-base-v1";
  const db = hosted
    ? open(":memory:", expanded)
    : expanded
      ? open(process.env.EXPIM_DEMO_DB || "expim-demo.sqlite", true)
      : open();
  try {
    // Serverless instances share no local disk. Revalidate each browser's demo entries.
    const history = readHistory(jar?.get(key)?.value);
    for (const row of history) {
      const entry = new FormData();
      fields.forEach((field, i) => entry.set(field, row[i]));
      try {
        add(db, entry);
      } catch (e) {
        if (!(e instanceof Invalid)) throw e;
        history.length = history.indexOf(row);
        break;
      }
    }
    if (form) {
      const day = String(form.get("at")).slice(0, 10);
      if (start && day < start) start = day;
      if (end && day > end) end = day;
      add(db, form);
    }
    const data = structuredClone(report(db, start, end));
    if (jar && form) {
      const row = fields.map((k) => String(form.get(k) ?? ""));
      if (row.some((x) => x.length > 32))
        throw new Invalid("Слишком длинное значение поля");
      history.push(row);
      const value = Buffer.from(JSON.stringify(history)).toString("base64url");
      if (history.length > 40 || value.length > 3400)
        throw new Invalid(
          "Память демо заполнена. Для продолжения откройте сайт в новом приватном окне.",
        );
      jar.set(key, value, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.VERCEL === "1",
        path: "/",
        maxAge: 86400,
      });
    }
    return { data };
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    throw e;
  } finally {
    db.close();
  }
}
