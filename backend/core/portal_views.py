"""
PORTAL API: what the Customer, Vendor and Admin dashboards call.

  /api/orders/<id>/cancel/, /api/auth/change-password/   customer tools
  /api/vendor/...         a vendor managing their own shop
  /api/admin-portal/...   an admin managing the whole marketplace

SECURITY: every view here either checks the role or only touches the
logged-in user's own rows.
"""
import logging
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, DecimalField, ExpressionWrapper, F, Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import orders as order_rules
from . import paypal
from .models import Category, Order, OrderItem, Payment, Product, User, Vendor
from .permissions import IsAdminRole
from .serializers import (
    AdminPaymentSerializer, AdminProductSerializer, AdminUserSerializer,
    AdminVendorSerializer, CategorySerializer, ChangePasswordSerializer,
    OrderSerializer, ProductSerializer, VendorOrderItemSerializer, VendorSerializer,
)
from .views import get_vendor, orders_with_items, products_with_rating

logger = logging.getLogger(__name__)

# price x quantity, calculated by the database
LINE_TOTAL = ExpressionWrapper(
    F("price") * F("quantity"), output_field=DecimalField(max_digits=14, decimal_places=2)
)
CHART_DAYS = 14


class DashboardPagination(PageNumberPagination):
    """Tables in the dashboards: 10 rows per page."""

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


def daily_series(queryset, date_field, value):
    """Totals per day for the last 14 days, for the charts.

    Days with no sales are included as 0, so the chart has no gaps:
        [{"label": "2026-12-01", "value": 1200.0}, ...]
    """
    today = timezone.localdate()
    first = today - timedelta(days=CHART_DAYS - 1)
    rows = (
        queryset.filter(**{f"{date_field}__date__gte": first})
        .annotate(day=TruncDate(date_field))
        .values("day")
        .annotate(total=Sum(value))
    )
    totals = {row["day"]: float(row["total"] or 0) for row in rows}
    days = [first + timedelta(days=n) for n in range(CHART_DAYS)]
    return [{"label": day.isoformat(), "value": totals.get(day, 0)} for day in days]


def count_by_status(queryset):
    """[{"label": "Processing", "value": 3}, ...] in the order of the order's life."""
    counts = dict(queryset.values_list("status").annotate(n=Count("id")))
    return [{"label": label, "value": counts.get(key, 0)} for key, label in Order.STATUS_CHOICES]


def top_products(items):
    """The five best sellers among these order items."""
    rows = (
        items.exclude(status="cancelled").values("product__title")
        .annotate(n=Sum("quantity")).order_by("-n")[:5]
    )
    return [{"label": row["product__title"] or "Removed product", "value": row["n"]} for row in rows]


