"use client";

import type { DashboardDay } from "@clothing-store/shared";
import { useRef, useState, type KeyboardEvent } from "react";
import { rs } from "@/components/admin/ui";
import { cn } from "@/lib/cn";

// Dates like "2026-12-03" are already Nepal dates: read and print them as UTC so they don't shift.
const asDate = (date: string) => new Date(`${date}T00:00:00Z`);
const fullDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 2 });

/** "Thu 3 Dec" */
export const formatDay = (date: string) => fullDay.format(asDate(date));
export const orderCount = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "order" : "orders"}`;

/** Five gridlines from 0 to a round top (1, 2, 2.5 or 5 × a power of ten, times 4). */
function axisTicks(max: number): number[] {
  if (max <= 0) return [0, 250, 500, 750, 1000];
  const power = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s * 4 >= max)!;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

/**
 * Sales per day as columns: one bar per day, today on the right. Hover, tap or focus a bar
 * for the day's sales and orders; arrow keys move between days. The card around it offers
 * the same numbers as a table.
 */
export function SalesChart({ days, today, label }: { days: DashboardDay[]; today: string; label: string }) {
  const count = days.length;
  const [shown, setShown] = useState<number | null>(null);
  const [tabStop, setTabStop] = useState(count - 1);
  const bars = useRef<(HTMLButtonElement | null)[]>([]);

  const ticks = axisTicks(Math.max(...days.map((day) => day.sales)));
  const top = ticks.at(-1)!;
  const tickLabel = (n: number) => (top >= 10_000 ? compact.format(n) : n.toLocaleString("en-IN"));
  const height = (sales: number) => (sales / top) * 100;
  // 7 days: every day by name. 30 days: a date every week, counting back from today.
  const labelFor = (index: number) => {
    if (index === count - 1) return "Today";
    if (count <= 10) return weekday.format(asDate(days[index]!.date));
    return (count - 1 - index) % 7 === 0 ? dayMonth.format(asDate(days[index]!.date)) : null;
  };

  function move(event: KeyboardEvent, index: number) {
    const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(count - 1, keys[event.key]!));
    setTabStop(next);
    bars.current[next]?.focus();
  }

  const day = shown === null ? null : days[shown];
  const leftHalf = shown !== null && shown < count / 2;

  return (
    <div className="flex gap-2">
      <div aria-hidden="true" className="relative h-56 w-10 xl:h-72 shrink-0 text-right text-2xs text-muted-foreground tabular">
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${height(tick)}%` }}>
            {tickLabel(tick)}
          </span>
        ))}
      </div>

      <div className="relative min-w-0 flex-1">
        <div className="relative h-56 xl:h-72">
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden="true"
              className={cn("absolute inset-x-0 h-px", tick === 0 ? "bg-border-strong" : "bg-border")}
              style={{ bottom: `${height(tick)}%` }}
            />
          ))}

          <ol aria-label={label} className="absolute inset-0 flex">
            {days.map((entry, index) => (
              <li key={entry.date} className="relative flex-1">
                <button
                  ref={(el) => {
                    bars.current[index] = el;
                  }}
                  type="button"
                  tabIndex={index === Math.min(tabStop, count - 1) ? 0 : -1}
                  aria-label={`${formatDay(entry.date)}${entry.date === today ? " (today)" : ""}: ${rs(entry.sales)} from ${orderCount(entry.orders)}`}
                  onPointerEnter={() => setShown(index)}
                  // A finger lifting counts as leaving; keep the tapped day showing until another is tapped.
                  onPointerLeave={(event) => event.pointerType === "mouse" && setShown(null)}
                  onFocus={() => {
                    setShown(index);
                    setTabStop(index);
                  }}
                  onBlur={() => setShown(null)}
                  onKeyDown={(event) => move(event, index)}
                  className="absolute inset-0 flex items-end justify-center px-px focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
                >
                  {/* The hovered day's column, so a thin bar is easy to hit. */}
                  <span className={cn("absolute inset-0 transition-colors", shown === index && "bg-foreground/5")} />
                  <span
                    className="relative w-full max-w-6 rounded-t-[4px] bg-accent"
                    style={{ height: entry.sales > 0 ? `max(2px, ${height(entry.sales)}%)` : 0 }}
                  />
                </button>
              </li>
            ))}
          </ol>

          {days.every((entry) => entry.sales === 0) && (
            <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-sm text-muted-foreground">No sales in these days yet.</p>
          )}

          {day && shown !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-10 rounded-sm border border-border bg-background px-3 py-2 whitespace-nowrap shadow-md"
              style={{
                bottom: `${Math.min(80, Math.max(12, height(day.sales)))}%`,
                transform: "translateY(50%)",
                ...(leftHalf
                  ? { left: `calc(${((shown + 0.5) / count) * 100}% + 16px)` }
                  : { right: `calc(${100 - ((shown + 0.5) / count) * 100}% + 16px)` }),
              }}
            >
              <p className="text-sm font-semibold">{rs(day.sales)}</p>
              <p className="text-xs text-muted-foreground">
                {orderCount(day.orders)} · {day.date === today ? "Today" : formatDay(day.date)}
              </p>
            </div>
          )}
        </div>

        <div aria-hidden="true" className="relative mt-2 h-4 text-2xs text-muted-foreground">
          {days.map((entry, index) => {
            const text = labelFor(index);
            if (!text) return null;
            const last = index === count - 1;
            return (
              <span
                key={entry.date}
                className={cn("absolute top-0 whitespace-nowrap", last ? "-translate-x-full" : "-translate-x-1/2", entry.date === today && "font-semibold text-foreground")}
                style={{ left: last ? "100%" : `${((index + 0.5) / count) * 100}%` }}
              >
                {text}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The chart's numbers as a table, newest day first. */
export function SalesTable({ days, today }: { days: DashboardDay[]; today: string }) {
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Sales per day</caption>
        <thead className="sticky top-0 bg-background text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="py-2 font-semibold">Day</th>
            <th className="py-2 text-right font-semibold">Orders</th>
            <th className="py-2 text-right font-semibold">Sales</th>
          </tr>
        </thead>
        <tbody>
          {[...days].reverse().map((day) => (
            <tr key={day.date} className="border-b border-border last:border-0">
              <td className="py-2">{day.date === today ? `Today (${formatDay(day.date)})` : formatDay(day.date)}</td>
              <td className="tabular py-2 text-right">{day.orders}</td>
              <td className="tabular py-2 text-right font-semibold">{rs(day.sales)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
