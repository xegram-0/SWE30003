"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const REPOSITORY_ROOT = path.resolve(__dirname, "..");
const FRONTEND_DIR = path.join(REPOSITORY_ROOT, "Frontend");
const DATA_FILE = path.resolve(
  process.env.SMARTFM_DATA_FILE || path.join(REPOSITORY_ROOT, "api_data.json"),
);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 1024 * 1024;

const sessions = new Map();
let prismaClient = null;

/*
 * Keep the Prisma operations from index_bu.js available without making Prisma
 * a requirement for starting the prototype HTTP server. The client is created
 * only when one of those operations is called.
 */
function getPrismaClient() {
  if (!prismaClient) {
    require("dotenv").config({ path: path.join(__dirname, ".env") });
    const { PrismaClient } = require("@prisma/client");
    const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
    const adapter = new PrismaBetterSqlite3({
      url: process.env.DATABASE_URL || "file:./prisma/dev.db",
    });
    prismaClient = new PrismaClient({ adapter });
  }
  return prismaClient;
}

const prisma = new Proxy(
  {},
  {
    get(_target, property) {
      return getPrismaClient()[property];
    },
  },
);

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomInt(1000, 10000)}`;
}

function defaultData() {
  return {
    customers: [
      {
        id: "CU-3001",
        name: "Customer One",
        role: "Customer",
        email: "customer1@smartfm.test",
        phone: "0900 000 001",
        username: "customer1",
        password: "Customer@123",
        failedAttempts: 0,
        locked: false,
        preferences: {
          emailNotifications: true,
          smsNotifications: true,
          receiptCopies: true,
        },
      },
    ],
    orders: [],
    managers: [
      {
        id: "OM-1001",
        name: "Le Minh Anh",
        role: "OrderManager",
        username: "manager1",
        password: "Manager@123",
        failedAttempts: 0,
        locked: false
      },
      {
        id: "OM-1002",
        name: "Tran Bao Ngoc",
        role: "OrderManager",
        username: "bngoc",
        password: "Ngoc@2025",
        failedAttempts: 0,
        locked: false
      }
    ],
    drivers: [
      {
        id: "DR-2001",
        name: "Pham Van Hung",
        phone: "0938 112 004",
        licenseClass: "C1",
        licenseNumber: "790123456789",
        licenseExpiry: "2027-08-01",
        branch: "Bien Hoa Branch",
        status: "Assigned",
        assignedVehicle: "51C-889.21"
      },
      {
        id: "DR-2002",
        name: "Nguyen Thi Lan",
        phone: "0977 442 019",
        licenseClass: "C",
        licenseNumber: "790987654321",
        licenseExpiry: "2026-01-15",
        branch: "District 7 Branch",
        status: "Available",
        assignedVehicle: null
      }
    ],
    vehicles: [
      {
        plate: "51C-889.21",
        type: "Refrigerated Truck",
        size: "Medium",
        manufacturer: "Hino",
        capacityTon: 5,
        branch: "District 7 Branch",
        status: "Assigned",
        assignedDriver: "DR-2001"
      },
      {
        plate: "60A-102.55",
        type: "Cargo Van",
        size: "Medium",
        manufacturer: "Ford",
        capacityTon: 1.5,
        branch: "Bien Hoa Branch",
        status: "Available",
        assignedDriver: null
      },
      {
        plate: "51D-334.09",
        type: "Flatbed Truck",
        size: "Medium",
        manufacturer: "Isuzu",
        capacityTon: 8,
        branch: "Bien Hoa Branch",
        status: "Maintenance",
        assignedDriver: null
      }
    ],
  };
}

function ensureDefaults(data) {
  if (!Array.isArray(data.customers)) data.customers = [];
  if (!Array.isArray(data.orders)) data.orders = [];
  if (!Array.isArray(data.managers)) data.managers = [];
  if (!Array.isArray(data.drivers)) data.drivers = [];
  if (!Array.isArray(data.vehicles)) data.vehicles = [];

  for (const customer of data.customers) {
    customer.preferences ??= {
      emailNotifications: true,
      smsNotifications: true,
      receiptCopies: true,
    };
  }
  return data;
}

function saveData(data) {
  const temporaryFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(temporaryFile, DATA_FILE);
}

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    const data = defaultData();
    saveData(data);
    return data;
  }
  return ensureDefaults(JSON.parse(fs.readFileSync(DATA_FILE, "utf8")));
}

function publicCustomer(customer) {
  return {
    id: customer.id,
    name: customer.name,
    role: customer.role || "Customer",
    email: customer.email || "",
    phone: customer.phone || "",
    username: customer.username || "",
    preferences: { ...(customer.preferences || {}) },
  };
}

function issueToken(customerId) {
  const token = crypto.randomBytes(24).toString("base64url");
  sessions.set(token, {
    customerId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function bearerToken(request) {
  const authorization = request.headers.authorization || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : null;
}

function sessionCustomer(request, data) {
  const token = bearerToken(request);
  const session = token ? sessions.get(token) : null;
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }

  return data.customers.find((customer) => customer.id === session.customerId) || null;
}

function sendJson(response, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  });
  response.end(body);
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("request-too-large"), { statusCode: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_error) {
        reject(Object.assign(new Error("invalid-json"), { statusCode: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function createCustomerOrderRecord(customer, payload) {
  const submittedAt = nowIso();
  return {
    id: makeId("OR"),
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone || "",
    customerEmail: customer.email || "",
    pickupName: String(payload.pickupName || "").trim(),
    pickupPhone: String(payload.pickupPhone || "").trim(),
    pickupCompany: String(payload.pickupCompany || "").trim(),
    pickupStreet: String(payload.pickupStreet || "").trim(),
    pickupCity: String(payload.pickupCity || "").trim(),
    // Keep pickupDate populated for older payment/receipt views, but derive it
    // from the server-controlled submission timestamp rather than customer input.
    pickupDate: submittedAt.slice(0, 10),
    pickupAddress: String(payload.pickupAddress || "").trim(),
    deliveryName: String(payload.deliveryName || "").trim(),
    deliveryPhone: String(payload.deliveryPhone || "").trim(),
    deliveryCompany: String(payload.deliveryCompany || "").trim(),
    deliveryStreet: String(payload.deliveryStreet || "").trim(),
    deliveryCity: String(payload.deliveryCity || "").trim(),
    deliveryAddress: String(payload.deliveryAddress || "").trim(),
    packageType: String(payload.packageType || ""),
    packageDescription: String(payload.packageDescription || "").trim(),
    handlingUnit: String(payload.handlingUnit || "").trim(),
    units: Math.max(1, Math.trunc(Number(payload.units) || 1)),
    weightKg: Number(payload.weightKg),
    cargoCondition: String(payload.cargoCondition || "Ambient"),
    vehicleType: String(payload.vehicleType || "").trim(),
    vehicleSize: String(payload.vehicleSize || "").trim(),
    vehicleCapacityKg: Number(payload.vehicleCapacityKg || 0),
    requiredLicenseClasses: Array.isArray(payload.requiredLicenseClasses)
      ? payload.requiredLicenseClasses.map(String)
      : [],
    serviceType: String(payload.serviceType || ""),
    paymentMethod: String(payload.paymentMethod || "Cash"),
    notes: String(payload.notes || "").trim(),
    estimatedFee: Math.trunc(Number(payload.estimatedFee)),
    status: "Pending Payment",
    paymentStatus: "Unpaid",
    submittedAt,
    createdAt: submittedAt,
  };
}

async function handleCustomerApi(request, response, pathname) {
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    });
    response.end();
    return;
  }

  const payload = ["POST", "PATCH"].includes(request.method) ? await readJson(request) : {};
  const data = loadData();

  if (request.method === "POST" && pathname === "/api/customer/login") {
    const username = String(payload.username || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const customer = data.customers.find(
      (item) => String(item.username).toLowerCase() === username,
    );

    if (!customer) {
      sendJson(response, 401, { ok: false, error: "invalid" });
      return;
    }
    if (customer.locked) {
      sendJson(response, 423, { ok: false, error: "locked" });
      return;
    }
    if (customer.password !== password) {
      customer.failedAttempts = (customer.failedAttempts || 0) + 1;
      if (customer.failedAttempts >= 3) customer.locked = true;
      saveData(data);
      sendJson(response, customer.locked ? 423 : 401, {
        ok: false,
        error: customer.locked ? "locked" : "invalid",
      });
      return;
    }

    customer.failedAttempts = 0;
    saveData(data);
    const token = issueToken(customer.id);
    sendJson(response, 200, { ok: true, token, customer: publicCustomer(customer) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/customer/register") {
    const username = String(payload.username || "").trim();
    const email = String(payload.email || "").trim().toLowerCase();
    const usernameTaken = data.customers.some(
      (customer) => String(customer.username).toLowerCase() === username.toLowerCase(),
    );

    if (usernameTaken) {
      sendJson(response, 409, { ok: false, error: "username-taken" });
      return;
    }

    const customer = {
      id: makeId("CU"),
      name: String(payload.name || "").trim(),
      phone: String(payload.phone || "").trim(),
      email,
      username,
      password: String(payload.password || ""),
      role: "Customer",
      failedAttempts: 0,
      locked: false,
      preferences: {
        emailNotifications: true,
        smsNotifications: true,
        receiptCopies: true,
      },
    };
    data.customers.push(customer);
    saveData(data);
    const token = issueToken(customer.id);
    sendJson(response, 201, { ok: true, token, customer: publicCustomer(customer) });
    return;
  }

  const customer = sessionCustomer(request, data);
  if (!customer) {
    sendJson(response, 401, { ok: false, error: "unauthorized" });
    return;
  }

  if (request.method === "GET" && pathname === "/api/customer/me") {
    sendJson(response, 200, { ok: true, customer: publicCustomer(customer) });
    return;
  }

  if (request.method === "PATCH" && pathname === "/api/customer/me") {
    const nextUsername = String(payload.username ?? customer.username).trim();
    const usernameTaken = data.customers.some(
      (item) =>
        item.id !== customer.id &&
        String(item.username).toLowerCase() === nextUsername.toLowerCase(),
    );
    if (usernameTaken) {
      sendJson(response, 409, { ok: false, error: "username-taken" });
      return;
    }

    const preferences = payload.preferences || customer.preferences || {};
    customer.name = String(payload.name ?? customer.name).trim();
    customer.phone = String(payload.phone ?? customer.phone ?? "").trim();
    customer.email = String(payload.email ?? customer.email ?? "").trim();
    customer.username = nextUsername;
    customer.preferences = {
      emailNotifications: preferences.emailNotifications !== false,
      smsNotifications: preferences.smsNotifications !== false,
      receiptCopies: preferences.receiptCopies !== false,
    };
    saveData(data);
    sendJson(response, 200, { ok: true, customer: publicCustomer(customer) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/customer/me/password") {
    if (customer.password !== String(payload.currentPassword || "")) {
      sendJson(response, 400, { ok: false, error: "invalid-password" });
      return;
    }
    customer.password = String(payload.newPassword || "");
    saveData(data);
    sendJson(response, 200, { ok: true, customer: publicCustomer(customer) });
    return;
  }

  if (request.method === "GET" && pathname === "/api/customer/orders") {
    const orders = data.orders
      .filter((order) => order.customerId === customer.id)
      .sort((left, right) => String(right.createdAt || "").localeCompare(String(left.createdAt || "")));
    sendJson(response, 200, { ok: true, orders });
    return;
  }

  if (request.method === "POST" && pathname === "/api/customer/orders") {
    const order = createCustomerOrderRecord(customer, payload);
    data.orders.unshift(order);
    saveData(data);
    sendJson(response, 201, { ok: true, order });
    return;
  }

  const paymentMatch = pathname.match(/^\/api\/customer\/orders\/([^/]+)\/pay$/);
  if (request.method === "POST" && paymentMatch) {
    const orderId = decodeURIComponent(paymentMatch[1]);
    const order = data.orders.find(
      (item) => item.id === orderId && item.customerId === customer.id,
    );
    if (!order) {
      sendJson(response, 404, { ok: false, error: "order-not-found" });
      return;
    }
    if (order.paymentStatus === "Paid") {
      sendJson(response, 409, { ok: false, error: "already-paid" });
      return;
    }

    const paidAt = nowIso();
    const transactionId = makeId("TX");
    const paymentMethod = String(payload.method || "Cash");
    order.paymentStatus = "Paid";
    order.status = "Paid";
    order.paymentMethod = paymentMethod;
    order.paymentReference = transactionId;
    order.paidAt = paidAt;
    order.paymentNote =
      String(payload.note || "").trim() ||
      (paymentMethod === "Card"
        ? `Card payment approved for ${String(payload.cardName || "")}`.trim()
        : "Cash payment recorded");
    saveData(data);
    sendJson(response, 200, { ok: true, order, transactionId, paidAt });
    return;
  }

  const orderMatch = pathname.match(/^\/api\/customer\/orders\/([^/]+)$/);
  if (request.method === "GET" && orderMatch) {
    const orderId = decodeURIComponent(orderMatch[1]);
    const order = data.orders.find(
      (item) => item.id === orderId && item.customerId === customer.id,
    );
    if (!order) {
      sendJson(response, 404, { ok: false, error: "order-not-found" });
      return;
    }
    sendJson(response, 200, { ok: true, order });
    return;
  }

  sendJson(response, 404, { ok: false, error: "not-found" });
}

async function handleManagerApi(request, response, pathname) {
  const payload =
    ["POST", "PATCH"].includes(request.method)
      ? await readJson(request)
      : {};

  const data = loadData();

  if (request.method === "POST" && pathname === "/api/manager/login") {
  const username = String(payload.username || "").trim().toLowerCase();
  const password = String(payload.password || "");

  const manager = data.managers.find(
    s => s.username.toLowerCase() === username
  );

  if (!manager) {
    sendJson(response, 401, { ok: false, error: "invalid" });
    return;
  }

  if (manager.locked) {
    sendJson(response, 423, { ok: false, error: "locked" });
    return;
  }

  if (manager.password !== password) {
    manager.failedAttempts++;

    if (manager.failedAttempts >= 3) {
      manager.locked = true;
    }

    saveData(data);

    sendJson(response, manager.locked ? 423 : 401, {
      ok: false,
      error: manager.locked ? "locked" : "invalid",
    });

    return;
  }

  manager.failedAttempts = 0;
  saveData(data);

  const token = issueToken(manager.id);

  sendJson(response, 200, {
    ok: true,
    token,
    manager,
  });

  return;
}

if (request.method === "GET" && pathname === "/api/manager/drivers") {
    sendJson(response, 200, {
        ok: true,
        drivers: data.drivers
    });
    return;
}

if (request.method === "POST" && pathname === "/api/manager/drivers") {

    const driver = {
        id: makeId("DR"),
        name: payload.name,
        phone: payload.phone,
        licenseClass: payload.licenseClass,
        licenseNumber: payload.licenseNumber,
        licenseExpiry: payload.licenseExpiry,
        branch: payload.branch,
        status: payload.status || "Available",
        assignedVehicle: null
    };

    if (data.drivers.some(d => d.id === driver.id)) {
        sendJson(response, 409, {
            ok: false,
            error: "Driver ID already exists"
        });
        return;
    }

    if (data.drivers.some(d => d.licenseNumber === driver.licenseNumber)) {
        sendJson(response, 409, {
            ok: false,
            error: "License number already exists"
        });
        return;
    }

    data.drivers.push(driver);
    saveData(data);

    sendJson(response, 201, {
        ok: true,
        driver
    });

    return;
}

const driverMatch = pathname.match(/^\/api\/manager\/drivers\/([^/]+)$/);

if (request.method === "GET" && driverMatch) {

    const id = decodeURIComponent(driverMatch[1]);

    const driver = data.drivers.find(d => d.id === id);

    if (!driver) {
        sendJson(response, 404, {
            ok: false,
            error: "Driver not found"
        });
        return;
    }

    sendJson(response, 200, {
        ok: true,
        driver
    });

    return;
}

if (request.method === "PATCH" && driverMatch) {

    const id = decodeURIComponent(driverMatch[1]);

    const driver = data.drivers.find(d => d.id === id);

    if (!driver) {
        sendJson(response, 404, {
            ok: false,
            error: "Driver not found"
        });
        return;
    }

    Object.assign(driver, payload);

    saveData(data);

    sendJson(response, 200, {
        ok: true,
        driver
    });

    return;
}

if (request.method === "DELETE" && driverMatch) {

    const id = decodeURIComponent(driverMatch[1]);

    const index = data.drivers.findIndex(d => d.id === id);

    if (index === -1) {
        sendJson(response, 404, {
            ok: false,
            error: "Driver not found"
        });
        return;
    }

    if (data.drivers[index].status === "Assigned") {
        sendJson(response, 400, {
            ok: false,
            error: "Cannot delete assigned driver"
        });
        return;
    }

    data.drivers.splice(index, 1);

    saveData(data);

    sendJson(response, 200, {
        ok: true
    });

    return;
}

if (request.method === "GET" && pathname === "/api/manager/vehicles") {

    sendJson(response, 200, {
        ok: true,
        vehicles: data.vehicles
    });

    return;
}

if (request.method === "POST" && pathname === "/api/manager/vehicles") {

    const vehicle = {
        plate: payload.plate,
        type: payload.type,
        size: payload.size,
        manufacturer: payload.manufacturer,
        capacityTon: payload.capacityTon,
        branch: payload.branch,
        status: payload.status || "Available",
        assignedDriver: null
    };

    if (data.vehicles.some(v => v.plate === vehicle.plate)) {
        sendJson(response, 409, {
            ok: false,
            error: "Vehicle already exists"
        });
        return;
    }

    data.vehicles.push(vehicle);

    saveData(data);

    sendJson(response, 201, {
        ok: true,
        vehicle
    });

    return;
}




const vehicleMatch = pathname.match(/^\/api\/manager\/vehicles\/([^/]+)$/);

if (request.method === "GET" && vehicleMatch) {

    const plate = decodeURIComponent(vehicleMatch[1]);

    const vehicle = data.vehicles.find(v => v.plate === plate);

    if (!vehicle) {
        sendJson(response, 404, {
            ok: false,
            error: "Vehicle not found"
        });
        return;
    }

    sendJson(response, 200, {
        ok: true,
        vehicle
    });

    return;
}

if (request.method === "PATCH" && vehicleMatch) {

    const plate = decodeURIComponent(vehicleMatch[1]);

    const vehicle = data.vehicles.find(v => v.plate === plate);

    if (!vehicle) {
        sendJson(response, 404, {
            ok: false,
            error: "Vehicle not found"
        });
        return;
    }

    Object.assign(vehicle, payload);

    saveData(data);

    sendJson(response, 200, {
        ok: true,
        vehicle
    });

    return;
}

if (request.method === "DELETE" && vehicleMatch) {

    const plate = decodeURIComponent(vehicleMatch[1]);

    const index = data.vehicles.findIndex(v => v.plate === plate);

    if (index === -1) {
        sendJson(response, 404, {
            ok: false,
            error: "Vehicle not found"
        });
        return;
    }

    if (data.vehicles[index].status === "Assigned") {
        sendJson(response, 400, {
            ok: false,
            error: "Cannot delete assigned vehicle"
        });
        return;
    }

    data.vehicles.splice(index, 1);

    saveData(data);

    sendJson(response, 200, {
        ok: true
    });

    return;
}



const assignMatch = pathname.match(/^\/api\/manager\/vehicles\/([^/]+)\/assign$/);

if (request.method === "POST" && assignMatch) {

    const plate = decodeURIComponent(assignMatch[1]);

    const vehicle = data.vehicles.find(v => v.plate === plate);
    const driver = data.drivers.find(d => d.id === payload.driverId);

    if (!vehicle || !driver) {
        sendJson(response, 404, {
            ok: false,
            error: "Vehicle or Driver not found"
        });
        return;
    }

    if (vehicle.assignedDriver) {
    const oldDriver = data.drivers.find(
        d => d.id === vehicle.assignedDriver
    );

    if (oldDriver) {
        oldDriver.status = "Available";
        oldDriver.assignedVehicle = null;
    }
}

    if (driver.assignedVehicle) {
        const oldVehicle = data.vehicles.find(
            v => v.plate === driver.assignedVehicle
        );

        if (oldVehicle) {
            oldVehicle.status = "Available";
            oldVehicle.assignedDriver = null;
        }
    }

    vehicle.assignedDriver = driver.id;
    vehicle.status = "Assigned";

    driver.assignedVehicle = vehicle.plate;
    driver.status = "Assigned";

    saveData(data);

    sendJson(response, 200, {
        ok: true,
        vehicle,
        driver
    });

    return;
}

const unassignMatch = pathname.match(/^\/api\/manager\/vehicles\/([^/]+)\/unassign$/);

if (request.method === "POST" && unassignMatch) {

    const plate = decodeURIComponent(unassignMatch[1]);

    const vehicle = data.vehicles.find(v => v.plate === plate);

    if (!vehicle) {
        sendJson(response, 404, {
            ok: false,
            error: "Vehicle not found"
        });
        return;
    }

    const driver = data.drivers.find(
        d => d.id === vehicle.assignedDriver
    );

    if (driver) {
        driver.assignedVehicle = null;
        driver.status = "Available";
    }

    vehicle.assignedDriver = null;
    vehicle.status = "Available";

    saveData(data);

    sendJson(response, 200, {
        ok: true,
        vehicle
    });

    return;
}

const updateExpiredDriversMatch = pathname.match(
    /^\/api\/manager\/update-expired-drivers$/
);
if (
    request.method === "POST" &&
    updateExpiredDriversMatch
) {
    const today = new Date();
    today.setHours(0,0,0,0);

    let changed = false;

    data.drivers.forEach(driver => {

        const expiry = new Date(`${driver.licenseExpiry}T00:00:00`);

        if (expiry <= today) {

            if (driver.assignedVehicle) {

                const vehicle = data.vehicles.find(
                    v => v.plate === driver.assignedVehicle
                );

                if (vehicle) {
                    vehicle.status = "Available";
                    vehicle.assignedDriver = null;
                }
            }

            driver.status = "Unavailable";
            driver.assignedVehicle = null;

            changed = true;
        }
    });

    if (changed) {
      saveData(data);
    }

    sendJson(response, 200, {
        ok: true,
        changed
    });

    return;
}

if (request.method === "POST" && pathname === "/api/manager/check-plate") {

    const taken = data.vehicles.some(vehicle =>
        vehicle.plate.toUpperCase() === payload.plate.toUpperCase() &&
        vehicle.plate !== payload.ignorePlate
    );

    sendJson(response, 200, {
        ok: true,
        taken
    });

    return;
}

}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function serveStatic(response, pathname, method) {
  if (!["GET", "HEAD"].includes(method)) {
    sendJson(response, 404, { ok: false, error: "not-found" });
    return;
  }

  let requestPath;
  try {
    requestPath = decodeURIComponent(pathname || "/");
  } catch (_error) {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }
  if (requestPath === "/") requestPath = "/manager-login.html";

  const candidate = path.resolve(FRONTEND_DIR, `.${requestPath}`);
  const isInsideFrontend =
    candidate === FRONTEND_DIR || candidate.startsWith(`${FRONTEND_DIR}${path.sep}`);
  if (!isInsideFrontend || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("File not found");
    return;
  }

  const body = fs.readFileSync(candidate);
  response.writeHead(200, {
    "Content-Type": contentTypes[path.extname(candidate).toLowerCase()] || "application/octet-stream",
    "Content-Length": body.length,
  });
  response.end(method === "HEAD" ? undefined : body);
}

function createServer() {
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      if (url.pathname.startsWith("/api/customer/")) {
      await handleCustomerApi(request, response, url.pathname);

      } else if (url.pathname.startsWith("/api/manager/")) {
          await handleManagerApi(request, response, url.pathname);

      } else {
          serveStatic(response, url.pathname, request.method);
      }
    } catch (error) {
      if (!response.headersSent) {
        sendJson(response, error.statusCode || 500, {
          ok: false,
          error: error.statusCode ? error.message : "internal-server-error",
        });
      } else {
        response.end();
      }
      if (!error.statusCode) console.error(error);
    }
  });
}

function startServer(options = {}) {
  const host = options.host || process.env.HOST || "127.0.0.1";
  const port = Number(options.port ?? process.env.PORT ?? 8000);
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`SmartFM API + static server running at http://${host}:${port}`);
    console.log(`Open http://${host}:${port}/customer-login.html for the customer portal.`);
  });
  return server;
}

