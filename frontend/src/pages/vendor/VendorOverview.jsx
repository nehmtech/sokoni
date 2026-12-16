// VENDOR OVERVIEW: sales numbers and charts.
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { getVendorStats } from "../../api";
import { OrderBadge } from "../../components/Badge";
import { BarList, ColumnChart } from "../../components/Charts";
import PageTitle from "../../components/PageTitle";
import StatCard from "../../components/StatCard";
import { ErrorBox, Loading } from "../../components/Status";
import { formatDate, formatPrice } from "../../utils";

function VendorOverview() {
  const { shop } = useOutletContext();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getVendorStats().then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!stats) return <Loading />;

  return (
    <>
      <PageTitle title={shop.shop_name} subtitle="How your shop is doing.">
        <Link to="/vendor/products" className="btn">Add a product</Link>
      </PageTitle>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Revenue (paid orders)" value={formatPrice(stats.revenue)} icon="card" />
        <StatCard label="Items sold" value={stats.items_sold} icon="bag" />
        <StatCard label="Waiting for your confirmation" value={stats.to_confirm} icon="shield" />
        <StatCard label="To process or ship" value={stats.to_ship} icon="list" />
        <StatCard label="Products" value={stats.products} icon="box" />
        <StatCard label="Low stock (5 or less)" value={stats.low_stock} icon="tag" />
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <ColumnChart title="Sales" subtitle="Paid sales, last 14 days (KSH)" data={stats.sales_by_day} format={formatPrice} />
        <BarList title="Items by status" data={stats.by_status} />
        <BarList title="Best sellers" subtitle="Units ordered" data={stats.top_products} />
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 className="font-bold">Latest sales</h2>
          <Link to="/vendor/orders" className="text-sm font-semibold text-(--accent-700)">All orders</Link>
        </div>
        {stats.recent_sales.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">No sales yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50">
                <tr><th className="th">Order</th><th className="th">Product</th><th className="th">Customer</th><th className="th">Total</th><th className="th">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {stats.recent_sales.map((sale) => (
                  <tr key={sale.id}>
                    <td className="td">#{sale.order_id}<p className="text-xs text-stone-400">{formatDate(sale.created_at)}</p></td>
                    <td className="td">{sale.quantity} × {sale.product_title ?? "Removed product"}</td>
                    <td className="td">{sale.customer_name}</td>
                    <td className="td">{formatPrice(sale.line_total)}</td>
                    <td className="td"><OrderBadge status={sale.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default VendorOverview;
