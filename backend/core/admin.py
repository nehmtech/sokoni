"""
DJANGO ADMIN SITE (http://127.0.0.1:8000/admin/): a quick back-office for developers.

Our own Admin portal (React) is what the marketplace staff would use.
"""
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (
    User, Vendor, Category, Product, WishlistItem,
    Cart, CartItem, Order, OrderItem, Payment, Review,
)


class CustomUserAdmin(UserAdmin):
    """Django's user screen plus our extra fields."""

    extra = ("Extra info", {"fields": ("role", "phone", "address", "profile_image")})
    fieldsets = UserAdmin.fieldsets + (extra,)
    add_fieldsets = UserAdmin.add_fieldsets + (extra,)
    list_display = ("username", "email", "role", "is_staff")
    list_filter = ("role",)


class VendorAdmin(admin.ModelAdmin):
    """Shops."""

    list_display = ("shop_name", "user", "is_approved")
    list_filter = ("is_approved",)
    search_fields = ("shop_name",)


class CategoryAdmin(admin.ModelAdmin):
    """Categories."""

    list_display = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


class ProductAdmin(admin.ModelAdmin):
    """Products."""

    list_display = ("title", "vendor", "category", "price", "stock", "is_active")
    list_filter = ("category", "vendor", "is_active")
    search_fields = ("title",)
    prepopulated_fields = {"slug": ("title",)}


class CartItemInline(admin.TabularInline):
    """Items shown inside the cart page."""

    model = CartItem
    extra = 0


class CartAdmin(admin.ModelAdmin):
    """Carts."""

    list_display = ("user",)
    inlines = [CartItemInline]


class OrderItemInline(admin.TabularInline):
    """Items shown inside the order page."""

    model = OrderItem
    extra = 0


class OrderAdmin(admin.ModelAdmin):
    """Orders. Prefer the Admin portal to change statuses: it applies the rules."""

    list_display = ("id", "customer", "status", "total_amount", "created_at")
    list_filter = ("status",)
    inlines = [OrderItemInline]


class PaymentAdmin(admin.ModelAdmin):
    """Payments."""

    list_display = ("order", "method", "amount", "status")
    list_filter = ("method", "status")


class ReviewAdmin(admin.ModelAdmin):
    """Reviews."""

    list_display = ("product", "user", "rating")
    list_filter = ("rating",)


admin.site.register(User, CustomUserAdmin)
admin.site.register(Vendor, VendorAdmin)
admin.site.register(Category, CategoryAdmin)
admin.site.register(Product, ProductAdmin)
admin.site.register(Cart, CartAdmin)
admin.site.register(Order, OrderAdmin)
admin.site.register(Payment, PaymentAdmin)
admin.site.register(Review, ReviewAdmin)
admin.site.register(WishlistItem)
