// One order, with its progress, items and the buttons the customer may use.
//   "Pay now"       appears after the seller confirms; works as often as needed
//   "Cancel order"  only before the order is paid or being packed
// The server decides which buttons are allowed (order.can_pay / order.can_cancel).
import { useState } from "react";
import { Link } from "react-router-dom";
import { cancelOrder } from "../api";
import { useToast } from "../context/ToastContext";
import { formatDate, formatPrice } from "../utils";
import Badge, { OrderBadge } from "./Badge";
import OrderSteps from "./OrderSteps";
import PayPalButton from "./PayPalButton";

function OrderCard({ order, onChanged }) {
  const toast = useToast();
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleCancel() {
    if (!window.confirm(`Cancel order #${order.id}?`)) return;
    setBusy(true);
    try {
      await cancelOrder(order.id);
      toast(`Order #${order.id} cancelled`);
      onChanged();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  }

  const payLabel =
    order.payment_status === "failed"
      ? "Try payment again"
      : order.payment_method === "cash"
        ? "Pay online instead"
        : "Pay now";

  return (
    <article className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h3 className="font-bold">Order #{order.id}</h3>
          <p className="text-xs text-stone-500">{formatDate(order.created_at)} · {order.address}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          {order.payment_method === "cash" ? "Cash" : "PayPal"}
          <Badge value={order.payment_status ?? "pending"}>
            {order.payment_status === "pending" || !order.payment_status ? "not paid" : order.payment_status}
          </Badge>
          <OrderBadge status={order.status} />
        </div>
      </header>

      <div className="px-4 pt-4">
        <OrderSteps status={order.status} />
        {order.status === "pending" && (
          <p className="mt-2 text-center text-xs text-stone-500">
            Waiting for the seller to confirm. You will get an email when you can pay.
          </p>
        )}
      </div>

      <ul className="divide-y divide-stone-100 px-4">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-semibold">{item.product_title ?? "Removed product"}</p>
              <p className="text-xs text-stone-500">
                {item.quantity} × {formatPrice(item.price)} · {item.vendor_name}
              </p>
            </div>
            <div className="text-right">
              <p className={`font-semibold ${item.status === "cancelled" ? "text-stone-400 line-through" : ""}`}>
                {formatPrice(Number(item.price) * item.quantity)}
              </p>
              <OrderBadge status={item.status} />
            </div>
          </li>
        ))}
      </ul>

      <footer className="space-y-3 border-t border-stone-200 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold">Total: {formatPrice(order.total_amount)}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/customer/orders/${order.id}`} className="btn-outline btn-sm">Details & invoice</Link>
            {order.can_cancel && (
              <button className="btn-outline btn-sm" disabled={busy} onClick={handleCancel}>Cancel order</button>
            )}
            {order.can_pay && !paying && (
              <button className="btn btn-sm" onClick={() => setPaying(true)}>{payLabel}</button>
            )}
          </div>
        </div>

        {paying && order.can_pay && (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-stone-600">Pay with PayPal (charged in USD)</span>
              <button className="text-stone-500 underline" onClick={() => setPaying(false)}>Close</button>
            </div>
            <div className="mx-auto max-w-sm">
              <PayPalButton
                orderId={order.id}
                onPaid={() => {
                  setPaying(false);
                  toast("Payment received. Thank you!");
                  onChanged();
                }}
              />
            </div>
          </div>
        )}
      </footer>
    </article>
  );
}

export default OrderCard;
