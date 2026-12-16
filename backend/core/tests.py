"""
AUTOMATED TESTS. Run them with:   python manage.py test

They check the RULES of the shop: who may do what, and what happens to orders.

STUDENT: each test is a tiny story: set things up, do something, check the result.
Read the test names first; together they describe how the system behaves.
PayPal is "mocked" (faked), so the tests need no internet and move no money.
"""
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APITestCase

from .models import Cart, CartItem, Order, OrderItem, Payment, Product, User, Vendor


# a fast (insecure) password hasher: it only makes the tests quicker
@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ShopTestCase(APITestCase):
    """Shared set-up: one admin, one customer and two shops with one product each."""

    def setUp(self):
        """Runs before EVERY test, on an empty database."""
        cache.clear()  # forget login-attempt counters
        self.admin = User.objects.create_user("boss", "boss@x.test", "pw123456", role="admin")
        self.customer = User.objects.create_user("buyer", "buyer@x.test", "pw123456")
        self.seller = User.objects.create_user("seller", "seller@x.test", "pw123456", role="vendor")
        self.shop = Vendor.objects.create(user=self.seller, shop_name="Shop A", is_approved=True)
        self.seller2 = User.objects.create_user("seller2", "s2@x.test", "pw123456", role="vendor")
        self.shop2 = Vendor.objects.create(user=self.seller2, shop_name="Shop B", is_approved=True)
        self.phone = Product.objects.create(vendor=self.shop, title="Phone", slug="phone", price=100, stock=10)
        self.shoes = Product.objects.create(vendor=self.shop2, title="Shoes", slug="shoes", price=50, stock=10)

    # ---------- helpers ----------
    def login(self, user):
        """Skip the password step: act as this user."""
        self.client.force_authenticate(user)

    def send(self, method, url, data=None):
        """Send JSON and return the response."""
        return getattr(self.client, method)(url, data, format="json")

    def place_order(self, *products, method="paypal"):
        """As the customer: put 2 of each product in the cart and check out."""
        self.login(self.customer)
        cart, _ = Cart.objects.get_or_create(user=self.customer)
        for product in products:
            CartItem.objects.create(cart=cart, product=product, quantity=2)
        response = self.send("post", "/api/orders/checkout/",
                             {"address": "Nairobi", "payment_method": method})
        self.assertEqual(response.status_code, 201, response.content)
        return Order.objects.get(pk=response.json()["id"])

    def move(self, user, item, status):
        """A vendor changes an item's status."""
        self.login(user)
        return self.send("patch", f"/api/vendor/sales/{item.id}/", {"status": status})

    def confirm(self, order):
        """Every vendor confirms their items."""
        for item in order.orderitem_set.select_related("vendor__user"):
            self.assertEqual(self.move(item.vendor.user, item, "confirmed").status_code, 200)

    def mark_paid(self, order):
        """Pretend PayPal took the money."""
        Payment.objects.filter(order=order).update(status="paid", transaction_id="CAPTURE-1")


class AccessTests(ShopTestCase):
    """Who may enter which portal."""

    def test_customer_cannot_use_admin_or_vendor_endpoints(self):
        self.login(self.customer)
        self.assertEqual(self.client.get("/api/admin-portal/stats/").status_code, 403)
        self.assertEqual(self.client.get("/api/vendor/products/").status_code, 403)

    def test_anonymous_gets_401(self):
        self.assertEqual(self.client.get("/api/admin-portal/stats/").status_code, 401)
        self.assertEqual(self.client.get("/api/vendor/stats/").status_code, 401)

    def test_admin_and_vendor_stats_include_chart_data(self):
        self.place_order(self.phone)
        self.login(self.admin)
        data = self.client.get("/api/admin-portal/stats/").json()
        self.assertEqual(len(data["sales_by_day"]), 14)
        self.assertEqual(data["by_status"][0], {"label": "Awaiting confirmation", "value": 1})
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/vendor/stats/").json()["to_confirm"], 1)


