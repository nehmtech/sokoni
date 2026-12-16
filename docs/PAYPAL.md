# PayPal (sandbox)

The sandbox uses test money. **You do not need ngrok:** your computer calls PayPal, and PayPal never needs to call you.

## Set up

1. Sign in at <https://developer.paypal.com>.
2. Under **Apps & Credentials**, choose **Sandbox** and create an app.
3. Put its values in `backend/.env`:

```
PAYPAL_CLIENT_ID=your-client-id
PAYPAL_SECRET=your-secret
```

4. Restart `runserver`.
5. Under **Testing Tools > Sandbox Accounts**, note the email and password of a **Personal** account. Use it to pay in the popup.

## Try it

1. As the customer, check out with PayPal.
2. As the vendor, confirm the order.
3. As the customer, open the order and click **Pay now**, then log in with the sandbox Personal account.

## How it works

```
Browser                      Our server                         PayPal
  click Pay now ───────────► create (amount from database) ───► makes a PayPal order
  buyer approves in popup
  onApprove ───────────────► capture (checks the order id) ───► takes the money
                             payment = paid, email sent
```

| Part | File |
|---|---|
| Talks to PayPal | `backend/core/paypal.py` |
| Create and capture | `paypal_create`, `paypal_capture` in `backend/core/views.py` |
| Refund | `admin_refund` in `backend/core/portal_views.py` |
| The buttons | `frontend/src/components/PayPalButton.jsx` |

The secret stays on the server. The browser only receives the client id.

PayPal cannot charge in Kenyan shillings, so the total is converted to US dollars with `KES_PER_USD`.

## Refunds

An admin cancels the order, then clicks **Refund** on the Payments page.

## Card and mobile money

Other gateways are not connected. Add them to `Payment.METHOD_CHOICES` when you do.
