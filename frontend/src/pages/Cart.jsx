// THE CART: change quantities, remove items and go to checkout.
import { Link } from "react-router-dom";
import { Empty, Loading } from "../components/Status";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatPrice } from "../utils";

function Cart() {
  const { user, ready } = useAuth();
  const { items, total, loading, update, remove } = useCart();
  const toast = useToast();

  // run a cart action and show the server's message if it refuses
  async function run(action) {
    try {
      await action();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  if (!ready || loading) return <Loading />;

  if (!user || items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Empty title={user ? "Your cart is empty" : "Log in to see your cart"}>
          {user ? (
            <Link to="/" className="btn">Start shopping</Link>
          ) : (
            <Link to="/login" state={{ from: "/cart" }} className="btn">Log in</Link>
          )}
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="mb-6 text-3xl font-extrabold">Your cart</h1>

      <div className="grid gap-6 md:grid-cols-3">
        <ul className="space-y-3 md:col-span-2">
          {items.map((item) => (
            <li key={item.id} className="card flex gap-4 p-3">
              <Link to={`/products/${item.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                {item.product.image && <img src={item.product.image} alt="" className="h-full w-full object-cover" />}
              </Link>
              <div className="flex flex-1 flex-col">
                <Link to={`/products/${item.product.slug}`} className="font-semibold hover:text-emerald-700">
                  {item.product.title}
                </Link>
                <span className="text-sm text-stone-500">{formatPrice(item.product.price)} each</span>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center rounded-lg border border-stone-300">
                    <button className="px-3 py-1 disabled:opacity-30" aria-label="Decrease" disabled={item.quantity <= 1}
                      onClick={() => run(() => update(item.id, item.quantity - 1))}>−</button>
                    <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                    <button className="px-3 py-1 disabled:opacity-30" aria-label="Increase" disabled={item.quantity >= item.product.stock}
                      onClick={() => run(() => update(item.id, item.quantity + 1))}>+</button>
                  </div>
                  <span className="font-bold">{formatPrice(Number(item.product.price) * item.quantity)}</span>
                  <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => run(() => remove(item.id))}>
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-4 p-5">
          <h2 className="text-lg font-bold">Order summary</h2>
          <div className="flex justify-between text-stone-600">
            <span>Items</span>
            <span>{items.reduce((n, i) => n + i.quantity, 0)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-4 text-lg font-bold">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
          <Link to="/checkout" className="btn w-full">Proceed to checkout</Link>
          <p className="text-center text-xs text-stone-500">You pay after the seller confirms.</p>
        </aside>
      </div>
    </div>
  );
}

export default Cart;
