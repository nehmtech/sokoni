"""
ORDER RULES: the only place where an order or item changes status.

STUDENT: this is the "business logic" of the shop. Views stay short because the
rules live here, and customers, vendors and admins all obey the same ones.

    pending ──► confirmed ──► processing ──► shipped ──► delivered
       │            │              │            │
       └────────────┴──────────────┴────────────┴──► cancelled   (stock goes back)

  pending     the customer placed the order; the vendor must check they can supply it
  confirmed   the vendor said yes; NOW the customer can pay
  processing  the vendor is packing (PayPal orders must be paid first)
  shipped     on the way
  delivered   done (cash on delivery becomes "paid" here)

This is called a "state machine". Sketch it on paper before reading the code below.
"""
from django.db import transaction
from django.db.models import F, Sum
from rest_framework.exceptions import ValidationError

from . import emails
from .models import Order, OrderItem, Payment, Product

# the normal path, in order. Used to find the "least advanced" item.
STAGES = ["pending", "confirmed", "processing", "shipped", "delivered"]

# from this status you may move ONLY to these statuses
ALLOWED_MOVES = {
    "pending": {"confirmed", "cancelled"},
    "confirmed": {"processing", "cancelled"},
    "processing": {"shipped", "cancelled"},
    "shipped": {"delivered", "cancelled"},
    "delivered": set(),
    "cancelled": set(),
}


def payment_of(order):
    """The order's Payment, or None. Always read fresh from the database."""
    return Payment.objects.filter(order=order).first()


def can_pay(order):
    """May the customer pay online right now?

    Only after the vendor confirmed. A cash order may still switch to PayPal
    while it is being packed.
    """
    payment = getattr(order, "payment", None)
    if payment and payment.status in ("paid", "refunded"):
        return False
    if payment and payment.method == "cash":
        return order.status in ("confirmed", "processing")
    return order.status == "confirmed"


def can_cancel(order):
    """May the customer cancel? Only while unpaid and before packing starts."""
    payment = getattr(order, "payment", None)
    if payment and payment.status in ("paid", "refunded"):
        return False
    active = [item.status for item in order.orderitem_set.all() if item.status != "cancelled"]
    return bool(active) and all(status in ("pending", "confirmed") for status in active)


def refresh_order(order):
    """Recalculate an order after one of its items changed.

    1. status = the LEAST advanced item that is not cancelled
    2. total  = only the items that are not cancelled (if not paid yet)
    3. cash orders become "paid" when delivered
    4. email the customer if the status changed
    """
    old_status = order.status
    statuses = list(order.orderitem_set.values_list("status", flat=True))
    active = [s for s in statuses if s != "cancelled"]
    order.status = min(active, key=STAGES.index) if active else "cancelled"

    payment = payment_of(order)
    if active and (payment is None or payment.status in ("pending", "failed")):
        total = order.orderitem_set.exclude(status="cancelled").aggregate(
            total=Sum(F("price") * F("quantity"))
        )["total"]
        if total != order.total_amount:
            order.total_amount = total
            if payment:
                # the price changed: any half-finished PayPal popup is now out of date
                payment.amount = total
                payment.transaction_id = ""
                payment.save(update_fields=["amount", "transaction_id"])

    order.save(update_fields=["status", "total_amount"])

    if order.status == "delivered" and payment and payment.method == "cash" and payment.status == "pending":
        payment.status = "paid"
        payment.save(update_fields=["status"])

    if order.status != old_status:
        # on_commit = send only if the database change is really saved
        transaction.on_commit(lambda: emails.send_order_status_email(order))


def move_item(item, new_status, actor="vendor"):
    """Change ONE item's status, checking every rule.

    `actor` is who is asking: "vendor", "admin" or "customer".
    """
    with transaction.atomic():
        # lock the order so two people cannot change it at the same moment
        order = Order.objects.select_for_update().get(pk=item.order_id)
        item = OrderItem.objects.get(pk=item.pk)
        payment = payment_of(order)

        if new_status not in ALLOWED_MOVES.get(item.status, set()):
            raise ValidationError(f"An item that is '{item.status}' cannot become '{new_status}'.")

        paid = bool(payment and payment.status == "paid")
        cash = bool(payment and payment.method == "cash")
        if new_status in ("processing", "shipped") and not (paid or cash):
            raise ValidationError("The customer has not paid for this order yet.")
        if new_status == "cancelled" and paid and actor != "admin":
            raise ValidationError("This order is already paid. Only an admin can cancel it.")

        item.status = new_status
        item.save(update_fields=["status"])

        if new_status == "cancelled" and item.product_id:
            # put the goods back on the shelf (F() avoids losing concurrent updates)
            Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)

        refresh_order(order)


def move_whole_order(order, new_status, actor="admin"):
    """Move every item that is allowed to go to `new_status` (all or nothing)."""
    moved = 0
    with transaction.atomic():
        for item in OrderItem.objects.filter(order=order):
            if new_status in ALLOWED_MOVES.get(item.status, set()):
                move_item(item, new_status, actor)
                moved += 1
        if moved == 0:
            raise ValidationError(f"No item in this order can become '{new_status}'.")


def cancel_by_customer(order):
    """The customer's "Cancel order" button."""
    if not can_cancel(order):
        raise ValidationError("This order can no longer be cancelled. Please contact support.")
    move_whole_order(order, "cancelled", actor="customer")
