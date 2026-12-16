// The shop's footer: what we are, where to go, how to pay.
import { Link } from "react-router-dom";

function Column({ title, children }) {
  return (
    <div>
      <p className="mb-3 font-semibold text-white">{title}</p>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function Footer() {
  const link = (to, text) => (
    <li><Link to={to} className="hover:text-white">{text}</Link></li>
  );
  return (
    <footer className="no-print mt-20 bg-emerald-950 text-sm text-emerald-100/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xl font-extrabold text-white">Sokoni</p>
          <p className="mt-2">A marketplace for local vendors. Order, get the seller's confirmation, then pay.</p>
        </div>
        <Column title="Shop">{link("/", "All products")}{link("/cart", "Your cart")}</Column>
        <Column title="Your account">
          {link("/customer/orders", "Track orders")}
          {link("/customer/wishlist", "Wishlist")}
          {link("/customer/sell", "Sell on Sokoni")}
        </Column>
        <Column title="Payments">
          <li>PayPal (sandbox)</li>
          <li>Cash on delivery</li>
        </Column>
      </div>
      <p className="border-t border-white/10 py-4 text-center">© {new Date().getFullYear()} Sokoni · A learning project</p>
    </footer>
  );
}

export default Footer;
