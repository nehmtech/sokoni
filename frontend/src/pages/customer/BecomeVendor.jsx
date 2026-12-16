// SELL ON SOKONI: a customer applies to open a shop.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { applyForShop, getMyShop } from "../../api";
import PageTitle from "../../components/PageTitle";
import { ErrorBox, Loading } from "../../components/Status";
import { useAuth } from "../../context/AuthContext";

// A customer asks to open a shop. An admin approves it (Admin portal > Vendors),
// which turns the customer into a vendor.
function BecomeVendor() {
  const { user, refreshUser } = useAuth();
  const [shop, setShop] = useState(null);       // null = no shop yet
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ shop_name: "", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMyShop()
      .then(setShop)
      .catch(() => setShop(null))   // 404 = no shop yet
      .finally(() => setLoading(false));
    refreshUser().catch(() => {});  // maybe an admin approved us in the meantime
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setShop(await applyForShop(form));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;

  return (
    <>
      <PageTitle title="Sell on Sokoni" subtitle="Open your own shop and reach more customers." />

      {user.role === "vendor" ? (
        <div className="card p-6">
          <p className="mb-4">Your shop <strong>{shop?.shop_name}</strong> is approved.</p>
          <Link to="/vendor" className="btn">Go to the Vendor Dashboard</Link>
        </div>
      ) : shop ? (
        <div className="card border-amber-200 bg-amber-50 p-6">
          <h2 className="text-lg font-bold text-amber-900">Application received</h2>
          <p className="mt-1 text-sm text-amber-800">
            <strong>{shop.shop_name}</strong> is waiting for an admin to approve it. After that, a
            "Vendor Dashboard" button appears at the top of the shop.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card max-w-lg space-y-4 p-6">
          <div>
            <label htmlFor="shop_name" className="label">Shop name</label>
            <input id="shop_name" required className="input" value={form.shop_name}
              onChange={(e) => setForm({ ...form, shop_name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="description" className="label">What do you sell?</label>
            <textarea id="description" rows={3} className="input" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <ErrorBox message={error} />
          <button className="btn" disabled={busy}>{busy ? "Sending..." : "Apply to open a shop"}</button>
        </form>
      )}
    </>
  );
}

export default BecomeVendor;
