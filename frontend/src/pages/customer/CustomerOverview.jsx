// CUSTOMER OVERVIEW: numbers and charts worked out from the list of orders.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getOrders } from "../../api";
import { BarList } from "../../components/Charts";
import OrderCard from "../../components/OrderCard";
import PageTitle from "../../components/PageTitle";
import StatCard from "../../components/StatCard";
import { ErrorBox, Loading } from "../../components/Status";
import { useAuth } from "../../context/AuthContext";
import { STATUS_LABELS } from "../../orderStatus";
import { asList, formatPrice } from "../../utils";

function CustomerOverview() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    getOrders()
      .then((data) => setOrders(asList(data)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [tick]);

  if (loading) return <Loading />;

  // all the numbers are worked out here from the list of orders
  const unpaid = orders.filter((o) => o.can_pay);
  const onTheWay = orders.filter((o) => o.status === "shipped");
  const spent = orders
    .filter((o) => o.payment_status === "paid" && o.status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  // chart data: what was spent in each of the last 6 months, and orders per status
  const months = [...Array(6)].map((_, i) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - i));
    const value = orders
      .filter((o) => o.payment_status === "paid")
      .filter((o) => {
        const d = new Date(o.created_at);
        return d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear();
      })
      .reduce((sum, o) => sum + Number(o.total_amount), 0);
    return { label: date.toLocaleDateString("en-GB", { month: "short", year: "numeric" }), value };
  });
  const byStatus = Object.entries(STATUS_LABELS).map(([status, label]) => ({
    label,
    value: orders.filter((o) => o.status === status).length,
  }));

  return (
    <>
      <PageTitle title={`Hello, ${user.first_name || user.username}`} subtitle="Here is what is happening with your orders.">
        <Link to="/" className="btn">Continue shopping</Link>
      </PageTitle>

      <ErrorBox message={error} />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Orders" value={orders.length} icon="list" />
        <StatCard label="Ready to pay" value={unpaid.length} icon="card" />
        <StatCard label="On the way" value={onTheWay.length} icon="box" />
        <StatCard label="Total paid" value={formatPrice(spent)} icon="bag" />
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <BarList title="My spending" subtitle="Paid orders, last 6 months" data={months} format={formatPrice} />
        <BarList title="My orders by status" data={byStatus} />
      </div>

      {unpaid.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold">Needs your attention</h2>
          <div className="space-y-4">
            {unpaid.slice(0, 3).map((order) => (
              <OrderCard key={order.id} order={order} onChanged={() => setTick((n) => n + 1)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent orders</h2>
          <Link to="/customer/orders" className="text-sm font-semibold text-(--accent-700)">See all</Link>
        </div>
        {orders.length === 0 ? (
          <div className="card p-8 text-center text-stone-500">No orders yet. Your first one will show up here.</div>
        ) : (
          <div className="space-y-4">
            {orders.slice(0, 3).filter((o) => !unpaid.includes(o)).map((order) => (
              <OrderCard key={order.id} order={order} onChanged={() => setTick((n) => n + 1)} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default CustomerOverview;
