// ROUTING: which page shows for which address.
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import PublicLayout from "./layouts/PublicLayout";
import { PORTALS } from "./portals";

// shop pages
import ProductList from "./pages/ProductList";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

// customer portal
import CustomerOverview from "./pages/customer/CustomerOverview";
import CustomerOrders from "./pages/customer/CustomerOrders";
import CustomerProfile from "./pages/customer/CustomerProfile";
import BecomeVendor from "./pages/customer/BecomeVendor";
import CustomerWishlist from "./pages/customer/CustomerWishlist";
import OrderDetails from "./pages/customer/OrderDetails";

// vendor portal
import VendorGate from "./pages/vendor/VendorGate";
import VendorOverview from "./pages/vendor/VendorOverview";
import VendorProducts from "./pages/vendor/VendorProducts";
import VendorOrders from "./pages/vendor/VendorOrders";
import VendorShop from "./pages/vendor/VendorShop";

// admin portal
import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminVendors from "./pages/admin/AdminVendors";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminCategories from "./pages/admin/AdminCategories";

// ALL THE PAGES AND THEIR ADDRESSES. Two kinds of layout:
//   PublicLayout    = the shop (top bar + footer)
//   DashboardLayout = a portal (sidebar + dashboard header + dashboard footer)
function App() {
  return (
    <Routes>
      {/* ---------- the shop ---------- */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<ProductList />} />
        <Route path="/products/:slug" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
        <Route path="/orders" element={<Navigate to="/customer/orders" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* ---------- customer portal: /customer/... ---------- */}
      <Route
        path="/customer"
        element={<RoleRoute portal="customer"><DashboardLayout portal={PORTALS.customer} /></RoleRoute>}
      >
        <Route index element={<CustomerOverview />} />
        <Route path="orders" element={<CustomerOrders />} />
        <Route path="orders/:id" element={<OrderDetails />} />
        <Route path="wishlist" element={<CustomerWishlist />} />
        <Route path="profile" element={<CustomerProfile />} />
        <Route path="sell" element={<BecomeVendor />} />
      </Route>

      {/* ---------- vendor portal: /vendor/... ---------- */}
      <Route
        path="/vendor"
        element={<RoleRoute portal="vendor"><DashboardLayout portal={PORTALS.vendor} /></RoleRoute>}
      >
        <Route element={<VendorGate />}>
          <Route index element={<VendorOverview />} />
          <Route path="products" element={<VendorProducts />} />
          <Route path="orders" element={<VendorOrders />} />
          <Route path="shop" element={<VendorShop />} />
        </Route>
      </Route>

      {/* ---------- admin portal: /admin/... ---------- */}
      <Route
        path="/admin"
        element={<RoleRoute portal="admin"><DashboardLayout portal={PORTALS.admin} /></RoleRoute>}
      >
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="vendors" element={<AdminVendors />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="categories" element={<AdminCategories />} />
      </Route>
    </Routes>
  );
}

export default App;
