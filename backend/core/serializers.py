"""
SERIALIZERS: translate between database objects and JSON, and validate input.

STUDENT: a serializer is like a Django form for APIs.
  - reading: object -> dictionary -> JSON
  - writing: JSON -> validated data -> object
`read_only_fields` matter for security: the browser cannot set them.
"""
from django.contrib.auth.password_validation import validate_password
from django.utils.text import slugify
from rest_framework import serializers

from . import orders as order_rules
from .models import (
    User, Vendor, Category, Product, CartItem, Cart,
    Order, OrderItem, Payment, Review, WishlistItem,
)


def unique_slug(model, text):
    """'Blue Shoes' -> 'blue-shoes' (or 'blue-shoes-2' if that is already taken)."""
    base = slugify(text)[:45] or "item"
    slug, number = base, 2
    while model.objects.filter(slug=slug).exists():
        slug = f"{base}-{number}"
        number += 1
    return slug


def check_email_is_free(value, user=None):
    """Two accounts may not share an email (password reset needs to know whose it is)."""
    others = User.objects.filter(email__iexact=value)
    if user:
        others = others.exclude(pk=user.pk)
    if value and others.exists():
        raise serializers.ValidationError("An account with this email already exists.")
    return value


# ---------- users ----------
class UserSerializer(serializers.ModelSerializer):
    """The logged-in user's own profile."""

    is_admin = serializers.SerializerMethodField()  # decides which dashboard button to show

    class Meta:
        """Which model and fields."""

        model = User
        fields = ["id", "username", "email", "first_name", "last_name",
                  "role", "phone", "address", "profile_image", "is_admin"]
        read_only_fields = ["id", "username", "role"]

    def get_is_admin(self, user):
        """Admin role or Django superuser."""
        return user.role == "admin" or user.is_superuser

    def validate_email(self, value):
        """Keep emails unique."""
        return check_email_is_free(value, self.instance)


