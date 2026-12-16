// The shop's top bar: logo, search, wishlist, cart, account and the dashboard button.
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { portalOf } from "../portals";
import Icon from "./Icon";

// a round icon link with a little number on it
function IconLink({ to, icon, label, count }) {
  return (
    <Link to={to} aria-label={`${label} (${count})`} title={label}
      className="relative rounded-full p-2 text-stone-600 hover:bg-stone-100 hover:text-emerald-700">
      <Icon name={icon} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-amber-500 px-1 text-center text-[11px] font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const { items: wishes } = useWishlist();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false); // phone menu
  const portal = portalOf(user); // null when logged out, else customer / vendor / admin

  function handleSearch(e) {
    e.preventDefault();
    navigate(text.trim() ? `/?search=${encodeURIComponent(text.trim())}` : "/");
  }

  function handleLogout() {
    logout();
    setOpen(false);
    navigate("/");
  }

  const account = user ? (
    <>
      <Link to={portal.base} className="btn btn-sm">{portal.button}</Link>
      <button onClick={handleLogout} className="btn-outline btn-sm">Log out</button>
    </>
  ) : (
    <>
      <Link to="/login" className="btn-outline btn-sm">Log in</Link>
      <Link to="/register" className="btn btn-sm">Sign up</Link>
    </>
  );

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <NavLink to="/" className="flex items-center gap-2 text-xl font-extrabold text-emerald-800" style={{ fontFamily: "var(--font-display)" }}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Icon name="bag" />
          </span>
          Sokoni
        </NavLink>

        <form onSubmit={handleSearch} className="relative mx-auto hidden w-full max-w-md md:block">
          <input className="input !rounded-full !pl-10" placeholder="Search products..." aria-label="Search products"
            value={text} onChange={(e) => setText(e.target.value)} />
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"><Icon name="search" className="h-4 w-4" /></span>
        </form>

        <nav className="ms-auto flex items-center gap-1">
          {user && <IconLink to="/customer/wishlist" icon="heart" label="Wishlist" count={wishes.length} />}
          <IconLink to="/cart" icon="cart" label="Cart" count={count} />
          <div className="ms-2 hidden items-center gap-2 sm:flex">{account}</div>
          <button className="rounded-md p-2 text-stone-600 sm:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
            <Icon name={open ? "x" : "menu"} />
          </button>
        </nav>
      </div>

      {open && (
        <div className="space-y-3 border-t border-stone-200 bg-white p-4 sm:hidden" onClick={() => setOpen(false)}>
          <form onSubmit={handleSearch} onClick={(e) => e.stopPropagation()}>
            <input className="input" placeholder="Search products..." value={text} onChange={(e) => setText(e.target.value)} />
          </form>
          <div className="flex flex-wrap gap-2">{account}</div>
        </div>
      )}
    </header>
  );
}

export default Header;
