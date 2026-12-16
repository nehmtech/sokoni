// VENDOR ORDERS: confirm -> process -> ship -> deliver, one item at a time.
import { useState } from "react";
import { getVendorSales, updateSale } from "../../api";
import Badge, { OrderBadge } from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";
import { NEXT_STEPS, STATUS_LABELS } from "../../orderStatus";
import { formatDate, formatPrice } from "../../utils";

const TABS = ["", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

function VendorOrders() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const { rows, count, loading, error, reload } = usePaged(getVendorSales, { status, page });
  const [actionError, setActionError] = useState("");

  async function move(sale, newStatus) {
    if (newStatus === "cancelled" && !window.confirm("Reject / cancel this item? The stock is put back.")) return;
    setActionError("");
    try {
      await updateSale(sale.id, newStatus);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Orders" subtitle="Confirm new orders, then process and ship them." />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab || "all"}
            onClick={() => { setStatus(tab); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium capitalize ${
              status === tab
                ? "border-(--accent-600) bg-(--accent-600) text-white"
                : "border-stone-300 bg-white text-stone-600 hover:bg-stone-50"
            }`}
          >
            {STATUS_LABELS[tab] ?? "All"}
          </button>
        ))}
      </div>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No items here" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr>
                  <th className="th">Order</th><th className="th">Item</th><th className="th">Ship to</th>
                  <th className="th">Payment</th><th className="th">Status</th><th className="th text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((sale) => {
                  // the server enforces these rules; here we only grey out the buttons
                  const paid = sale.payment_status === "paid";
                  const waitingForPayment = sale.payment_method !== "cash" && !paid;
                  return (
                    <tr key={sale.id}>
                      <td className="td">#{sale.order_id}<p className="text-xs text-stone-400">{formatDate(sale.created_at)}</p></td>
                      <td className="td">
                        {sale.quantity} × {sale.product_title ?? "Removed product"}
                        <p className="text-xs text-stone-500">{formatPrice(sale.line_total)}</p>
                      </td>
                      <td className="td max-w-56">
                        <p className="font-medium">{sale.customer_name}</p>
                        <p className="truncate text-xs text-stone-500" title={sale.address}>{sale.address}</p>
                        {sale.customer_phone && <p className="text-xs text-stone-500">{sale.customer_phone}</p>}
                      </td>
                      <td className="td">
                        <p className="text-xs text-stone-500">{sale.payment_method ?? "none"}</p>
                        <Badge value={sale.payment_status ?? "pending"} />
                      </td>
                      <td className="td"><OrderBadge status={sale.status} /></td>
                      <td className="td">
                        <div className="flex justify-end gap-2">
                          {(NEXT_STEPS[sale.status] ?? []).map(([next, label]) => {
                            const blocked =
                              (["processing", "shipped"].includes(next) && waitingForPayment) ||
                              (next === "cancelled" && paid);
                            return (
                              <button
                                key={next}
                                className={next === "cancelled" ? "btn-outline btn-sm" : "btn btn-sm"}
                                disabled={blocked}
                                title={blocked ? (paid ? "Paid orders can only be cancelled by an admin" : "Waiting for the customer to pay") : ""}
                                onClick={() => move(sale, next)}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} count={count} onChange={setPage} />
      </div>
    </>
  );
}

export default VendorOrders;
