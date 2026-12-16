// All talking to the Django backend happens in this file.
// Components never call fetch() directly - they call the functions below.

// set VITE_API_URL in frontend/.env if your API runs somewhere else
const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const AUTH_KEY = "sokoni_auth";

/* ---------- login token ----------
   The backend uses DRF Token authentication. Logging in returns a token;
   we keep it in localStorage and send it on every request as
   "Authorization: Token <key>". */
   
export function setToken(token) {
  localStorage.setItem(AUTH_KEY, token);
}

export function clearCredentials() {
  localStorage.removeItem(AUTH_KEY);
}


export function hasCredentials() {
  return Boolean(localStorage.getItem(AUTH_KEY));
}

/* ---------- one helper that every call goes through ---------- */
function errorMessage(data, status) {
  if (!data) return `Something went wrong (${status}).`;
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.join(" ");
  if (data.detail) return data.detail;

  // field errors look like { username: ["already taken"], ... }
  return Object.entries(data)
    .map(([field, msgs]) => {
      const text = Array.isArray(msgs) ? msgs.join(" ") : String(msgs);
      return field === "non_field_errors" ? text : `${field}: ${text}`;
    })
    .join("  ");
}

async function request(path, { method = "GET", body } = {}) {
  const headers = {};
  const token = localStorage.getItem(AUTH_KEY);
  if (token) headers.Authorization = `Token ${token}`;
  // PORTALS: a FormData body (used for image uploads) sets its own Content-Type
  const isForm = body instanceof FormData;
  if (body && !isForm) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Cannot reach the server. Is the backend running?");
  }

  // 204 = success with nothing to return (e.g. DELETE)
  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    // body was empty or not JSON
  }

  if (!response.ok) {
    const error = new Error(errorMessage(data, response.status));
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------- auth ---------- */
export const registerUser = (data) =>
  request("/auth/register/", { method: "POST", body: data });

// POST /api/auth/login/ -> { token: "..." }
export const loginUser = (username, password) =>
  request("/auth/login/", { method: "POST", body: { username, password } });


export const getMe = () => request("/auth/me/");
export const updateMe = (data) => request("/auth/me/", { method: "PATCH", body: data });
export const changePassword = (oldPassword, newPassword) =>
  request("/auth/change-password/", {
    method: "POST",
    body: { old_password: oldPassword, new_password: newPassword },
  });

/* ---------- shop ---------- */
// Returns { count, next, previous, results } because the backend is paginated.
// params: { search, category, page, ordering, min_price, max_price, in_stock }
export const getProducts = (params) => request(`/products/${query(params)}`);


export const getProduct = (slug) => request(`/products/${slug}/`);
export const getCategories = () => request("/categories/");

/* ---------- cart ---------- */
export const getCart = () => request("/cart/");


export const addToCart = (productId, quantity = 1) =>
  request("/cart/add/", {
    method: "POST",
    body: { product_id: productId, quantity },
  });

export const removeCartItem = (itemId) =>
  request(`/cart/items/${itemId}/`, { method: "DELETE" });

/* ---------- orders and payments ---------- */
// data = { address, phone, payment_method: "paypal" | "cash" }
export const checkout = (data) => request("/orders/checkout/", { method: "POST", body: data });
export const getOrder = (orderId) => request(`/orders/${orderId}/`);

export const getOrders = () => request("/orders/");

/* ---------- PAYPAL ---------- */
// GET -> { client_id } (public id only, the secret stays in backend/.env)
export const getPayPalConfig = () => request("/payments/paypal/config/");


// step 1: backend asks PayPal to create an order -> { id: "<paypal order id>" }
export const createPayPalOrder = (orderId) =>
  request("/payments/paypal/create/", { method: "POST", body: { order: orderId } });

// step 2: after the customer approves in the popup, backend takes the money
export const capturePayPalOrder = (orderId, paypalOrderId) =>
  request("/payments/paypal/capture/", {
    method: "POST",
    body: { order: orderId, paypal_order_id: paypalOrderId },
  });


/* ---------- reviews ---------- */
export const getReviews = (productId) => request(`/reviews/?product=${productId}`);

export const createReview = (productId, rating, comment) =>
  request("/reviews/", {
    method: "POST",
    body: { product: productId, rating, comment },
  });

/* ================= PORTALS =================
   Everything the Customer, Vendor and Admin dashboards need. */

// { search: "x", page: 2, status: "" } -> "?search=x&page=2"  (empty values are skipped)
function query(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

const patch = (path, body) => request(path, { method: "PATCH", body });
const post = (path, body) => request(path, { method: "POST", body });
const remove = (path) => request(path, { method: "DELETE" });

/* ---------- customer ---------- */
export const cancelOrder = (orderId) => post(`/orders/${orderId}/cancel/`);
export const getMyShop = () => request("/vendor/profile/"); // 404 = no shop yet
export const applyForShop = (data) => post("/vendors/", data);

/* ---------- vendor ---------- */
export const getVendorStats = () => request("/vendor/stats/");
export const updateShop = (data) => patch("/vendor/profile/", data);
export const getVendorProducts = (params) => request(`/vendor/products/${query(params)}`);
// data is a FormData (so an image can be uploaded). No id = create, id = update.
export const saveVendorProduct = (id, data) =>
  request(id ? `/vendor/products/${id}/` : "/vendor/products/", {
    method: id ? "PATCH" : "POST",
    body: data,
  });
export const deleteVendorProduct = (id) => remove(`/vendor/products/${id}/`);
export const getVendorSales = (params) => request(`/vendor/sales/${query(params)}`);
export const updateSale = (itemId, status) => patch(`/vendor/sales/${itemId}/`, { status });

/* ---------- admin ---------- */
export const getAdminStats = () => request("/admin-portal/stats/");
export const getAdminUsers = (params) => request(`/admin-portal/users/${query(params)}`);
export const updateAdminUser = (id, data) => patch(`/admin-portal/users/${id}/`, data);
export const getAdminVendors = (params) => request(`/admin-portal/vendors/${query(params)}`);
export const updateAdminVendor = (id, data) => patch(`/admin-portal/vendors/${id}/`, data);
export const getAdminProducts = (params) => request(`/admin-portal/products/${query(params)}`);
export const updateAdminProduct = (id, data) => patch(`/admin-portal/products/${id}/`, data);
export const deleteAdminProduct = (id) => remove(`/admin-portal/products/${id}/`);
export const getAdminOrders = (params) => request(`/admin-portal/orders/${query(params)}`);
export const updateAdminOrder = (id, status) => patch(`/admin-portal/orders/${id}/`, { status });
export const getAdminPayments = (params) => request(`/admin-portal/payments/${query(params)}`);
export const updateAdminPayment = (id, status) => patch(`/admin-portal/payments/${id}/`, { status });
export const getAdminCategories = () => request("/admin-portal/categories/");
export const saveAdminCategory = (id, name) =>
  request(id ? `/admin-portal/categories/${id}/` : "/admin-portal/categories/", {
    method: id ? "PATCH" : "POST",
    body: { name },
  });
export const deleteAdminCategory = (id) => remove(`/admin-portal/categories/${id}/`);

/* ---------- cart quantity, wishlist, password reset, refunds ---------- */
export const updateCartItem = (itemId, quantity) => patch(`/cart/items/${itemId}/`, { quantity });
export const getWishlist = () => request("/wishlist/");
export const addToWishlist = (productId) => post("/wishlist/", { product_id: productId });
export const removeFromWishlist = (productId) => remove(`/wishlist/${productId}/`);
export const requestPasswordReset = (email) => post("/auth/password-reset/", { email });
export const confirmPasswordReset = (data) => post("/auth/password-reset/confirm/", data);
export const refundPayment = (paymentId) => post(`/admin-portal/payments/${paymentId}/refund/`);
