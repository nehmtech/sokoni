"""
PAYPAL: the only file that talks to PayPal's servers.

  1. get_access_token()  log in to PayPal with our client id + secret
  2. create_order()      "this customer must pay X dollars"
  3. capture_order()     after the customer approves in the popup, take the money
  4. refund_capture()    give the money back

No webhooks are used, so it works on localhost (no ngrok needed).
"""
import requests
from django.conf import settings


def get_access_token():
    """Swap our client id + secret for a short-lived access token."""
    response = requests.post(
        f"{settings.PAYPAL_API_URL}/v1/oauth2/token",
        auth=(settings.PAYPAL_CLIENT_ID, settings.PAYPAL_SECRET),
        data={"grant_type": "client_credentials"},
        timeout=20,
    )
    response.raise_for_status()  # stop with an error if PayPal said no
    return response.json()["access_token"]


def _post(path, body):
    """POST some JSON to PayPal with a fresh token and return the reply."""
    response = requests.post(
        f"{settings.PAYPAL_API_URL}{path}",
        headers={"Authorization": f"Bearer {get_access_token()}"},
        json=body,
        timeout=20,
    )
    response.raise_for_status()
    return response.json()


def create_order(amount_usd, reference):
    """Create a PayPal order and return its id (the popup needs this id)."""
    return _post("/v2/checkout/orders", {
        "intent": "CAPTURE",
        "purchase_units": [{
            "reference_id": str(reference),  # our own order id, so we can match it later
            "amount": {"currency_code": "USD", "value": f"{amount_usd:.2f}"},
        }],
    })["id"]


def capture_order(paypal_order_id):
    """Take the money for an order the customer approved. Returns PayPal's full reply."""
    return _post(f"/v2/checkout/orders/{paypal_order_id}/capture", {})


def refund_capture(capture_id):
    """Send the whole captured amount back to the buyer."""
    return _post(f"/v2/payments/captures/{capture_id}/refund", {})
