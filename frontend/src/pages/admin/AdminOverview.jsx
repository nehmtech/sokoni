// ADMIN OVERVIEW: marketplace numbers, charts and latest orders.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAdminStats } from "../../api";
import Badge, { OrderBadge } from "../../components/Badge";
import { BarList, ColumnChart } from "../../components/Charts";
import PageTitle from "../../components/PageTitle";
import StatCard from "../../components/StatCard";
import { ErrorBox, Loading } from "../../components/Status";
import { formatDate, formatPrice } from "../../utils";

function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminStats().then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!stats) return <Loading />;

  return (
    <>
      <PageTitle title="Marketplace overview" subtitle="Everything happening on Sokoni." />

      {stats.pending_vendors > 0 && (
        <Link
          to="/admin/vendors"
          className="mb-6 block rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 hover:bg-amber-100"
        >
          {stats.pending_vendors} shop{stats.pending_vendors > 1 ? "s are" : " is"} waiting for your approval →
        </Link>
      )}

      {stats.refunds_due > 0 && (
        <Link to="/admin/payments" className="mb-6 block rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {stats.refunds_due} cancelled order(s) need a refund →
        </Link>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Users" value={stats.users} icon="users" hint={`${stats.customers} customers`} />
        <StatCard label="Active vendors" value={stats.vendors} icon="store" />
        <StatCard label="Products" value={stats.products} icon="box" />
        <StatCard label="Orders" value={stats.orders} icon="list" />
        <StatCard label="Pending payments" value={stats.pending_payments} icon="card" />
        <StatCard label="Revenue (paid)" value={formatPrice(stats.revenue)} icon="chart" />
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <ColumnChart title="Revenue" subtitle="Paid orders, last 14 days (KSH)" data={stats.sales_by_day} format={formatPrice} />
        <BarList title="Orders by status" data={stats.by_status} />
        <BarList title="Top vendors" subtitle="Paid sales" data={stats.top_vendors} format={formatPrice} />
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 className="font-bold">Latest orders</h2>
          <Link to="/admin/orders" className="text-sm font-semibold text-(--accent-700)">All orders</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-stone-50">
              <tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Total</th><th className="th">Payment</th><th className="th">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {stats.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td className="td">#{o.id}<p className="text-xs text-stone-400">{formatDate(o.created_at)}</p></td>
                  <td className="td">{o.customer_name}</td>
                  <td className="td">{formatPrice(o.total_amount)}</td>
                  <td className="td"><Badge value={o.payment_status ?? "pending"} /></td>
                  <td className="td"><OrderBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default AdminOverview;
