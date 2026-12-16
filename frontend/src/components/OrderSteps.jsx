// The tracking bar: Placed -> Confirmed -> Processing -> Shipped -> Delivered
import { STATUS_LABELS, STEPS } from "../orderStatus";

function OrderSteps({ status }) {
  if (status === "cancelled") {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">This order was cancelled.</p>;
  }
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex" aria-label={`Order progress: ${STATUS_LABELS[status]}`}>
      {STEPS.map((step, i) => (
        <li key={step} className="flex-1 text-center">
          <div className="flex items-center">
            <span className={`h-1 flex-1 ${i === 0 ? "invisible" : i <= current ? "bg-(--accent-600)" : "bg-stone-200"}`} />
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                i <= current ? "bg-(--accent-600) text-white" : "bg-stone-200 text-stone-500"
              }`}
            >
              {i < current || status === "delivered" ? "✓" : i + 1}
            </span>
            <span className={`h-1 flex-1 ${i === STEPS.length - 1 ? "invisible" : i < current ? "bg-(--accent-600)" : "bg-stone-200"}`} />
          </div>
          <p className={`mt-1 text-[11px] leading-tight ${i === current ? "font-bold" : "text-stone-500"}`}>
            {step === "pending" ? "Placed" : STATUS_LABELS[step]}
          </p>
        </li>
      ))}
    </ol>
  );
}

export default OrderSteps;
