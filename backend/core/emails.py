"""
EMAIL: every notification the shop sends.

Each email is two things:
  1. an HTML file in core/templates/emails/
  2. a small function here that fills it in and sends it

No Gmail set up? Django prints the emails in the runserver terminal instead.
"""
import logging
import threading

from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.utils.html import strip_tags

logger = logging.getLogger(__name__)


def send_html_email(to, subject, template, context):
    """Fill an HTML template with data and email it to one person.

    A failed email must NEVER break registration or checkout, so errors are only logged.
    """
    # demo accounts use @example.com, which does not exist: do not try to send
    if not to or (to.endswith("@example.com") and settings.EMAIL_USER):
        return

    html = render_to_string(template, context)

    def deliver():
        """The slow part: talking to the mail server."""
        try:
            send_mail(subject, strip_tags(html), settings.DEFAULT_FROM_EMAIL, [to], html_message=html)
        except Exception:
            logger.exception("Could not send email to %s", to)

    if settings.EMAIL_IN_BACKGROUND:
        threading.Thread(target=deliver, daemon=True).start()  # the user does not wait
    else:
        deliver()  # tests use this, so they can inspect the outbox


def send_welcome_email(user):
    """Sent after registering."""
    send_html_email(user.email, "Welcome to Sokoni!", "emails/welcome.html", {"user": user})


def send_order_emails(order):
    """After checkout: one email to the customer and one to each vendor involved."""
    items = list(order.orderitem_set.select_related("product", "vendor__user"))
    send_html_email(
        order.customer.email,
        f"We got your order #{order.id}",
        "emails/order_placed.html",
        {"order": order, "items": items},
    )
    for vendor in {item.vendor for item in items if item.vendor}:
        send_html_email(
            vendor.user.email,
            f"Please confirm order #{order.id}",
            "emails/vendor_new_order.html",
            {
                "order": order,
                "vendor": vendor,
                "items": [item for item in items if item.vendor_id == vendor.id],
                "link": f"{settings.FRONTEND_URL}/vendor/orders",
            },
        )


def send_order_status_email(order):
    """Tell the customer their order moved (confirmed, processing, shipped, ...)."""
    messages = {
        "confirmed": "The seller confirmed your order. You can pay for it now.",
        "processing": "Your order is being packed.",
        "shipped": "Your order is on its way.",
        "delivered": "Your order was delivered. Enjoy, and leave a review!",
        "cancelled": "Your order was cancelled.",
    }
    if order.status not in messages:
        return
    send_html_email(
        order.customer.email,
        f"Order #{order.id}: {order.get_status_display()}",
        "emails/order_status.html",
        {
            "order": order,
            "message": messages[order.status],
            "link": f"{settings.FRONTEND_URL}/customer/orders",
        },
    )


def send_payment_email(order, transaction_id):
    """Receipt after a successful PayPal payment."""
    send_html_email(
        order.customer.email,
        f"Payment received for order #{order.id}",
        "emails/payment_received.html",
        {"order": order, "transaction_id": transaction_id},
    )


def send_password_reset_email(user, link):
    """The "forgot my password" link."""
    send_html_email(
        user.email, "Reset your Sokoni password", "emails/password_reset.html",
        {"user": user, "link": link},
    )