class RoleTests(ShopTestCase):
    """Promoting, demoting and blocking users."""

    def url(self, user):
        """The address of one user in the admin API."""
        return f"/api/admin-portal/users/{user.id}/"

    def test_promote_customer_to_vendor_creates_approved_shop(self):
        self.login(self.admin)
        self.assertEqual(self.send("patch", self.url(self.customer), {"role": "vendor"}).status_code, 200)
        self.assertTrue(Vendor.objects.get(user=self.customer).is_approved)

    def test_promote_to_admin_gives_staff_access(self):
        self.login(self.admin)
        self.send("patch", self.url(self.customer), {"role": "admin"})
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.is_staff)

    def test_demoting_a_vendor_hides_their_shop(self):
        self.login(self.admin)
        self.send("patch", self.url(self.seller), {"role": "customer"})
        self.shop.refresh_from_db()
        self.assertFalse(self.shop.is_approved)

    def test_admin_cannot_demote_or_block_themselves(self):
        self.login(self.admin)
        self.assertEqual(self.send("patch", self.url(self.admin), {"role": "customer"}).status_code, 400)
        self.assertEqual(self.send("patch", self.url(self.admin), {"is_active": False}).status_code, 400)

    def test_blocked_user_cannot_log_in(self):
        self.login(self.admin)
        self.send("patch", self.url(self.customer), {"is_active": False})
        self.client.force_authenticate(None)
        response = self.send("post", "/api/auth/login/", {"username": "buyer", "password": "pw123456"})
        self.assertEqual(response.status_code, 400)

    def test_approving_a_shop_makes_owner_a_vendor(self):
        applicant = User.objects.create_user("applicant", "a@x.test", "pw123456")
        shop = Vendor.objects.create(user=applicant, shop_name="New shop")
        self.login(self.admin)
        self.send("patch", f"/api/admin-portal/vendors/{shop.id}/", {"is_approved": True})
        applicant.refresh_from_db()
        self.assertEqual(applicant.role, "vendor")


