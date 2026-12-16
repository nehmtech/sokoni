// MY ORDERS: tabs that filter the list in the browser.
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { getOrders } from "../../api";
import OrderCard from "../../components/OrderCard";
import PageTitle from "../../components/PageTitle";
import { Empty, ErrorBox, Loading } from "../../components/Status";
import { asList } from "../../utils";

// the tabs: each one is a question we ask of an order
const FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "waiting", label: "Awaiting seller", test: (o) => o.status === "pending" },
  { key: "unpaid", label: "Ready to pay", test: (o) => o.can_pay },
  { key: "processing", label: "Processing", test: (o) => o.status === "processing" },
  { key: "shipped", label: "On the way", test: (o) => o.status === "shipped" },
  { key: "delivered", label: "Delivered", test: (o) => o.status === "delivered" },
  { key: "cancelled", label: "Cancelled", test: (o) => o.status === "cancelled" },
];

function CustomerOrders() {
  const location = useLocation();
  const placed = location.state?.placed; // set by Checkout after a successful order
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.key === params.get("filter")) ?? FILTERS[0];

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

  const shown = orders.filter(filter.test);

  return (
    <>
      <PageTitle title="My orders" subtitle="Pay for, track or cancel your orders." />

      {placed && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Thank you! Order #{placed} was placed. The seller will confirm it, then you can pay.
        </div>
      )}
      <ErrorBox message={error} />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = orders.filter(f.test).length;
          const active = f.key === filter.key;
          return (
            <button
              key={f.key}
              onClick={() => setParams(f.key === "all" ? {} : { filter: f.key })}
              className={`rounded-full border px-3 py-1 text-sm font-medium ${
                active
                  ? "border-(--accent-600) bg-(--accent-600) text-white"
                  : "border-stone-300 bg-white text-stone-600 hover:bg-stone-50"
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      {!error && shown.length === 0 && (
        <Empty title="Nothing here">
          <Link to="/" className="btn">Start shopping</Link>
        </Empty>
      )}

      <div className="space-y-4">
        {shown.map((order) => (
          <OrderCard key={order.id} order={order} onChanged={() => setTick((n) => n + 1)} />
        ))}
      </div>
    </>
  );
}

export default CustomerOrders;
