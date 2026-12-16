// VENDOR GATE: unapproved shops see a message instead of the dashboard.
import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { getMyShop } from "../../api";
import { ErrorBox, Loading } from "../../components/Status";

// Wraps every vendor page. A vendor whose shop is not approved sees a message
// instead of the dashboard. Approved vendors get their shop through the Outlet context.
function VendorGate() {
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyShop()
      .then(setShop)
      .catch((err) => setError(err.status === 404 ? "no-shop" : err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;

  if (error === "no-shop") {
    return (
      <div className="card p-8 text-center">
        <p className="text-lg font-semibold">You do not have a shop yet.</p>
        <Link to="/customer/sell" className="btn mt-4">Open a shop</Link>
      </div>
    );
  }
  if (error) return <ErrorBox message={error} />;

  if (!shop.is_approved) {
    return (
      <div className="card border-amber-200 bg-amber-50 p-8 text-center">
        <p className="text-lg font-semibold text-amber-900">{shop.shop_name} is not approved</p>
        <p className="mt-1 text-sm text-amber-800">
          Your products are hidden and orders are paused until an admin approves your shop.
        </p>
      </div>
    );
  }

  return <Outlet context={{ shop, setShop }} />;
}

export default VendorGate;
