// PORTALS: one place that describes the three dashboards.
// To add a page to a dashboard, add a line to its `nav` list and a <Route> in App.jsx.

export const PORTALS = {
  customer: {
    key: "customer",
    base: "/customer",
    title: "Customer Portal",
    button: "Customer Dashboard",
    sidebar: "bg-emerald-900",   // full class names, so Tailwind can find them
    nav: [
      { to: "", label: "Overview", icon: "home", end: true },
      { to: "orders", label: "My orders", icon: "list" },
      { to: "wishlist", label: "Wishlist", icon: "heart" },
      { to: "profile", label: "My profile", icon: "user" },
      { to: "sell", label: "Sell on Sokoni", icon: "store", onlyRole: "customer" },
    ],
  },
  vendor: {
    key: "vendor",
    base: "/vendor",
    title: "Vendor Portal",
    button: "Vendor Dashboard",
    sidebar: "bg-indigo-950",
    nav: [
      { to: "", label: "Overview", icon: "chart", end: true },
      { to: "products", label: "My products", icon: "box" },
      { to: "orders", label: "Orders", icon: "list" },
      { to: "shop", label: "Shop settings", icon: "store" },
    ],
  },
  admin: {
    key: "admin",
    base: "/admin",
    title: "Admin Portal",
    button: "Admin Dashboard",
    sidebar: "bg-stone-900",
    nav: [
      { to: "", label: "Overview", icon: "chart", end: true },
      { to: "users", label: "Users & roles", icon: "users" },
      { to: "vendors", label: "Vendors", icon: "store" },
      { to: "products", label: "Products", icon: "box" },
      { to: "orders", label: "Orders", icon: "list" },
      { to: "payments", label: "Payments", icon: "card" },
      { to: "categories", label: "Categories", icon: "tag" },
    ],
  },
};

// Which dashboard is "home" for this user?
export function portalOf(user) {
  if (!user) return null;
  if (user.is_admin) return PORTALS.admin;
  if (user.role === "vendor") return PORTALS.vendor;
  return PORTALS.customer;
}

// May this user enter this portal?
export function canEnter(user, portalKey) {
  if (!user) return false;
  if (portalKey === "admin") return Boolean(user.is_admin);
  if (portalKey === "vendor") return user.role === "vendor" && !user.is_admin;
  return true; // every logged-in person can look at their own orders
}
