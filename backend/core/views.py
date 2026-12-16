"""
SHOP API: accounts, products, cart, wishlist, checkout, PayPal and reviews.
(The dashboards' API is in core/portal_views.py.)

STUDENT: two styles of view appear here.
  - classes (generics.ListAPIView ...) for ordinary list / create / update / delete
  - functions with @api_view for actions such as checkout
"""
import logging

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Avg, Count
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.filters import SearchFilter
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from . import emails, paypal
from . import orders as order_rules
from .models import (
    User, Vendor, Category, Product, WishlistItem,
    Cart, CartItem, Order, OrderItem, Payment, Review,
)
from .serializers import (
    UserSerializer, RegisterSerializer, VendorSerializer, CategorySerializer,
    ProductSerializer, CartSerializer, CartItemSerializer, OrderSerializer,
    PaymentSerializer, ReviewSerializer, WishlistSerializer,
)

logger = logging.getLogger(__name__)


# ---------- helpers ----------
def get_vendor(user):
    """Return the user's approved shop, or stop with "403 Forbidden"."""
    try:
        vendor = user.vendor
    except Vendor.DoesNotExist:
        raise PermissionDenied("You are not a vendor.")
    if not vendor.is_approved:
        raise PermissionDenied("Your shop is not approved yet.")
    return vendor


def orders_with_items():
    """Orders with customer, payment and items loaded in a few queries, not one per row."""
    return Order.objects.select_related("customer", "payment").prefetch_related(
        "orderitem_set__product", "orderitem_set__vendor"
    )


def products_with_rating():
    """Products with their average star rating and number of reviews."""
    return Product.objects.select_related("vendor", "category").annotate(
        avg_rating=Avg("review__rating"), review_count=Count("review")
    )


# ---------- throttles: slow down people who guess passwords or spam ----------
class LoginThrottle(AnonRateThrottle):
    """Rate set in settings.py under "login"."""

    scope = "login"


class SignupThrottle(AnonRateThrottle):
    """Rate set in settings.py under "signup"."""

    scope = "signup"


# ---------- accounts ----------
class LoginView(ObtainAuthToken):
    """POST {"username", "password"} -> {"token": "..."} (limited attempts per minute)."""

    throttle_classes = [LoginThrottle]


class RegisterView(generics.CreateAPIView):
    """POST a new account. Sends a welcome email."""

    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_classes = [SignupThrottle]

    def perform_create(self, serializer):
        """Save, then say hello."""
        emails.send_welcome_email(serializer.save())


class MeView(generics.RetrieveUpdateAPIView):
    """GET / PATCH my own profile."""

    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        """Always the logged-in user, never somebody else."""
        return self.request.user


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([SignupThrottle])
def password_reset(request):
    """POST {"email": "..."} emails a reset link.

    The answer is the same whether or not the account exists, so nobody can use
    this to discover who has an account.
    """
    email = str(request.data.get("email", "")).strip()
    for user in User.objects.filter(email__iexact=email, is_active=True) if email else []:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)  # expires, and works only once
        emails.send_password_reset_email(
            user, f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
        )
    return Response({"detail": "If that email has an account, a reset link is on its way."})


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([SignupThrottle])
def password_reset_confirm(request):
    """POST {"uid", "token", "password"} sets the new password."""
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(request.data.get("uid", ""))))
    except (User.DoesNotExist, ValueError, TypeError, OverflowError):
        user = None
    if not user or not default_token_generator.check_token(user, request.data.get("token", "")):
        raise ValidationError("This reset link is invalid or has expired.")

    password = str(request.data.get("password", ""))
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise ValidationError({"password": error.messages})

    user.set_password(password)
    user.save()
    Token.objects.filter(user=user).delete()  # log out every old session
    return Response({"detail": "Password changed. You can log in now."})


# ---------- categories and shops ----------
class CategoryList(generics.ListAPIView):
    """All categories."""

    queryset = Category.objects.order_by("name")
    serializer_class = CategorySerializer
    pagination_class = None  # small list, send all of it