class AccountTests(ShopTestCase):
    """Registering, passwords and login limits."""

    def test_emails_must_be_unique(self):
        response = self.send("post", "/api/auth/register/",
                             {"username": "copy", "email": "BUYER@x.test", "password": "Long-pass-91"})
        self.assertEqual(response.status_code, 400)

    def test_password_reset(self):
        response = self.send("post", "/api/auth/password-reset/", {"email": "buyer@x.test"})
        self.assertEqual(response.status_code, 200)
        self.assertIn("reset-password?uid=", mail.outbox[0].body + mail.outbox[0].alternatives[0][0])

        data = {
            "uid": urlsafe_base64_encode(force_bytes(self.customer.pk)),
            "token": default_token_generator.make_token(self.customer),
            "password": "Brand-new-pw-91",
        }
        self.assertEqual(self.send("post", "/api/auth/password-reset/confirm/", data).status_code, 200)
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.check_password("Brand-new-pw-91"))
        # the same link cannot be used twice
        self.assertEqual(self.send("post", "/api/auth/password-reset/confirm/", data).status_code, 400)

    def test_password_reset_does_not_reveal_who_has_an_account(self):
        response = self.send("post", "/api/auth/password-reset/", {"email": "nobody@x.test"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_change_password(self):
        self.login(self.customer)
        url = "/api/auth/change-password/"
        bad = self.send("post", url, {"old_password": "nope", "new_password": "Brand-new-pw-91"})
        self.assertEqual(bad.status_code, 400)
        good = self.send("post", url, {"old_password": "pw123456", "new_password": "Brand-new-pw-91"})
        self.assertEqual(good.status_code, 200, good.content)

    def test_too_many_login_attempts_are_blocked(self):
        codes = [self.send("post", "/api/auth/login/", {"username": "buyer", "password": "x"}).status_code
                 for _ in range(16)]
        self.assertEqual(codes[-1], 429)


class ProductTests(ShopTestCase):
    """Vendor products and the shop's filters."""

    def test_vendor_sees_only_own_products(self):
        self.login(self.seller)
        titles = [p["title"] for p in self.client.get("/api/vendor/products/").json()["results"]]
        self.assertEqual(titles, ["Phone"])

    def test_vendor_cannot_edit_someone_elses_product(self):
        self.login(self.seller)
        response = self.send("patch", f"/api/vendor/products/{self.shoes.id}/", {"price": "1"})
        self.assertEqual(response.status_code, 404)

    def test_slug_is_automatic_and_price_must_be_positive(self):
        self.login(self.seller)
        ok = self.send("post", "/api/vendor/products/", {"title": "Phone", "price": "20", "stock": 1})
        self.assertEqual(ok.json()["slug"], "phone-2")
        free = self.send("post", "/api/vendor/products/", {"title": "Free", "price": "0", "stock": 1})
        self.assertEqual(free.status_code, 400)

    def test_filter_and_sort(self):
        cheap_first = self.client.get("/api/products/?ordering=price").json()["results"]
        self.assertEqual([p["title"] for p in cheap_first], ["Shoes", "Phone"])
        expensive = self.client.get("/api/products/?min_price=80").json()["results"]
        self.assertEqual([p["title"] for p in expensive], ["Phone"])
        self.assertEqual(self.client.get("/api/products/?min_price=abc").status_code, 200)


class CartAndWishlistTests(ShopTestCase):
    """Changing quantities and saving favourites."""

    def test_change_quantity_within_stock(self):
        self.login(self.customer)
        item = self.send("post", "/api/cart/add/", {"product_id": self.phone.id}).json()
        url = f"/api/cart/items/{item['id']}/"
        self.assertEqual(self.send("patch", url, {"quantity": 3}).json()["quantity"], 3)
        self.assertEqual(self.send("patch", url, {"quantity": 99}).status_code, 400)
        self.assertEqual(self.send("patch", url, {"quantity": 0}).status_code, 400)

    def test_wishlist(self):
        self.login(self.customer)
        for _ in range(2):  # saving twice keeps one
            self.send("post", "/api/wishlist/", {"product_id": self.phone.id})
        self.assertEqual(len(self.client.get("/api/wishlist/").json()), 1)
        self.client.delete(f"/api/wishlist/{self.phone.id}/")
        self.assertEqual(self.client.get("/api/wishlist/").json(), [])


class OrderFlowTests(ShopTestCase):
    """The life of an order: confirm, pay, process, ship, deliver."""

    def test_new_order_waits_for_the_vendor_and_emails_both(self):
        order = self.place_order(self.phone)
        self.assertEqual(order.status, "pending")
        self.assertEqual(len(mail.outbox), 2)  # customer + vendor
        data = self.client.get(f"/api/orders/{order.id}/").json()
        self.assertFalse(data["can_pay"])
        self.assertTrue(data["can_cancel"])

    def test_customer_cannot_pay_before_confirmation(self):
        order = self.place_order(self.phone)
        response = self.send("post", "/api/payments/paypal/create/", {"order": order.id})
        self.assertEqual(response.status_code, 400)
        self.assertIn("not confirmed", str(response.json()))

    def test_order_is_confirmed_only_when_every_vendor_confirms(self):
        order = self.place_order(self.phone, self.shoes)
        self.move(self.seller, order.orderitem_set.get(vendor=self.shop), "confirmed")
        order.refresh_from_db()
        self.assertEqual(order.status, "pending")
        with self.captureOnCommitCallbacks(execute=True):
            self.move(self.seller2, order.orderitem_set.get(vendor=self.shop2), "confirmed")
        order.refresh_from_db()
        self.assertEqual(order.status, "confirmed")
        self.assertIn("Confirmed", mail.outbox[-1].subject)  # "you can pay now"

    def test_full_paypal_journey(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        item = order.orderitem_set.get()
        # not paid yet: the vendor may not start packing
        self.assertEqual(self.move(self.seller, item, "processing").status_code, 400)
        self.mark_paid(order)
        for status in ("processing", "shipped", "delivered"):
            self.assertEqual(self.move(self.seller, item, status).status_code, 200, status)
            order.refresh_from_db()
            self.assertEqual(order.status, status)

    def test_cash_is_paid_on_delivery(self):
        order = self.place_order(self.phone, method="cash")
        self.confirm(order)
        item = order.orderitem_set.get()
        for status in ("processing", "shipped", "delivered"):
            self.move(self.seller, item, status)
        self.assertEqual(Payment.objects.get(order=order).status, "paid")

    def test_cannot_skip_steps(self):
        order = self.place_order(self.phone)
        self.assertEqual(self.move(self.seller, order.orderitem_set.get(), "shipped").status_code, 400)

    def test_vendor_cannot_touch_another_vendors_item(self):
        order = self.place_order(self.shoes)
        self.assertEqual(self.move(self.seller, order.orderitem_set.get(), "confirmed").status_code, 404)

    def test_rejected_item_is_removed_from_the_total_and_restocked(self):
        order = self.place_order(self.phone, self.shoes)  # 200 + 100
        self.move(self.seller, order.orderitem_set.get(vendor=self.shop), "cancelled")
        self.move(self.seller2, order.orderitem_set.get(vendor=self.shop2), "confirmed")
        order.refresh_from_db()
        self.phone.refresh_from_db()
        self.assertEqual(order.status, "confirmed")
        self.assertEqual(order.total_amount, Decimal("100"))
        self.assertEqual(Payment.objects.get(order=order).amount, Decimal("100"))
        self.assertEqual(self.phone.stock, 10)

    def test_customer_cancel_restores_stock(self):
        order = self.place_order(self.phone)
        self.login(self.customer)
        self.assertEqual(self.client.post(f"/api/orders/{order.id}/cancel/").status_code, 200)
        self.phone.refresh_from_db()
        self.assertEqual(self.phone.stock, 10)

    def test_paid_orders_cannot_be_cancelled_by_customer_or_vendor(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        self.mark_paid(order)
        self.assertEqual(self.move(self.seller, order.orderitem_set.get(), "cancelled").status_code, 400)
        self.login(self.customer)
        self.assertEqual(self.client.post(f"/api/orders/{order.id}/cancel/").status_code, 400)

    def test_admin_can_cancel_and_refund_a_paid_order(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        self.mark_paid(order)
        self.login(self.admin)
        self.send("patch", f"/api/admin-portal/orders/{order.id}/", {"status": "cancelled"})
        payment = Payment.objects.get(order=order)
        with patch("core.paypal.refund_capture") as refund:
            response = self.client.post(f"/api/admin-portal/payments/{payment.id}/refund/")
        self.assertEqual(response.status_code, 200, response.content)
        refund.assert_called_once_with("CAPTURE-1")
        payment.refresh_from_db()
        self.assertEqual(payment.status, "refunded")


class PayPalTests(ShopTestCase):
    """Paying, paying again, and refusing tricks. PayPal itself is faked."""

    def start_payment(self, order, paypal_id="PAYPAL-1"):
        """Click "Pay now", with PayPal faked."""
        self.login(self.customer)
        with patch("core.paypal.create_order", return_value=paypal_id):
            return self.send("post", "/api/payments/paypal/create/", {"order": order.id})

    def reply(self, order):
        """What PayPal answers after a successful capture."""
        return {"status": "COMPLETED", "purchase_units": [{
            "reference_id": str(order.id), "payments": {"captures": [{"id": "CAPTURE-9"}]}}]}

    def test_pay_now_can_be_retried(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        self.assertEqual(self.start_payment(order).status_code, 200)
        self.assertEqual(self.start_payment(order, "PAYPAL-2").status_code, 200)
        self.assertEqual(Payment.objects.filter(order=order).count(), 1)

    def test_capture_marks_paid_and_sends_receipt(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        self.start_payment(order)
        with patch("core.paypal.capture_order", return_value=self.reply(order)):
            response = self.send("post", "/api/payments/paypal/capture/",
                                 {"order": order.id, "paypal_order_id": "PAYPAL-1"})
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(Payment.objects.get(order=order).status, "paid")
        self.assertIn("Payment received", mail.outbox[-1].subject)

    def test_cannot_capture_a_paypal_order_we_did_not_create(self):
        order = self.place_order(self.phone)
        self.confirm(order)
        self.start_payment(order)
        with patch("core.paypal.capture_order") as capture:
            response = self.send("post", "/api/payments/paypal/capture/",
                                 {"order": order.id, "paypal_order_id": "SOMEONE-ELSES"})
        self.assertEqual(response.status_code, 400)
        capture.assert_not_called()


class ReviewTests(ShopTestCase):
    """Only buyers who received the product may review it."""

    def test_only_verified_buyers(self):
        self.login(self.customer)
        data = {"product": self.phone.id, "rating": 5, "comment": "Nice"}
        self.assertEqual(self.send("post", "/api/reviews/", data).status_code, 400)

        order = self.place_order(self.phone)
        OrderItem.objects.filter(order=order).update(status="delivered")
        self.assertEqual(self.send("post", "/api/reviews/", data).status_code, 201)
        self.assertEqual(self.send("post", "/api/reviews/", data).status_code, 400)  # once only
        self.assertEqual(self.client.get("/api/products/phone/").json()["avg_rating"], 5.0)
