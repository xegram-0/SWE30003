To set up and start the JavaScript server:

1. Install dependencies: npm install
2. Start the API and frontend server: npm start
3. Open http://127.0.0.1:8000/customer-login.html

The customer API and the manager API store prototype data in ../api_data.json.

The Prisma operations inherited from index_bu.js remain exported by index.js. If
you use those operations, initialize their SQLite schema with:

  npm run migrate