# =====================================================================
#  CUSTOMER tools
# =====================================================================
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def cancel_order(request, pk):
    """POST /orders/<id>/cancel/ (your own order, before packing and before payment)."""
    order = get_object_or_404(orders_with_items(), pk=pk, customer=request.user)
    order_rules.cancel_by_customer(order)
    order = orders_with_items().get(pk=pk)
    return Response(OrderSerializer(order, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password(request):
    """POST {"old_password": "...", "new_password": "..."}"""
    serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    request.user.set_password(serializer.validated_data["new_password"])
    request.user.save()
    return Response({"detail": "Password changed."})


# =====================================================================
#  VENDOR portal
# =====================================================================
class VendorProfile(generics.RetrieveUpdateAPIView):
    """GET/PATCH /vendor/profile/ : my shop (works even before it is approved)."""

    serializer_class = VendorSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        """404 means "you have no shop yet"."""
        try:
            return self.request.user.vendor
        except Vendor.DoesNotExist:
            raise NotFound("You do not have a shop yet.")


class VendorProductList(generics.ListCreateAPIView):
    """GET/POST /vendor/products/ : my products, including hidden ones."""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = DashboardPagination
    filter_backends = [SearchFilter]
    search_fields = ["title"]

    def get_queryset(self):
        """Only my shop's products."""
        return products_with_rating().filter(vendor=get_vendor(self.request.user)).order_by("-id")

    def perform_create(self, serializer):
        """New products always belong to the logged-in vendor."""
        serializer.save(vendor=get_vendor(self.request.user))


class VendorProductDetail(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE /vendor/products/<id>/ : only MY products can be reached."""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """Filtering by vendor is what protects other shops."""
        return products_with_rating().filter(vendor=get_vendor(self.request.user))


class VendorSales(generics.ListAPIView):
    """GET /vendor/sales/?status=pending : the items customers ordered from me."""

    serializer_class = VendorOrderItemSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = DashboardPagination

    def get_queryset(self):
        """My items, newest first, optionally one status."""
        queryset = (
            OrderItem.objects.filter(vendor=get_vendor(self.request.user))
            .select_related("product", "vendor", "order__customer", "order__payment")
            .order_by("-id")
        )
        status = self.request.query_params.get("status")
        return queryset.filter(status=status) if status else queryset


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def vendor_update_sale(request, pk):
    """PATCH /vendor/sales/<item id>/ {"status": "confirmed"}

    confirmed -> processing -> shipped -> delivered, or cancelled.
    """
    vendor = get_vendor(request.user)
    item = get_object_or_404(OrderItem, pk=pk, vendor=vendor)
    order_rules.move_item(item, request.data.get("status"), actor="vendor")
    item = OrderItem.objects.select_related("order__customer", "order__payment").get(pk=pk)
    return Response(VendorOrderItemSerializer(item, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def vendor_stats(request):
    """GET /vendor/stats/ : numbers and chart data for the vendor's overview."""
    vendor = get_vendor(request.user)
    products = Product.objects.filter(vendor=vendor)
    items = OrderItem.objects.filter(vendor=vendor)

    # money counts only once it is really paid
    earned = items.exclude(status="cancelled").filter(order__payment__status="paid")
    recent = items.select_related("product", "vendor", "order__customer", "order__payment")

    return Response({
        "products": products.count(),
        "low_stock": products.filter(stock__lte=5, is_active=True).count(),
        "to_confirm": items.filter(status="pending").count(),
        "to_ship": items.filter(status__in=["confirmed", "processing"]).count(),
        "items_sold": earned.aggregate(n=Sum("quantity"))["n"] or 0,
        "revenue": earned.aggregate(total=Sum(LINE_TOTAL))["total"] or 0,
        "sales_by_day": daily_series(earned, "order__created_at", LINE_TOTAL),
        "by_status": count_by_status(items),
        "top_products": top_products(items),
        "recent_sales": VendorOrderItemSerializer(
            recent.order_by("-id")[:5], many=True, context={"request": request}
        ).data,
    })


# =====================================================================
#  ADMIN portal
# =====================================================================
class AdminOnly:
    """Mix-in: admin role required, 10 rows per page."""

    permission_classes = [IsAdminRole]
    pagination_class = DashboardPagination


@api_view(["GET"])
@permission_classes([IsAdminRole])
def admin_stats(request):
    """GET /admin-portal/stats/ : numbers and chart data for the admin overview."""
    paid = Payment.objects.filter(status="paid")
    recent = orders_with_items().order_by("-id")[:5]
    top_vendors = (
        OrderItem.objects.exclude(status="cancelled").filter(order__payment__status="paid")
        .values("vendor__shop_name").annotate(total=Sum(LINE_TOTAL)).order_by("-total")[:5]
    )
    return Response({
        "users": User.objects.count(),
        "customers": User.objects.filter(role="customer").count(),
        "vendors": Vendor.objects.filter(is_approved=True).count(),
        "pending_vendors": Vendor.objects.filter(is_approved=False).count(),
        "products": Product.objects.count(),
        "orders": Order.objects.count(),
        "pending_payments": Payment.objects.filter(status="pending").exclude(order__status="cancelled").count(),
        "refunds_due": paid.filter(method="paypal", order__status="cancelled").count(),
        "revenue": paid.aggregate(total=Sum("amount"))["total"] or 0,
        "sales_by_day": daily_series(paid, "order__created_at", "amount"),
        "by_status": count_by_status(Order.objects.all()),
        "top_vendors": [
            {"label": row["vendor__shop_name"] or "Removed shop", "value": float(row["total"])}
            for row in top_vendors
        ],
        "recent_orders": OrderSerializer(recent, many=True, context={"request": request}).data,
    })


class AdminUserList(AdminOnly, generics.ListAPIView):
    """GET /admin-portal/users/?search=&role="""

    serializer_class = AdminUserSerializer
    filter_backends = [SearchFilter]
    search_fields = ["username", "email", "first_name", "last_name"]

    def get_queryset(self):
        """Newest first, optionally one role."""
        queryset = User.objects.select_related("vendor").order_by("-id")
        role = self.request.query_params.get("role")
        return queryset.filter(role=role) if role else queryset


class AdminUserDetail(AdminOnly, generics.RetrieveUpdateAPIView):
    """PATCH /admin-portal/users/<id>/ {"role": "vendor"} or {"is_active": false}"""

    serializer_class = AdminUserSerializer
    queryset = User.objects.select_related("vendor")

    def perform_update(self, serializer):
        """Promote, demote or block, with safety rules."""
        user = serializer.instance
        new_role = serializer.validated_data.get("role", user.role)
        new_active = serializer.validated_data.get("is_active", user.is_active)

        if user.pk == self.request.user.pk and (new_role != user.role or not new_active):
            raise ValidationError("You cannot change your own role or block yourself.")
        if user.is_superuser and not self.request.user.is_superuser:
            raise PermissionDenied("Only a superuser can change a superuser.")

        old_role = user.role
        with transaction.atomic():
            user = serializer.save()

            if new_role == "vendor":  # a vendor needs an approved shop
                shop, _ = Vendor.objects.get_or_create(
                    user=user, defaults={"shop_name": f"{user.username}'s shop"}
                )
                if not shop.is_approved:
                    shop.is_approved = True
                    shop.save(update_fields=["is_approved"])
            elif old_role == "vendor":  # hides their products, deletes nothing
                Vendor.objects.filter(user=user).update(is_approved=False)

            # admins may use Django's own /admin/ site as well
            user.is_staff = new_role == "admin" or user.is_superuser
            user.save(update_fields=["is_staff"])


def vendors_with_counts():
    """Shops with the number of products each has."""
    return Vendor.objects.select_related("user").annotate(product_count=Count("product"))


class AdminVendorList(AdminOnly, generics.ListAPIView):
    """GET /admin-portal/vendors/?approved=false"""

    serializer_class = AdminVendorSerializer
    filter_backends = [SearchFilter]
    search_fields = ["shop_name", "user__username"]

    def get_queryset(self):
        """Waiting shops first."""
        queryset = vendors_with_counts().order_by("is_approved", "-id")
        approved = self.request.query_params.get("approved")
        if approved in ("true", "false"):
            queryset = queryset.filter(is_approved=approved == "true")
        return queryset


class AdminVendorDetail(AdminOnly, generics.RetrieveUpdateAPIView):
    """PATCH /admin-portal/vendors/<id>/ {"is_approved": true}"""

    serializer_class = AdminVendorSerializer

    def get_queryset(self):
        """All shops."""
        return vendors_with_counts()

    def perform_update(self, serializer):
        """Approving a shop makes its owner a vendor."""
        with transaction.atomic():
            vendor = serializer.save()
            if vendor.is_approved and vendor.user.role == "customer":
                vendor.user.role = "vendor"
                vendor.user.save(update_fields=["role"])


class AdminProductList(AdminOnly, generics.ListAPIView):
    """GET /admin-portal/products/?search="""

    serializer_class = AdminProductSerializer
    filter_backends = [SearchFilter]
    search_fields = ["title", "vendor__shop_name"]

    def get_queryset(self):
        """Every product, hidden ones included."""
        return products_with_rating().order_by("-id")


class AdminProductDetail(AdminOnly, generics.RetrieveUpdateDestroyAPIView):
    """PATCH {"is_active": false} hides a product, DELETE removes it."""

    serializer_class = AdminProductSerializer

    def get_queryset(self):
        """Every product."""
        return products_with_rating()


class AdminOrderList(AdminOnly, generics.ListAPIView):
    """GET /admin-portal/orders/?status=pending&search=5"""

    serializer_class = OrderSerializer

    def get_queryset(self):
        """Search by order number or customer name."""
        queryset = orders_with_items().order_by("-id")
        status = self.request.query_params.get("status")
        search = self.request.query_params.get("search", "").strip()
        if status:
            queryset = queryset.filter(status=status)
        if search:
            query = Q(customer__username__icontains=search)
            if search.isdigit():
                query |= Q(pk=int(search))
            queryset = queryset.filter(query)
        return queryset


@api_view(["PATCH"])
@permission_classes([IsAdminRole])
def admin_update_order(request, pk):
    """PATCH /admin-portal/orders/<id>/ {"status": "shipped"}"""
    order = get_object_or_404(Order, pk=pk)
    order_rules.move_whole_order(order, request.data.get("status"), actor="admin")
    order = orders_with_items().get(pk=pk)
    return Response(OrderSerializer(order, context={"request": request}).data)


class AdminPaymentList(AdminOnly, generics.ListAPIView):
    """GET /admin-portal/payments/?status=pending"""

    serializer_class = AdminPaymentSerializer

    def get_queryset(self):
        """Newest first, optionally one status."""
        queryset = Payment.objects.select_related("order__customer").order_by("-id")
        status = self.request.query_params.get("status")
        return queryset.filter(status=status) if status else queryset


class AdminPaymentDetail(AdminOnly, generics.RetrieveUpdateAPIView):
    """PATCH {"status": "paid"} : e.g. when cash was collected by hand."""

    serializer_class = AdminPaymentSerializer
    queryset = Payment.objects.select_related("order__customer")


@api_view(["POST"])
@permission_classes([IsAdminRole])
def admin_refund(request, pk):
    """POST /admin-portal/payments/<id>/refund/ : return the money of a cancelled order."""
    with transaction.atomic():
        payment = get_object_or_404(
            Payment.objects.select_for_update().select_related("order__customer"), pk=pk
        )
        if payment.method != "paypal" or payment.status != "paid":
            raise ValidationError("Only a paid PayPal payment can be refunded.")
        if payment.order.status != "cancelled":
            raise ValidationError("Cancel the order first, then refund it.")
        try:
            paypal.refund_capture(payment.transaction_id)
        except Exception:
            logger.exception("PayPal refund failed")
            raise ValidationError("PayPal did not accept the refund.")
        payment.status = "refunded"
        payment.save(update_fields=["status"])
    return Response(AdminPaymentSerializer(payment).data)


class AdminCategoryList(AdminOnly, generics.ListCreateAPIView):
    """All categories, and adding one."""

    serializer_class = CategorySerializer
    pagination_class = None
    queryset = Category.objects.order_by("name")


class AdminCategoryDetail(AdminOnly, generics.RetrieveUpdateDestroyAPIView):
    """Rename or delete a category."""

    serializer_class = CategorySerializer
    queryset = Category.objects.all()
