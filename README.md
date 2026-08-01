# SWE30003 Project Prototype

This project is a prototype for a SmartFM-style delivery system. It includes:

- a customer/client portal with registration, login, order creation, payment, order history, tracking, receipt, and profile/settings pages
- a manager/admin prototype that still uses the existing localStorage-backed flow
- a small JavaScript API server for the customer-facing view

## Project structure

- `Frontend/` — all HTML, CSS, and JavaScript for the prototype
- `Backend/index.js` — Node.js server that serves the frontend and customer API
- `api_data.json` — JSON storage created by the API server for customer accounts and orders

## How to run

1. Open a terminal in the project folder.
2. Install the backend dependencies and start the app:

   ```bash
   cd Backend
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
- creating orders
- listing customer orders
- viewing order details
- making a payment
- generating a receipt view

## Notes

- The customer API stores data in `api_data.json`.
- If you want to reset the customer demo data, stop the server and delete `api_data.json`. It will be recreated automatically the next time the server starts.
- The manager/admin side still uses `Frontend/store.js` and browser localStorage. If you change the seed data there, clear localStorage in the browser to see the updated values.

## Customer pages

Some useful pages to open directly:

- `customer-login.html`
- `customer-register.html`
- `customer.html`
- `customer-order.html`
- `customer-payment.html`
- `customer-history.html`
- `customer-order-details.html`
- `customer-profile.html`
- `customer-receipt.html`

## Development notes

- The API and static server are written in JavaScript using Node.js core modules.
- The frontend customer pages load `customer-api.js` to talk to the server.
- The manager pages continue to use the existing frontend store logic.
