"""
API ADDRESSES: which URL runs which view. Every path here starts with /api/.

STUDENT: when the frontend calls an address, look it up here to find the Python code.
"""
from django.urls import path

from . import portal_views as portal
from . import views

urlpatterns = [
    # ---------- accounts ----------
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/change-password/", portal.change_password),
    path("auth/password-reset/", views.password_reset),
    path("auth/password-reset/confirm/", views.password_reset_confirm),

    # ---------- shop ----------
    path("categories/", views.CategoryList.as_view()),
    path("vendors/", views.VendorList.as_view()),
    path("products/", views.ProductList.as_view()),
    path("products/<slug:slug>/", views.ProductDetail.as_view()),
    path("reviews/", views.ReviewList.as_view()),

    # ---------- cart and wishlist ----------
    path("cart/", views.CartView.as_view()),
    path("cart/add/", views.add_to_cart),
    path("cart/items/<int:pk>/", views.CartItemDetail.as_view()),
    path("wishlist/", views.WishlistView.as_view()),
    path("wishlist/<int:product_id>/", views.wishlist_remove),

    # ---------- orders and payments ----------
    path("orders/", views.OrderList.as_view()),
    path("orders/checkout/", views.checkout),
    path("orders/<int:pk>/", views.OrderDetail.as_view()),
    path("orders/<int:pk>/cancel/", portal.cancel_order),
    path("payments/", views.PaymentList.as_view()),
    path("payments/paypal/config/", views.paypal_config),
    path("payments/paypal/create/", views.paypal_create),
    path("payments/paypal/capture/", views.paypal_capture),

    # ---------- vendor dashboard ----------
    path("vendor/profile/", portal.VendorProfile.as_view()),
    path("vendor/stats/", portal.vendor_stats),
    path("vendor/products/", portal.VendorProductList.as_view()),
    path("vendor/products/<int:pk>/", portal.VendorProductDetail.as_view()),
    path("vendor/sales/", portal.VendorSales.as_view()),
    path("vendor/sales/<int:pk>/", portal.vendor_update_sale),

    # ---------- admin dashboard ----------
    path("admin-portal/stats/", portal.admin_stats),
    path("admin-portal/users/", portal.AdminUserList.as_view()),
    path("admin-portal/users/<int:pk>/", portal.AdminUserDetail.as_view()),
    path("admin-portal/vendors/", portal.AdminVendorList.as_view()),
    path("admin-portal/vendors/<int:pk>/", portal.AdminVendorDetail.as_view()),
    path("admin-portal/products/", portal.AdminProductList.as_view()),
    path("admin-portal/products/<int:pk>/", portal.AdminProductDetail.as_view()),
    path("admin-portal/orders/", portal.AdminOrderList.as_view()),
    path("admin-portal/orders/<int:pk>/", portal.admin_update_order),
    path("admin-portal/payments/", portal.AdminPaymentList.as_view()),
    path("admin-portal/payments/<int:pk>/", portal.AdminPaymentDetail.as_view()),
    path("admin-portal/payments/<int:pk>/refund/", portal.admin_refund),
    path("admin-portal/categories/", portal.AdminCategoryList.as_view()),
    path("admin-portal/categories/<int:pk>/", portal.AdminCategoryDetail.as_view()),
]
