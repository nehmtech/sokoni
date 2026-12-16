// Small coloured labels for status words: pending, paid, vendor, ...
import { STATUS_LABELS } from "../orderStatus";

const COLORS = {
  // order / item status
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-sky-100 text-sky-800",
  processing: "bg-violet-100 text-violet-800",
  shipped: "bg-blue-100 text-blue-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800",
  // payment status
  paid: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
  refunded: "bg-stone-200 text-stone-700",
  // roles
  customer: "bg-stone-100 text-stone-700",
  vendor: "bg-indigo-100 text-indigo-800",
  admin: "bg-violet-100 text-violet-800",
  // yes / no
  active: "bg-emerald-100 text-emerald-800",
  blocked: "bg-red-100 text-red-800",
  approved: "bg-emerald-100 text-emerald-800",
  hidden: "bg-stone-200 text-stone-600",
};

function Badge({ value, children }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
        COLORS[value] ?? "bg-stone-100 text-stone-700"
      }`}
    >
      {children ?? value}
    </span>
  );
}

// an order's "pending" reads "Awaiting confirmation"
export function OrderBadge({ status }) {
  return <Badge value={status}>{STATUS_LABELS[status] ?? status}</Badge>;
}

export default Badge;
