# API reference

All addresses start with `http://127.0.0.1:8000/api`. The code is in `backend/core/urls.py`.

Log in to get a token, then send it with each request:

```
Authorization: Token <your token>
```

"Public" needs no token. Lists that have pages return `{count, next, previous, results}`.

## Accounts

| Method and address | Who | Does |
|---|---|---|
| `POST /auth/register/` | public | create an account |
| `POST /auth/login/` | public | `{username, password}` returns `{token}` |
| `GET, PATCH /auth/me/` | logged in | my profile |
| `POST /auth/change-password/` | logged in | `{old_password, new_password}` |
| `POST /auth/password-reset/` | public | `{email}`, sends a link |
| `POST /auth/password-reset/confirm/` | public | set the new password |

## Shop

| Method and address | Who | Does |
|---|---|---|
| `GET /products/` | public | `search`, `category`, `min_price`, `max_price`, `in_stock`, `ordering`, `page` |
| `GET /products/<slug>/` | public | one product |
| `GET /categories/` | public | all categories |
| `GET /vendors/` | public | approved shops |
| `POST /vendors/` | logged in | apply to open a shop |
| `GET /reviews/?product=<id>` | public | reviews of a product |
| `POST /reviews/` | buyer | only after delivery, once |

## Cart and wishlist

| Method and address | Does |
|---|---|
| `GET /cart/` | my cart |
| `POST /cart/add/` | `{product_id, quantity}` |
| `PATCH, DELETE /cart/items/<id>/` | change quantity or remove |
| `GET, POST /wishlist/` | list or add `{product_id}` |
| `DELETE /wishlist/<product_id>/` | remove |

## Orders and payments

| Method and address | Does |
|---|---|
| `POST /orders/checkout/` | `{address, phone, payment_method}` |
| `GET /orders/`, `GET /orders/<id>/` | my orders |
| `POST /orders/<id>/cancel/` | cancel, if unpaid and not yet processing |
| `GET /payments/` | my payments |
| `GET /payments/paypal/config/` | the public client id |
| `POST /payments/paypal/create/` | `{order}` |
| `POST /payments/paypal/capture/` | `{order, paypal_order_id}` |

## Vendor

| Method and address | Does |
|---|---|
| `GET, PATCH /vendor/profile/` | my shop |
| `GET /vendor/stats/` | numbers for the charts |
| `GET, POST /vendor/products/` | my products |
| `GET, PATCH, DELETE /vendor/products/<id>/` | one of my products |
| `GET /vendor/sales/` | items ordered from me |
| `PATCH /vendor/sales/<item id>/` | `{status}` |

## Admin

All start with `/admin-portal/` and need the admin role.

| Method and address | Does |
|---|---|
| `GET stats/` | numbers for the charts |
| `GET users/`, `PATCH users/<id>/` | change `role` or `is_active` |
| `GET vendors/`, `PATCH vendors/<id>/` | approve a shop |
| `GET products/`, `PATCH, DELETE products/<id>/` | hide or delete |
| `GET orders/`, `PATCH orders/<id>/` | `{status}` for the whole order |
| `GET payments/`, `PATCH payments/<id>/` | correct a payment status |
| `POST payments/<id>/refund/` | refund a cancelled, paid PayPal order |
| `GET, POST categories/`, `PATCH, DELETE categories/<id>/` | categories |