class VendorList(generics.ListCreateAPIView):
    """GET approved shops. POST = apply to open a shop."""

    serializer_class = VendorSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        """Only approved shops are public."""
        return Vendor.objects.filter(is_approved=True).select_related("user").order_by("shop_name")

    def perform_create(self, serializer):
        """One shop per user; it waits for an admin's approval."""
        if Vendor.objects.filter(user=self.request.user).exists():
            raise ValidationError("You already have a shop.")
        serializer.save(user=self.request.user)


# ---------- products ----------
# the only sort orders the browser may ask for: ?ordering=price
ORDERINGS = {
    "newest": "-id",
    "price": "price",
    "-price": "-price",
    "rating": "-avg_rating",
}


def as_number(value):
    """Turn a query string into a number, or None if it is not one."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if 0 <= number < 10**7 else None


class ProductList(generics.ListCreateAPIView):
    """GET /products/?search=&category=&min_price=&max_price=&in_stock=1&ordering=price"""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [SearchFilter]
    search_fields = ["title", "description"]

    def get_queryset(self):
        """Apply the filters from the URL."""
        params = self.request.query_params
        queryset = products_with_rating().filter(is_active=True, vendor__is_approved=True)

        if params.get("category"):
            queryset = queryset.filter(category__slug=params["category"])
        if as_number(params.get("min_price")) is not None:
            queryset = queryset.filter(price__gte=as_number(params["min_price"]))
        if as_number(params.get("max_price")) is not None:
            queryset = queryset.filter(price__lte=as_number(params["max_price"]))
        if params.get("in_stock"):
            queryset = queryset.filter(stock__gt=0)

        return queryset.order_by(ORDERINGS.get(params.get("ordering"), "-id"), "-id")

    def perform_create(self, serializer):
        """A vendor adds a product to their own shop."""
        serializer.save(vendor=get_vendor(self.request.user))


class ProductDetail(generics.RetrieveUpdateDestroyAPIView):
    """One product by its slug. Only its owner may change or delete it."""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    lookup_field = "slug"

    def get_queryset(self):
        """The public only sees active products of approved shops."""
        queryset = products_with_rating()
        if self.request.method == "GET":
            queryset = queryset.filter(is_active=True, vendor__is_approved=True)
        return queryset

    def perform_update(self, serializer):
        """Owner only."""
        if serializer.instance.vendor.user_id != self.request.user.id:
            raise PermissionDenied("This is not your product.")
        serializer.save()

    def perform_destroy(self, instance):
        """Owner only."""
        if instance.vendor.user_id != self.request.user.id:
            raise PermissionDenied("This is not your product.")
        instance.delete()


# ---------- cart ----------
class CartView(generics.RetrieveAPIView):
    """GET /cart/ shows the logged-in user's cart."""

    serializer_class = CartSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        """Create the cart the first time it is needed."""
        cart, _ = Cart.objects.get_or_create(user=self.request.user)
        return Cart.objects.prefetch_related(
            "cartitem_set__product__vendor", "cartitem_set__product__category"
        ).get(pk=cart.pk)


def check_stock(product, quantity):
    """Nobody can put more in the cart than the shop has."""
    if quantity > product.stock:
        raise ValidationError({"quantity": f"Only {product.stock} in stock."})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def add_to_cart(request):
    """POST {"product_id": 1, "quantity": 2}"""
    serializer = CartItemSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    product = serializer.validated_data["product"]
    quantity = serializer.validated_data["quantity"]

    cart, _ = Cart.objects.get_or_create(user=request.user)
    item = CartItem.objects.filter(cart=cart, product=product).first()

    # already in the cart? add to that row instead of making a second one
    total = quantity + (item.quantity if item else 0)
    check_stock(product, total)
    if item:
        item.quantity = total
        item.save(update_fields=["quantity"])
    else:
        item = CartItem.objects.create(cart=cart, product=product, quantity=total)

    return Response(CartItemSerializer(item, context={"request": request}).data, status=201)


