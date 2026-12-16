// DASHBOARD LAYOUT: sidebar, header, page and footer, shared by all three portals.
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import Badge from "../components/Badge";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

// ONE dashboard layout used by all three portals (customer, vendor, admin).
// What changes from portal to portal comes from `portal` (see portals.js):
//   - the sidebar colour and its menu links
//   - the accent colour (data-portal attribute + CSS variables in index.css)
// It has 4 parts: Sidebar, Header, the page itself (<Outlet />) and Footer.
function DashboardLayout({ portal }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // sidebar on phones

  // some links are only for one role (e.g. "Sell on Sokoni" is for customers)
  const links = portal.nav.filter(
    (link) => !link.onlyRole || (link.onlyRole === user.role && !user.is_admin),
  );

  function handleLogout() {
    logout();
    navigate("/");
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
      isActive ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
    }`;

  return (
    <div data-portal={portal.key} className="min-h-screen bg-stone-100">
      {/* ---------- SIDEBAR ---------- */}
      {open && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col ${portal.sidebar} text-white transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-white/10 px-5 py-5">
          <Link to="/" className="text-xl font-extrabold tracking-tight">Sokoni</Link>
          <p className="text-xs uppercase tracking-widest text-white/60">{portal.title}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" onClick={() => setOpen(false)}>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={`${portal.base}/${link.to}`.replace(/\/$/, "")}
              end={link.end}
              className={linkClass}
            >
              <Icon name={link.icon} />
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white">
            <Icon name="bag" /> Back to the shop
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Icon name="logout" /> Log out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* ---------- HEADER ---------- */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b-2 border-(--accent-600) bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              className="rounded-md p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" />
            </button>
            <span className="font-bold text-(--accent-700)">{portal.title}</span>
          </div>

          <div className="flex items-center gap-3">
            {portal.key === "customer" && (
              <Link to="/cart" className="btn-outline btn-sm relative">
                <Icon name="cart" className="h-4 w-4" /> Cart
                {count > 0 && (
                  <span className="rounded-full bg-(--accent-600) px-1.5 text-xs font-bold text-white">{count}</span>
                )}
              </Link>
            )}
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-(--accent-100) font-bold uppercase text-(--accent-700)">
                {user.username[0]}
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-semibold">{user.username}</p>
                <Badge value={user.is_admin ? "admin" : user.role} />
              </div>
            </div>
          </div>
        </header>

        {/* ---------- THE PAGE ---------- */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <Outlet />
        </main>

        {/* ---------- FOOTER ---------- */}
        <footer className="border-t border-stone-200 bg-white px-4 py-4 text-sm text-stone-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
            <p>© {new Date().getFullYear()} Sokoni · {portal.title}</p>
            <div className="flex gap-4">
              <Link to="/" className="hover:text-(--accent-700)">Back to the shop</Link>
              <button onClick={handleLogout} className="hover:text-(--accent-700)">Log out</button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default DashboardLayout;