async function createDriver({ name, username, password }) {
  return prisma.driver.create({
    data: {
      name,
      ...(status && { status }),
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getDriver(id) {
  return prisma.driver.findUnique({
    where: { id },
    include: { credential: true, vehicle: true, shipments: true },
  });
}

async function getAllDrivers() {
  return prisma.driver.findMany({
    include: { credential: true, vehicle: true, shipments: true },
  });
}

async function updateDriver(id, data) {
  return prisma.driver.update({ where: { id }, data });
}

async function deleteDriver(id) {
  const driver = await prisma.driver.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: driver.credentialId } });
  return driver;
}

async function createOrderManager({ name, username, password }) {
  return prisma.orderManager.create({
    data: {
      name,
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getOrderManager(id) {
  return prisma.orderManager.findUnique({
    where: { id },
    include: { credential: true, shipments: true },
  });
}

async function getAllOrderManagers() {
  return prisma.orderManager.findMany({
    include: { credential: true, shipments: true },
  });
}

async function updateOrderManager(id, data) {
  return prisma.orderManager.update({ where: { id }, data });
}

async function deleteOrderManager(id) {
  const orderManager = await prisma.orderManager.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: orderManager.credentialId } });
  return orderManager;
}

async function createCustomer({ name, username, password }) {
  return prisma.customer.create({
    data: {
      name,
      credential: { create: { username, password } },
    },
    include: { credential: true },
  });
}

async function getCustomer(id) {
  return prisma.customer.findUnique({
    where: { id },
    include: {
      credential: true,
      orders: true,
      shipmentOfferings: true,
      shipmentTrackers: true,
    },
  });
}

async function getAllCustomers() {
  return prisma.customer.findMany({
    include: {
      credential: true,
      orders: true,
      shipmentOfferings: true,
      shipmentTrackers: true,
    },
  });
}

async function updateCustomer(id, data) {
  return prisma.customer.update({ where: { id }, data });
}

async function deleteCustomer(id) {
  const customer = await prisma.customer.delete({ where: { id } });
  await prisma.accountCredential.delete({ where: { id: customer.credentialId } });
  return customer;
}

async function createShipment({ driverId, orderManagerId, vehicleId }) {
  return prisma.shipment.create({
    data: { driverId, orderManagerId, vehicleId,  ...(status && { status }) },
    include: { driver: true, orderManager: true, vehicle: true },
  });
}

async function getShipment(id) {
  return prisma.shipment.findUnique({
    where: { id },
    include: { driver: true, orderManager: true, vehicle: true, order: true },
  });
}

async function getAllShipments() {
  return prisma.shipment.findMany({
    include: { driver: true, orderManager: true, vehicle: true, order: true },
  });
}

async function updateShipment(id, data) {
  return prisma.shipment.update({ where: { id }, data });
}

async function deleteShipment(id) {
  return prisma.shipment.delete({ where: { id } });
}

async function createOrder({ customerId, shipmentId }) {
  return prisma.order.create({
    data: { customerId, shipmentId,  ...(status && { status })  },
    include: { customer: true, shipment: true },
  });
}

async function getOrder(id) {
  return prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      shipment: true,
      invoice: true,
      shipmentTracker: true,
    },
  });
}