class RegisterSerializer(serializers.ModelSerializer):
    """Sign-up form. The password is write-only: it is never sent back."""

    password = serializers.CharField(write_only=True)
    email = serializers.EmailField(required=True)

    class Meta:
        """Which model and fields."""

        model = User
        fields = ["id", "username", "email", "password", "phone"]

    def validate_email(self, value):
        """Keep emails unique."""
        return check_email_is_free(value)

    def validate_password(self, value):
        """Django's password rules (length, not too common, not only numbers)."""
        validate_password(value)
        return value

    def create(self, validated_data):
        """create_user() hashes the password; never save a plain password."""
        return User.objects.create_user(**validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    """Change password: the old one must be right and the new one strong enough."""

    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_old_password(self, value):
        """Prove it is really you."""
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is wrong.")
        return value

    def validate_new_password(self, value):
        """Django's password rules."""
        validate_password(value, self.context["request"].user)
        return value


# ---------- shop ----------
class VendorSerializer(serializers.ModelSerializer):
    """A shop. Only an admin can change `is_approved`."""

    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        """Which model and fields."""

        model = Vendor
        fields = ["id", "username", "shop_name", "description", "logo", "is_approved"]
        read_only_fields = ["is_approved"]


class CategorySerializer(serializers.ModelSerializer):
    """A product category."""

    class Meta:
        """The slug is optional: it is made from the name."""

        model = Category
        fields = ["id", "name", "slug"]
        extra_kwargs = {"slug": {"required": False}}

    def create(self, validated_data):
        """Fill in the slug when it was not given."""
        if not validated_data.get("slug"):
            validated_data["slug"] = unique_slug(Category, validated_data["name"])
        return super().create(validated_data)


class ProductSerializer(serializers.ModelSerializer):
    """A product, with its shop name and star rating."""

    vendor_name = serializers.CharField(source="vendor.shop_name", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    avg_rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    class Meta:
        """The vendor comes from the logged-in user, never from the request."""

        model = Product
        fields = ["id", "vendor", "vendor_name", "category", "category_name",
                  "title", "image", "slug", "description", "price", "stock", "is_active",
                  "avg_rating", "review_count"]
        read_only_fields = ["vendor"]
        extra_kwargs = {"slug": {"required": False}}

    def get_avg_rating(self, product):
        """Added by the view with annotate(); 0 when the view did not add it."""
        return round(getattr(product, "avg_rating", None) or 0, 1)

    def get_review_count(self, product):
        """Also added by the view with annotate()."""
        return getattr(product, "review_count", 0)

    def validate_price(self, value):
        """Nothing is free by accident."""
        if value <= 0:
            raise serializers.ValidationError("Price must be more than 0.")
        return value

    def create(self, validated_data):
        """Make the URL slug from the title."""
        if not validated_data.get("slug"):
            validated_data["slug"] = unique_slug(Product, validated_data["title"])
        return super().create(validated_data)


class CartItemSerializer(serializers.ModelSerializer):
    """Reading gives the whole product; writing only needs `product_id`."""

    product = ProductSerializer(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(is_active=True, vendor__is_approved=True),
        source="product",
        write_only=True,
    )
    quantity = serializers.IntegerField(min_value=1, default=1)

    class Meta:
        """Which model and fields."""

        model = CartItem
        fields = ["id", "product", "product_id", "quantity"]


class CartSerializer(serializers.ModelSerializer):
    """The cart with all its items."""

    items = CartItemSerializer(source="cartitem_set", many=True, read_only=True)

    class Meta:
        """Which model and fields."""

        model = Cart
        fields = ["id", "items"]


class WishlistSerializer(serializers.ModelSerializer):
    """A saved product."""

    product = ProductSerializer(read_only=True)

    class Meta:
        """Which model and fields."""

        model = WishlistItem
        fields = ["id", "product", "created_at"]


class ReviewSerializer(serializers.ModelSerializer):
    """A star rating with a comment."""

    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        """The author is always the logged-in user."""

        model = Review
        fields = ["id", "product", "user", "username", "rating", "comment"]
        read_only_fields = ["user"]


# ---------- orders ----------
class OrderItemSerializer(serializers.ModelSerializer):
    """One line of an order."""

    product_title = serializers.CharField(source="product.title", read_only=True)
    vendor_name = serializers.CharField(source="vendor.shop_name", read_only=True)

    class Meta:
        """Status changes go through core/orders.py, not through this serializer."""

        model = OrderItem
        fields = ["id", "product", "product_title", "vendor", "vendor_name",
                  "quantity", "price", "status"]
        read_only_fields = ["status"]


class VendorOrderItemSerializer(OrderItemSerializer):
    """What a vendor sees about a sale: the item plus who to ship it to."""

    order_id = serializers.IntegerField(source="order.id", read_only=True)
    customer_name = serializers.CharField(source="order.customer.username", read_only=True)
    customer_phone = serializers.CharField(source="order.phone", read_only=True)
    address = serializers.CharField(source="order.address", read_only=True)
    payment_status = serializers.CharField(source="order.payment.status", read_only=True)
    payment_method = serializers.CharField(source="order.payment.method", read_only=True)
    created_at = serializers.DateTimeField(source="order.created_at", read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta(OrderItemSerializer.Meta):
        """Everything from the parent plus the delivery details."""

        fields = OrderItemSerializer.Meta.fields + [
            "order_id", "customer_name", "customer_phone", "address",
            "payment_status", "payment_method", "created_at", "line_total",
        ]

    def get_line_total(self, item):
        """price x quantity."""
        return item.price * item.quantity


class OrderSerializer(serializers.ModelSerializer):
    """A full order, plus which buttons the customer may use."""

    items = OrderItemSerializer(source="orderitem_set", many=True, read_only=True)
    customer_name = serializers.CharField(source="customer.username", read_only=True)
    payment_status = serializers.CharField(source="payment.status", read_only=True)
    payment_method = serializers.CharField(source="payment.method", read_only=True)
    transaction_id = serializers.SerializerMethodField()
    can_pay = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        """Which model and fields."""

        model = Order
        fields = ["id", "customer", "customer_name", "address", "phone", "status",
                  "total_amount", "items", "payment_status", "payment_method",
                  "transaction_id", "created_at", "can_pay", "can_cancel"]
        read_only_fields = ["customer", "status", "total_amount"]

    def get_transaction_id(self, order):
        """Shown on the invoice, only once the money has arrived."""
        payment = getattr(order, "payment", None)
        return payment.transaction_id if payment and payment.status in ("paid", "refunded") else ""

    def get_can_pay(self, order):
        """Show the "Pay now" button?"""
        return order_rules.can_pay(order)

    def get_can_cancel(self, order):
        """Show the "Cancel order" button?"""
        return order_rules.can_cancel(order)


class PaymentSerializer(serializers.ModelSerializer):
    """A customer's payment history (read only)."""

    class Meta:
        """Which model and fields."""

        model = Payment
        fields = ["id", "order", "method", "amount", "status", "transaction_id"]
        read_only_fields = fields


# ---------- admin portal ----------
class AdminUserSerializer(serializers.ModelSerializer):
    """The admin may change only `role` and `is_active`; everything else is read-only."""

    has_shop = serializers.SerializerMethodField()

    class Meta:
        """Which model and fields."""

        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "phone",
                  "role", "is_active", "is_superuser", "date_joined", "has_shop"]
        read_only_fields = ["username", "email", "first_name", "last_name", "phone",
                            "is_superuser", "date_joined"]

    def get_has_shop(self, user):
        """Does this user own a shop?"""
        return hasattr(user, "vendor")


class AdminVendorSerializer(serializers.ModelSerializer):
    """A shop as the admin sees it."""

    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.CharField(source="user.email", read_only=True)
    product_count = serializers.IntegerField(read_only=True)  # added by the view

    class Meta:
        """Only `is_approved` can be changed."""

        model = Vendor
        fields = ["id", "username", "email", "shop_name", "description",
                  "is_approved", "product_count"]
        read_only_fields = ["shop_name", "description"]


class AdminProductSerializer(ProductSerializer):
    """The admin may only switch a product on or off."""

    class Meta(ProductSerializer.Meta):
        """Everything except `is_active` is read-only."""

        read_only_fields = [f for f in ProductSerializer.Meta.fields if f != "is_active"]


class AdminPaymentSerializer(serializers.ModelSerializer):
    """A payment with the customer's name. The admin may correct the status."""

    customer_name = serializers.CharField(source="order.customer.username", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)

    class Meta:
        """Which model and fields."""

        model = Payment
        fields = ["id", "order", "order_status", "customer_name", "method",
                  "amount", "status", "transaction_id"]
        read_only_fields = ["order", "method", "amount", "transaction_id"]

    def validate_status(self, value):
        """"refunded" may only be set by the refund button, which really returns the money."""
        if value == "refunded":
            raise serializers.ValidationError("Use the Refund button to refund a payment.")
        return value
