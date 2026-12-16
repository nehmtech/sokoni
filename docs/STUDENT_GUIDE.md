# Student guide

Get the shop running with the [quick start](../README.md#quick-start), then follow this guide. You do not need to understand everything at once.

## Your first 30 minutes

1. Log in as `demo_customer`. Put something in the cart and check out, choosing **Cash on Delivery**.
2. Open a private window and log in as the vendor who sells that product. Confirm the order, then process, ship and deliver it.
3. Go back to the customer. Watch the order's steps, then review the product.
4. Log in as `demo_admin` and look at every page of the admin dashboard.

Emails appear in the backend terminal unless you [set up Gmail](EMAIL.md).

## The big picture

```
Browser (React, port 5173)  ──  JSON over HTTP  ──►  Django API (port 8000)  ──►  SQLite
```

The browser never touches the database. It asks the API, and the API decides what is allowed.

## Where things are

```
backend/
  config/settings.py      settings; secrets come from .env
  core/models.py          the database tables          <- read this first
  core/urls.py            which address runs which code
  core/views.py           shop, cart, checkout, payments
  core/portal_views.py    customer, vendor and admin dashboards
  core/serializers.py     turns database rows into JSON, and checks input
  core/orders.py          the rules for changing an order's status
  core/permissions.py     who is an admin
  core/paypal.py          talking to PayPal
  core/emails.py          sending email
  core/templates/emails/  what the emails look like
  core/tests.py           examples of how everything should behave

frontend/src/
  main.jsx                where React starts
  App.jsx                 which page shows for which address
  api.js                  every call to the backend
  portals.js              the three dashboards and their menus
  orderStatus.js          order steps and button labels
  context/                data shared by all pages (login, cart, wishlist, messages)
  components/             reusable pieces
  layouts/                the frame around pages
  pages/                  one file per screen
  index.css               colours, fonts, button styles
```

## Follow one click through the code

"Add to cart" touches every layer. Open each file and find the step.

1. `components/ProductCard.jsx`: the button calls `add()`.
2. `context/CartContext.jsx`: `add()` calls the API and updates the cart count.
3. `api.js`: `addToCart()` sends `POST /api/cart/add/` with your login token.
4. `backend/core/urls.py`: finds `add_to_cart`.
5. `backend/core/views.py`: checks the input and the stock, then saves a `CartItem`.
6. The reply is JSON. React redraws what changed.

Now trace **Checkout** and **Confirm order** yourself.

## Reading order

| Step | Read | You learn |
|---|---|---|
| 1 | `core/models.py` | tables and relationships |
| 2 | `core/urls.py`, `core/serializers.py`, the product views in `core/views.py` | how a REST API is built |
| 3 | `api.js`, `pages/ProductList.jsx`, `components/ProductCard.jsx` | fetching and showing data |
| 4 | `context/AuthContext.jsx`, `components/RoleRoute.jsx`, `core/permissions.py` | login and roles |
| 5 | `checkout` in `core/views.py`, then `core/orders.py` | transactions and business rules |
| 6 | `core/paypal.py`, `components/PayPalButton.jsx` | working with an outside service |
| 7 | `core/tests.py` | proving it works |

Look for comments marked `STUDENT:` along the way.

## Words you will meet

| Word | Meaning |
|---|---|
| Model | a Python class that becomes a database table |
| Migration | the file that applies a model change to the database |
| Serializer | converts objects to JSON and validates incoming data |
| Endpoint | one address of the API, such as `/api/products/` |
| Token | a secret string that proves who you are on each request |
| CORS | the browser rule about which websites may call your API |
| Component | a function that returns part of a screen |
| State | data a component remembers; changing it redraws the screen |
| Context | state shared with many components |
| Transaction | several database changes that all happen or none do |

## When something goes wrong

| You see | Try |
|---|---|
| "Cannot reach the server" | is `python manage.py runserver` still running? |
| `No module named ...` | activate the virtual environment, then `pip install -r requirements.txt` |
| PowerShell blocks `Activate.ps1` | run `Set-ExecutionPolicy -Scope Process RemoteSigned` first |
| `no such table` or `no such column` | `python manage.py migrate` |
| The shop is empty | `python manage.py seed_demo` |
| "Request was throttled" | too many login or signup attempts; wait a minute |
| PayPal button missing | see [PayPal](PAYPAL.md); the vendor must confirm the order first |
| A `.env` change does nothing | restart the server |

Read errors from the **top message down to the first line that names a file of this project**. Use the browser's developer tools (F12), Network tab, to see what the API really answered.

## Exercises

`npm run lint` prints some React warnings. They are not errors, and removing one (start with the `Date` warning in `Footer.jsx`) is a good first change.

Make a branch first: `git switch -c my-exercise`.

**Warm-up**
1. Change the colour of one dashboard (`index.css`).
2. Add a "New" label to products added in the last 7 days (`created_at`).
3. Add an "Oldest first" sort option (backend and frontend).

**Intermediate**

4. Let customers give a reason when cancelling, and show it to the vendor (model, migration, serializer, page, test).
5. Email a vendor when a product's stock reaches 3.
6. Let an admin download orders as a CSV file.
7. Allow a review to be edited by the person who wrote it, and nobody else.

**Stretch**

8. Discount codes, checked on the server.
9. Several pictures per product.
10. A PayPal webhook, so a payment is recorded even if the browser closes.

For each one: write the test first, make it fail, then make it pass.

## Known limits

- Login tokens are kept in `localStorage` and do not expire.
- There are no PayPal webhooks. If the connection drops during payment, check the PayPal dashboard.
- Only a whole cancelled order can be refunded; there are no partial refunds.
- Emails are sent in a background thread and are not retried.
- The exchange rate from KES to USD is a fixed setting.
- SQLite does not lock single rows, so the row locks in the code only take full effect on a database such as PostgreSQL.
- Running with `DEBUG=False` also needs a web server for static and uploaded files, which this project does not set up.

## Rules that will save you

- Never commit `.env` or any password or key.
- Never trust the browser: check permissions and prices on the server.
- Never use `float` for money.
- Commit small changes with a clear message.
