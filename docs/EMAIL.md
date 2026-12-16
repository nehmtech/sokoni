# Email notifications

With no setup, every email is **printed in the backend terminal**. That is enough for learning.

## Send real emails with Gmail

1. Turn on 2-Step Verification for your Google account.
2. Create an App Password at <https://myaccount.google.com/apppasswords>.
3. Put it in `backend/.env` and restart `runserver`:

```
EMAIL_USER=you@gmail.com
EMAIL_PASSWORD=your-16-character-app-password
```

The demo accounts use `@example.com` addresses and are skipped when Gmail is set up. Register an account with your own address to receive mail.

## When an email is sent

| Template in `core/templates/emails/` | Sent when | To |
|---|---|---|
| `welcome.html` | someone registers | the new user |
| `order_placed.html` | checkout | the customer |
| `vendor_new_order.html` | checkout | each vendor in the order |
| `order_status.html` | the order's status changes | the customer |
| `payment_received.html` | PayPal payment succeeds | the customer |
| `password_reset.html` | "Forgot password" | the account's owner |

Each template is a complete HTML page with inline styles, because many email programs ignore style sheets. The code is in `core/emails.py`.

## Add your own

1. Copy a template and change the words.
2. Write a `send_..._email()` function in `core/emails.py`.
3. Call it where the event happens.
4. Add a test: Django collects test emails in `mail.outbox`.