class CartItemDetail(generics.UpdateAPIView, generics.DestroyAPIView):
    """PATCH {"quantity": 3} changes the amount, DELETE removes the item."""

    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """Only your own cart items can be reached."""
        return CartItem.objects.filter(cart__user=self.request.user).select_related("product")

    def perform_update(self, serializer):
        """Check the stock before saving the new quantity."""
        check_stock(serializer.instance.product,
                    serializer.validated_data.get("quantity", serializer.instance.quantity))
        serializer.save(product=serializer.instance.product)  # the product cannot be swapped


# ---------- wishlist ----------
class WishlistView(generics.ListCreateAPIView):
    """GET my saved products. POST {"product_id": 1} saves one."""

    serializer_class = WishlistSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        """Mine only, newest first."""
        return (
            WishlistItem.objects.filter(user=self.request.user)
            .select_related("product__vendor", "product__category").order_by("-id")
        )

    def create(self, request, *args, **kwargs):
        """Saving twice is not an error."""
        product_id = str(request.data.get("product_id", ""))
        if not product_id.isdigit():
            raise ValidationError({"product_id": "Choose a product."})
        product = generics.get_object_or_404(Product, pk=product_id, is_active=True)
        item, _ = WishlistItem.objects.get_or_create(user=request.user, product=product)
        return Response(self.get_serializer(item).data, status=201)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def wishlist_remove(request, product_id):
    """DELETE /wishlist/<product id>/"""
    WishlistItem.objects.filter(user=request.user, product_id=product_id).delete()
    return Response(status=204)


# ---------- orders ----------
class OrderList(generics.ListAPIView):
    """My orders."""

    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None  # the frontend shows all orders on one page

    def get_queryset(self):
        """Only the logged-in customer's orders."""
        return orders_with_items().filter(customer=self.request.user).order_by("-id")


class OrderDetail(generics.RetrieveAPIView):
    """One of my orders (used by the tracking and invoice page)."""

    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """Somebody else's order gives 404."""
        return orders_with_items().filter(customer=self.request.user)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def checkout(request):
    """POST {"address", "phone", "payment_method"} turns the cart into an order.

    No money moves here. The vendor confirms first, then the customer pays.
    """
    address = str(request.data.get("address", "")).strip()[:255]
    phone = str(request.data.get("phone", "")).strip()[:20]
    method = request.data.get("payment_method", "paypal")
    if not address:
        raise ValidationError({"address": "Address is required."})
    if method not in [key for key, _ in Payment.METHOD_CHOICES]:
        raise ValidationError({"payment_method": "Choose PayPal or Cash on Delivery."})

    # atomic = if anything fails below, NOTHING is saved (no half-made orders)
    with transaction.atomic():
        cart_items = list(CartItem.objects.select_for_update().filter(cart__user=request.user))
        if not cart_items:
            raise ValidationError("Your cart is empty.")

        # lock the products so two customers cannot buy the last one together
        products = Product.objects.select_for_update().select_related("vendor").in_bulk(
            [item.product_id for item in cart_items]
        )

        order = Order.objects.create(customer=request.user, address=address, phone=phone)
        order_items, total = [], 0
        for item in cart_items:
            product = products[item.product_id]
            if not product.is_active or not product.vendor.is_approved:
                raise ValidationError(f"'{product.title}' is no longer for sale.")
            if product.stock < item.quantity:
                raise ValidationError(f"Only {product.stock} of '{product.title}' left.")

            product.stock -= item.quantity
            total += product.price * item.quantity  # prices come from the database
            order_items.append(OrderItem(
                order=order, product=product, vendor=product.vendor,
                quantity=item.quantity, price=product.price,
            ))

        OrderItem.objects.bulk_create(order_items)
        Product.objects.bulk_update(products.values(), ["stock"])
        order.total_amount = total
        order.save(update_fields=["total_amount"])
        Payment.objects.create(order=order, method=method, amount=total)
        CartItem.objects.filter(cart__user=request.user).delete()  # empty the cart

        # remember the delivery details for next time
        request.user.address = address
        request.user.phone = phone or request.user.phone
        request.user.save(update_fields=["address", "phone"])

    order = orders_with_items().get(pk=order.pk)
    emails.send_order_emails(order)  # sent after the order is safely saved
    return Response(OrderSerializer(order, context={"request": request}).data, status=201)