async function getAllOrders() {
  return prisma.order.findMany({
    include: {
      customer: true,
      shipment: true,
      invoice: true,
      shipmentTracker: true,
    },
  });
}

async function updateOrder(id, data) {
  return prisma.order.update({ where: { id }, data });
}

async function deleteOrder(id) {
  return prisma.order.delete({ where: { id } });
}

async function createVehicle({ driverId, status }) {
  return prisma.vehicle.create({
    data: { driverId, ...(status && { status }) },
    include: { driver: true },
  });
}
async function getVehicle(id) {
  return prisma.vehicle.findUnique({
    where: { id },
    include: { driver: true, shipment: true },
  });
}
 
async function getAllVehicles() {
  return prisma.vehicle.findMany({ include: { driver: true, shipment: true } });
}
 
async function updateVehicle(id, data) {
  return prisma.vehicle.update({ where: { id }, data });
}
 
async function deleteVehicle(id) {
  return prisma.vehicle.delete({ where: { id } });
}

async function closePrisma() {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
}

module.exports = {
  createServer,
  startServer,
  closePrisma,
  createDriver,
  getDriver,
  getAllDrivers,
  updateDriver,
  deleteDriver,
  createOrderManager,
  getOrderManager,
  getAllOrderManagers,
  updateOrderManager,
  deleteOrderManager,
  createCustomer,
  getCustomer,
  getAllCustomers,
  updateCustomer,
  deleteCustomer,
  createShipment,
  getShipment,
  getAllShipments,
  updateShipment,
  deleteShipment,
  createOrder,
  getOrder,
  getAllOrders,
  updateOrder,
  deleteOrder,
  createVehicle,
  getVehicle,
  getAllVehicles,
  updateVehicle,
  deleteVehicle,

};

if (require.main === module) {
  const server = startServer();
  let shuttingDown = false;

  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\nShutting down.");
    server.close(async () => {
      await closePrisma();
      process.exit(0);
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
