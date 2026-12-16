// CHECKOUT: delivery details and how you WANT to pay.
// Nothing is charged here: the seller confirms the order first, and the
// "Pay now" button then appears under "My orders".
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { checkout } from "../api";
import { Empty, ErrorBox, Loading } from "../components/Status";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils";

const METHODS = [
  // card and mobile money gateways are not connected yet
  { value: "paypal", label: "PayPal (sandbox)", hint: "Pay online after the seller confirms." },
  { value: "cash", label: "Cash on Delivery", hint: "Pay when the parcel arrives." },
];

function Checkout() {
  const { user } = useAuth();
  const { items, total, loading, refresh } = useCart();
  const navigate = useNavigate();

  const [address, setAddress] = useState(user.address ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [method, setMethod] = useState("paypal");
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setPlacing(true);
    setError("");
    try {
      const order = await checkout({ address: address.trim(), phone: phone.trim(), payment_method: method });
      await refresh(); // the cart is now empty
      navigate("/customer/orders", { state: { placed: order.id } });
    } catch (err) {
      setError(err.message);
      setPlacing(false);
    }
  }

  if (loading) return <Loading />;

  if (items.length === 0 && !placing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Empty title="Nothing to check out">
          <Link to="/" className="btn">Browse products</Link>
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="mb-6 text-3xl font-extrabold">Checkout</h1>

      <div className="grid gap-6 md:grid-cols-5">
        <form onSubmit={handleSubmit} className="card space-y-5 p-5 md:col-span-3">
          <div>
            <label htmlFor="address" className="label">Delivery address</label>
            <textarea id="address" rows={3} required maxLength={255} className="input" value={address}
              onChange={(e) => setAddress(e.target.value)} placeholder="Street, town, any directions..." />
          </div>
          <div>
            <label htmlFor="phone" className="label">Phone for delivery</label>
            <input id="phone" type="tel" required maxLength={20} className="input" value={phone}
              onChange={(e) => setPhone(e.target.value)} />
          </div>

          <fieldset>
            <legend className="label">Payment method</legend>
            <div className="space-y-2">
              {METHODS.map((m) => (
                <label key={m.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${
                  method === m.value ? "border-emerald-500 bg-emerald-50" : "border-stone-300"
                }`}>
                  <input type="radio" name="method" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} />
                  <span>
                    <span className="block font-semibold">{m.label}</span>
                    <span className="text-xs text-stone-500">{m.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <ErrorBox message={error} />
          <button className="btn w-full" disabled={placing}>
            {placing ? "Placing order..." : `Place order · ${formatPrice(total)}`}
          </button>
        </form>

        <aside className="card h-fit p-5 md:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Summary</h2>
          <ul className="space-y-2 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="text-stone-600">{item.quantity} × {item.product.title}</span>
                <span className="font-medium">{formatPrice(Number(item.product.price) * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-stone-200 pt-4 font-bold">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
          <ol className="mt-5 list-decimal space-y-1 rounded-xl bg-stone-50 p-4 pl-8 text-xs text-stone-600">
            <li>You place the order.</li>
            <li>The seller confirms they can supply it.</li>
            <li>You pay (or pay cash on delivery).</li>
            <li>The seller processes and ships it.</li>
          </ol>
        </aside>
      </div>
    </div>
  );
}

export default Checkout;