class PaymentList(generics.ListAPIView):
    """My payment history."""

    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """Mine only."""
        return Payment.objects.filter(order__customer=self.request.user).order_by("-id")


# ---------- PayPal ----------
def payable_order(request):
    """Find MY order from the request and make sure it may be paid now."""
    order_id = str(request.data.get("order", ""))
    if not order_id.isdigit():
        raise ValidationError({"order": "Choose an order."})
    order = generics.get_object_or_404(Order, pk=order_id, customer=request.user)
    if not order_rules.can_pay(order):
        if order.status == "pending":
            raise ValidationError("Please wait: the seller has not confirmed this order yet.")
        raise ValidationError("This order cannot be paid (it is already paid or cancelled).")
    return order


@api_view(["GET"])
@permission_classes([AllowAny])
def paypal_config(request):
    """The client id is public. The SECRET never leaves the server."""
    return Response({"client_id": settings.PAYPAL_CLIENT_ID})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def paypal_create(request):
    """POST {"order": 5} -> {"id": "<paypal order id>"}. Can be repeated after a failure."""
    order = payable_order(request)

    # the amount comes from OUR database, never from the browser
    amount_usd = float(order.total_amount) / settings.KES_PER_USD
    try:
        paypal_order_id = paypal.create_order(amount_usd, reference=order.id)
    except Exception:
        logger.exception("PayPal create failed")
        raise ValidationError("We could not reach PayPal. Please try again.")

    Payment.objects.update_or_create(
        order=order,
        defaults={"method": "paypal", "amount": order.total_amount,
                  "status": "pending", "transaction_id": paypal_order_id},
    )
    return Response({"id": paypal_order_id})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def paypal_capture(request):
    """POST {"order", "paypal_order_id"} after the buyer approved in the popup."""
    order = payable_order(request)
    paypal_order_id = str(request.data.get("paypal_order_id", ""))

    # it must be the PayPal order we made for THIS order, at its current price
    payment = order_rules.payment_of(order)
    if not payment or not paypal_order_id or payment.transaction_id != paypal_order_id:
        raise ValidationError("This payment is out of date. Please click Pay now again.")

    try:
        result = paypal.capture_order(paypal_order_id)
    except Exception:
        logger.exception("PayPal capture failed")
        raise ValidationError("PayPal could not complete the payment. Please try again.")

    unit = result["purchase_units"][0]
    if result["status"] != "COMPLETED" or unit["reference_id"] != str(order.id):
        Payment.objects.filter(order=order).update(status="failed")
        raise ValidationError("PayPal payment was not completed.")

    capture_id = unit["payments"]["captures"][0]["id"]  # searchable in the PayPal dashboard
    Payment.objects.filter(order=order).update(status="paid", transaction_id=capture_id)
    emails.send_payment_email(order, capture_id)
    return Response({"status": "paid", "transaction_id": capture_id})


# ---------- reviews ----------
class ReviewList(generics.ListCreateAPIView):
    """GET /reviews/?product=1. POST a review (only if you received the product)."""

    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    pagination_class = None

    def get_queryset(self):
        """Reviews of one product."""
        queryset = Review.objects.select_related("user").order_by("-id")
        product_id = str(self.request.query_params.get("product", ""))
        if product_id.isdigit():
            queryset = queryset.filter(product_id=product_id)
        return queryset

    def perform_create(self, serializer):
        """Verified buyers only, one review each."""
        product = serializer.validated_data["product"]
        bought = OrderItem.objects.filter(
            order__customer=self.request.user, product=product, status="delivered"
        )
        if not bought.exists():
            raise ValidationError("You can review a product after it has been delivered to you.")
        if Review.objects.filter(product=product, user=self.request.user).exists():
            raise ValidationError("You already reviewed this product.")
        serializer.save(user=self.request.user)
