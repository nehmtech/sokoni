// CHARTS drawn with plain HTML and CSS, so there is no chart library to learn.
//   <ColumnChart>  change over time (sales per day)
//   <BarList>      compare categories (orders by status, best sellers)
// Both take data as [{ label, value }]. Each chart has ONE series and ONE colour
// (the portal's accent), shows exact values on hover, and offers a table view.
import { useState } from "react";

// a round number at or above the biggest value, for the top grid line
function niceMax(value) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= value);
}

const short = (n) => new Intl.NumberFormat("en", { notation: "compact" }).format(n);

function ChartCard({ title, subtitle, data, format, children }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
        </div>
        <button className="text-xs font-semibold text-(--accent-700) underline" onClick={() => setAsTable(!asTable)}>
          {asTable ? "Chart" : "Table"}
        </button>
      </div>
      {asTable ? (
        <div className="max-h-52 overflow-y-auto">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-stone-100">
              {data.map((d) => (
                <tr key={d.label}>
                  <td className="py-1">{d.label}</td>
                  <td className="py-1 text-right font-semibold">{format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : data.every((d) => !d.value) ? (
        <p className="flex h-44 items-center justify-center text-sm text-stone-400">No data yet.</p>
      ) : (
        children
      )}
    </section>
  );
}

export function ColumnChart({ title, subtitle, data, format = (v) => v }) {
  const [hover, setHover] = useState(null);
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const dayLabel = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <ChartCard title={title} subtitle={subtitle} data={data} format={format}>
      {/* the value under the mouse (or keyboard focus) */}
      <p className="mb-1 h-5 text-xs font-semibold text-stone-700">
        {hover ? `${dayLabel(hover.label)}: ${format(hover.value)}` : ""}
      </p>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-[10px] text-stone-400">
          <span>{short(max)}</span>
          <span>{short(max / 2)}</span>
          <span>0</span>
        </div>
        <div className="relative h-40 flex-1">
          {[0, 50, 100].map((top) => (
            <div key={top} className="absolute inset-x-0 border-t border-stone-100" style={{ top: `${top}%` }} />
          ))}
          <div className="relative flex h-full items-end gap-0.5">
            {data.map((d) => (
              <button
                key={d.label}
                type="button"
                className="group flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(d)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(d)}
                onBlur={() => setHover(null)}
                aria-label={`${dayLabel(d.label)}: ${format(d.value)}`}
              >
                <span
                  className="w-full max-w-6 rounded-t bg-(--accent-600) group-hover:bg-(--accent-700)"
                  style={{ height: `${(d.value / max) * 100}%` }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-8 text-[10px] text-stone-400">
        <span>{dayLabel(data[0].label)}</span>
        <span>{dayLabel(data[data.length - 1].label)}</span>
      </div>
    </ChartCard>
  );
}

export function BarList({ title, subtitle, data, format = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ChartCard title={title} subtitle={subtitle} data={data} format={format}>
      <ul className="space-y-2.5">
        {data.map((d) => (
          <li key={d.label} title={`${d.label}: ${format(d.value)}`}>
            <div className="flex justify-between gap-3 text-xs">
              <span className="truncate text-stone-600">{d.label}</span>
              <span className="font-semibold">{format(d.value)}</span>
            </div>
            <div className="mt-1 h-2 rounded bg-stone-100">
              <div className="h-2 rounded bg-(--accent-600)" style={{ width: `${(d.value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}
