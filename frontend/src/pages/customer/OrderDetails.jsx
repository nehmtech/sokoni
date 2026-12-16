// ONE ORDER: tracking and a printable invoice.
// "Print" uses the browser; elements with the class "no-print" are left out.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getOrder } from "../../api";
import Icon from "../../components/Icon";
import OrderCard from "../../components/OrderCard";
import { ErrorBox, Loading } from "../../components/Status";
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatPrice } from "../../utils";

function OrderDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    getOrder(id).then(setOrder).catch((err) => setError(err.message));
  }, [id, tick]);

  if (error) return <ErrorBox message={error} />;
  if (!order) return <Loading />;

  const lines = order.items.filter((item) => item.status !== "cancelled");

  return (
    <>
      <div className="no-print mb-4 flex justify-between gap-3">
        <Link to="/customer/orders" className="btn-outline btn-sm">← My orders</Link>
        <button className="btn-outline btn-sm" onClick={() => window.print()}>
          <Icon name="print" className="h-4 w-4" /> Print invoice
        </button>
      </div>

      <h1 className="no-print mb-4 text-2xl font-extrabold">Order #{order.id}</h1>

      <div className="no-print mb-6">
        <OrderCard order={order} onChanged={() => setTick((n) => n + 1)} />
      </div>

      <section className="card p-6">
        <div className="flex flex-wrap justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="text-2xl font-extrabold">Sokoni</h2>
            <p className="text-sm text-stone-500">{order.payment_status === "paid" ? "Receipt" : "Pro forma invoice"}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-bold">Order #{order.id}</p>
            <p>{formatDate(order.created_at)}</p>
            <p className="capitalize">Payment: {order.payment_method} ({order.payment_status})</p>
            {order.transaction_id && <p className="text-xs text-stone-500">Ref: {order.transaction_id}</p>}
          </div>
        </div>
        <p className="py-3 text-sm">
          <span className="font-semibold">Deliver to:</span> {user.username}, {order.address} {order.phone && `· ${order.phone}`}
        </p>
        <table className="w-full">
          <thead className="border-b border-stone-200">
            <tr><th className="th">Item</th><th className="th text-right">Qty</th><th className="th text-right">Price</th><th className="th text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {lines.map((item) => (
              <tr key={item.id}>
                <td className="td">{item.product_title ?? "Removed product"}<p className="text-xs text-stone-500">{item.vendor_name}</p></td>
                <td className="td text-right">{item.quantity}</td>
                <td className="td text-right">{formatPrice(item.price)}</td>
                <td className="td text-right">{formatPrice(Number(item.price) * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-right text-lg font-extrabold">Total: {formatPrice(order.total_amount)}</p>
      </section>
    </>
  );
}

export default OrderDetails;
