# SWE30003 Project Prototype

This project is a prototype for a SmartFM-style delivery system. It includes:

- a customer/client portal with registration, login, shipment creation, payment, order history, tracking, receipts, and profile/settings pages
- a manager/admin prototype that still uses the existing localStorage-backed flow
- a small JavaScript API server for the customer-facing view

## Project structure

- `Frontend/` — all HTML, CSS, and JavaScript for the prototype
- `Database/index.js` — Node.js server that serves the frontend and customer API
- `Database/prisma/schema.prisma` — optional Prisma/SQLite domain schema
- `api_data.json` — JSON storage created by the API server for customer accounts and orders

## How to run

1. Open a terminal in the project folder.
2. Install the backend dependencies and start the app:

   ```bash
   cd Database
   npm install
   npm start
   ```

3. Open the customer portal in your browser:

   ```text
   http://127.0.0.1:8000/customer-login.html
   ```

The same server also serves the frontend files, so you do not need a separate web server for the customer view.

## Demo accounts

Customer account:

- Username: `customer1`
- Password: `Customer@123`

Manager accounts from the existing prototype:

- Username: `manager1`
- Password: `Manager@123`
- Username: `bngoc`
- Password: `Ngoc@2025`

## What the customer API does

The customer-facing flow now uses API calls instead of only browser storage. It supports:

- customer registration
- customer login
- viewing and editing profile details
- changing password
- creating shipment requests (stored internally as orders)
- listing customer orders
- viewing order details
- making a payment
- generating a receipt view

## Notes

- The customer API stores data in `api_data.json`.
- If you want to reset the customer demo data, stop the server and delete `api_data.json`. It will be recreated automatically the next time the server starts.
- The manager/admin side still uses `Frontend/store.js` and browser localStorage. If you change the seed data there, clear localStorage in the browser to see the updated values.
- The customer-facing **Create order** page remains at `customer-order.html` so existing links, history, and receipt flows continue to work.
- Order creation includes route, cargo, service, live freight estimation, and automatic vehicle type/size matching using the manager fleet rules.
- The server records the order submission time automatically. Customers complete simulated card or cash payment separately on the payment page.

## Optional Prisma setup

The running customer prototype uses `api_data.json`; Prisma is not required for that flow. To initialize the separate SQLite schema used by the exported database helpers:

```bash
cd Database
cp .env.example .env
npm run migrate
```

## Customer pages

Some useful pages to open directly:

- `customer-login.html`
- `customer-register.html`
- `customer.html`
- `customer-order.html` — create a freight order
- `customer-payment.html` — pay for a submitted order
- `customer-history.html`
- `customer-order-details.html`
- `customer-profile.html`
- `customer-receipt.html`

## Development notes

- The API and static server are written in JavaScript using Node.js core modules.
- The frontend customer pages load `customer-api.js` to talk to the server.
- Shipment requests use the existing `/api/customer/orders` endpoints and order identifiers for compatibility with payment, history, tracking, and receipts.
- Customer cargo matching and manager vehicle setup share the same vehicle type, size, payload, and licence-class configuration in `Frontend/store.js`.
- The manager pages continue to use the existing frontend store logic.
