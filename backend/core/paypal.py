"""
PAYPAL: the only file that talks to PayPal's servers.

PayPal checkout in 3 steps:
  1. get_access_token()  -> log in to PayPal with our client id + secret
  2. create_order()      -> tell PayPal "this customer must pay X dollars"
  3. capture_order()     -> after the customer approves in the popup, take the money

Kept simple on purpose for teaching (no retries, no webhooks).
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



def create_order(amount_usd, reference):
    """Create a PayPal order and return its id (the popup needs this id)."""
    response = requests.post(
        f"{settings.PAYPAL_API_URL}/v2/checkout/orders",
        headers={"Authorization": f"Bearer {get_access_token()}"},
        json={
            "intent": "CAPTURE",
            "purchase_units": [{
                "reference_id": str(reference),  # our own order id, so we can match it later
                "amount": {"currency_code": "USD", "value": f"{amount_usd:.2f}"},
            }],
        },
        timeout=20,
    )
    response.raise_for_status()
    return response.json()["id"]


def capture_order(paypal_order_id):
    """Take the money for an order the customer approved. Returns PayPal's full reply."""
    response = requests.post(
        f"{settings.PAYPAL_API_URL}/v2/checkout/orders/{paypal_order_id}/capture",
        headers={"Authorization": f"Bearer {get_access_token()}"},
        json={},
        timeout=20,
    )
    response.raise_for_status()
    return response.json()
