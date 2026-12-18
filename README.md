# Sokoni

A multi-vendor online marketplace: many shops sell in one place. Built as a learning project.

- **Backend:** Django 6.1 and Django REST Framework (`backend/`)
- **Frontend:** React 19, Vite and Tailwind CSS 4 (`frontend/`)
- **Database:** SQLite (one file, nothing to install)
- **Payments:** PayPal sandbox (test money) and cash on delivery
- **Email:** HTML notifications through Gmail, or printed in your terminal

## What it does

| Who | Can |
|---|---|
| Visitor | browse, search, filter and sort products, read reviews |
| Customer | cart, wishlist, checkout, pay, track and cancel orders, print an invoice, review what arrived, reset a password |
| Vendor | manage products and pictures, confirm, process and ship orders, see sales charts |
| Admin | manage users and roles, approve shops, manage products, orders, payments, refunds and categories |

## Quick start

You need **Python 3.12 or newer**, **Node.js 22.12 or newer** and **Git**.

```bash
git clone https://github.com/nehmtech/sokoni.git
cd sokoni
```

### Terminal 1: backend

Windows (PowerShell):

```powershell
cd backend
python -m venv env
env\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

macOS or Linux:

```bash
cd backend
python3 -m venv env
source env/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

### Terminal 2: frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Keep both terminals running.

## Demo accounts

Created by `seed_demo`. They are public, so use them only on your own computer.

| Role | Username | Password |
|---|---|---|
| Customer | `demo_customer` | `Sokoni@Buyer1` |
| Vendor (Nairobi Tech Hub) | `demo_vendor` | `Sokoni@Vendor1` |
| Vendor (Rift Valley Crafts) | `demo_vendor2` | `Sokoni@Vendor1` |
| Admin | `demo_admin` | `Sokoni@Admin1` |

## How an order works

```
pending ──► confirmed ──► processing ──► shipped ──► delivered
(vendor      (customer      (vendor
 checks)      can pay)       packs)
```

1. The customer checks out. **No money moves yet.**
2. Each vendor confirms (or rejects) their own items.
3. The customer pays with PayPal. Cash orders are paid on delivery.
4. The vendor moves the items to processing, shipped, then delivered.

A rejected or cancelled item goes back into stock.

## Tests

```bash
cd backend
python manage.py test        # 35 tests, no internet needed
cd ../frontend
npm run lint
npm run build
```

## Documentation

| Read this | If you |
|---|---|
| [Student guide](docs/STUDENT_GUIDE.md) | are learning from this project (start here) |
| [API reference](docs/API.md) | need the list of addresses |
| [PayPal](docs/PAYPAL.md) | want online payments to work |
| [Email](docs/EMAIL.md) | want real emails to be sent |
| [Docker notes](dockernotes.md) | want to learn containers and deploy on Railway |

## This is not ready for real customers

It is built to be read and run on your own computer. Before real use it would need at least: a real database such as PostgreSQL, a web server for static and uploaded files, HTTPS, PayPal webhooks, expiring login tokens, a queue for emails and partial refunds. See "Known limits" in the [student guide](docs/STUDENT_GUIDE.md#known-limits).
