// ADMIN ORDERS: every order on the marketplace; move a whole order forward or cancel it.
import { useState } from "react";
import { getAdminOrders, updateAdminOrder } from "../../api";
import Badge, { OrderBadge } from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import SearchBox from "../../components/SearchBox";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";
import { NEXT_STEPS, STATUS_LABELS } from "../../orderStatus";
import { formatDate, formatPrice } from "../../utils";

function AdminOrders() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const { rows, count, loading, error, reload } = usePaged(getAdminOrders, { page, search, status });
  const [actionError, setActionError] = useState("");

  async function move(order, next) {
    if (next === "cancelled" && !window.confirm(`Cancel order #${order.id}? The stock is put back.`)) return;
    setActionError("");
    try {
      await updateAdminOrder(order.id, next);
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Orders" subtitle="Every order on the marketplace.">
        <select className="input !w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <SearchBox placeholder="Order # or customer..." onSearch={(text) => { setSearch(text); setPage(1); }} />
      </PageTitle>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No orders found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Items</th><th className="th">Total</th><th className="th">Payment</th><th className="th">Status</th><th className="th text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td className="td">#{o.id}<p className="text-xs text-stone-400">{formatDate(o.created_at)}</p></td>
                    <td className="td">{o.customer_name}<p className="max-w-40 truncate text-xs text-stone-500" title={o.address}>{o.address}</p></td>
                    <td className="td text-xs text-stone-600">
                      {o.items.map((i) => <p key={i.id}>{i.quantity} × {i.product_title ?? "Removed"} <span className="text-stone-400">({i.vendor_name})</span></p>)}
                    </td>
                    <td className="td">{formatPrice(o.total_amount)}</td>
                    <td className="td">
                      <p className="text-xs text-stone-500">{o.payment_method ?? "none"}</p>
                      <Badge value={o.payment_status ?? "pending"} />
                    </td>
                    <td className="td"><OrderBadge status={o.status} /></td>
                    <td className="td">
                      <div className="flex justify-end gap-2">
                        {(NEXT_STEPS[o.status] ?? []).map(([next, label]) => (
                          <button key={next} className={next === "cancelled" ? "btn-outline btn-sm" : "btn btn-sm"} onClick={() => move(o, next)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} count={count} onChange={setPage} />
      </div>
    </>
  );
}

export default AdminOrders;
