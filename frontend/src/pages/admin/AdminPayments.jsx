// ADMIN PAYMENTS: mark cash payments, and refund cancelled PayPal orders.
import { useState } from "react";
import { getAdminPayments, refundPayment, updateAdminPayment } from "../../api";
import Badge from "../../components/Badge";
import PageTitle from "../../components/PageTitle";
import Pager from "../../components/Pager";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { usePaged } from "../../hooks/usePaged";
import { formatPrice } from "../../utils";

const TABS = ["", "pending", "paid", "failed", "refunded"];

function AdminPayments() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const { rows, count, loading, error, reload } = usePaged(getAdminPayments, { status, page });
  const [actionError, setActionError] = useState("");

  async function setPaymentStatus(payment, next) {
    if (!window.confirm(`Mark the payment for order #${payment.order} as ${next}?`)) return;
    setActionError("");
    try {
      await updateAdminPayment(payment.id, next);
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  async function refund(payment) {
    if (!window.confirm(`Send the money for order #${payment.order} back to the customer?`)) return;
    setActionError("");
    try {
      await refundPayment(payment.id);
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Payments" subtitle="PayPal payments are marked automatically. Use the buttons for cash or corrections." />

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
            {tab || "All"}
          </button>
        ))}
      </div>

      <ErrorBox message={error || actionError} />

      <div className="card mt-4 overflow-hidden">
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No payments here" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Method</th><th className="th">Amount</th><th className="th">Status</th><th className="th">Transaction</th><th className="th text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="td">#{p.order}</td>
                    <td className="td">{p.customer_name}</td>
                    <td className="td capitalize">{p.method.replace("_", " ")}</td>
                    <td className="td">{formatPrice(p.amount)}</td>
                    <td className="td"><Badge value={p.status} /></td>
                    <td className="td max-w-40 truncate text-xs text-stone-500" title={p.transaction_id}>{p.transaction_id || "-"}</td>
                    <td className="td">
                      <div className="flex justify-end gap-2">
                        {(p.status === "pending" || p.status === "failed") && p.order_status !== "cancelled" && <button className="btn btn-sm" onClick={() => setPaymentStatus(p, "paid")}>Mark paid</button>}
                        {p.status === "paid" && p.method === "paypal" && p.order_status === "cancelled" && (
                          <button className="btn-danger btn-sm" onClick={() => refund(p)}>Refund</button>
                        )}
                        {p.status === "pending" && <button className="btn-outline btn-sm" onClick={() => setPaymentStatus(p, "failed")}>Mark failed</button>}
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

export default AdminPayments;
