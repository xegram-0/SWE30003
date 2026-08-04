/* =========================================================
   SmartFM — mock data store
   ---------------------------------------------------------
   There is no backend yet, so all data is kept in the
   browser's localStorage. Every page loads this file first
   and calls functions on the "Store" object below.
 
   When a real backend/API is ready, only this file needs to
   change (replace each function's body with a fetch() call).
   ========================================================= */
 
const STORAGE_KEY = "smartfm_data";
const SESSION_KEY = "smartfm_session";
const MAX_LOGIN_ATTEMPTS = 3;
const VEHICLE_LICENSE_CLASSES = {
  "Cargo Van": ["B", "C1"],
  "Flatbed Truck": ["C1", "C"],
  "Refrigerated Truck": ["C1", "C"],
  "Container Truck": ["CE"]
};
const VEHICLE_CONFIGURATIONS = [
  { type: "Cargo Van", size: "Small", minPayloadKg: 500, maxPayloadKg: 950 },
  { type: "Cargo Van", size: "Medium", minPayloadKg: 1000, maxPayloadKg: 1500 },
  { type: "Cargo Van", size: "Large", minPayloadKg: 1500, maxPayloadKg: 2500 },
  { type: "Flatbed Truck", size: "Light", minPayloadKg: 2000, maxPayloadKg: 3500 },
  { type: "Flatbed Truck", size: "Medium", minPayloadKg: 4000, maxPayloadKg: 8000 },
  { type: "Flatbed Truck", size: "Heavy", minPayloadKg: 9000, maxPayloadKg: 15000 },
  { type: "Refrigerated Truck", size: "Light", minPayloadKg: 1500, maxPayloadKg: 2500 },
  { type: "Refrigerated Truck", size: "Medium", minPayloadKg: 3000, maxPayloadKg: 7000 },
  { type: "Refrigerated Truck", size: "Heavy", minPayloadKg: 8000, maxPayloadKg: 14500 },
  { type: "Container Truck", size: "20-foot container", minPayloadKg: 20000, maxPayloadKg: 24000 },
  { type: "Container Truck", size: "40-foot container", minPayloadKg: 25000, maxPayloadKg: 30000 }
];
 
// Starting data so the app is not empty on first run.
//REMINDER: Do not create driver with expired licences and assigned to vehicle at the same time.Problem: unable to delete the driver or unassigned the said driver
//REMINDER: Store use local storage after the the seed data is loaded. TO change seed data you need to clear local storage in browser as well
function getDefaultData(){
  return {
    staff: [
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
          receiptCopies: true
        }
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
    orders: []
  };
}

function normalizeData(data){
  if(!data.orders) data.orders = [];
  if(!data.customers) data.customers = [];
  if(!data.staff) data.staff = [];
  if(!data.drivers) data.drivers = [];
  if(!data.vehicles) data.vehicles = [];
  data.drivers.forEach(function(driver){
    const assignedVehicle = data.vehicles.find(function(vehicle){
      return vehicle.plate === driver.assignedVehicle;
    });
    const compatibleClasses = assignedVehicle
      ? VEHICLE_LICENSE_CLASSES[assignedVehicle.type]
      : null;
    const validClasses = ["B", "C1", "C", "CE"];
    if(
      !validClasses.includes(driver.licenseClass) ||
      (compatibleClasses && !compatibleClasses.includes(driver.licenseClass))
    ){
      driver.licenseClass = compatibleClasses ? compatibleClasses[0] : "B";
    }
    if(!/^[0-9]{12}$/.test(driver.licenseNumber || "")){
      const digits = String(driver.licenseNumber || "").replace(/\D/g, "");
      driver.licenseNumber = digits.padStart(12, "0").slice(-12);
    }
  });
  return data;
}

function loadData(){
  const saved = localStorage.getItem(STORAGE_KEY);
  if(saved){
    return normalizeData(JSON.parse(saved));
  }
  const fresh = getDefaultData();
  saveData(fresh);
  return fresh;
}
 
function saveData(data){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
 
function makeId(prefix){
  return prefix + "-" + Math.floor(1000 + Math.random() * 9000);
}
 
const Store = {
 
  /* ================= LOGIN / SESSION ================= */
 
  // Checks a username + password against the staff list.
  // Returns one of:
  //   { ok:true, user }
  //   { ok:false, reason:"invalid", attemptsLeft }
  //   { ok:false, reason:"locked" }
  login(username, password){
    const data = loadData();
    const user = data.staff.find(
      s => s.username.toLowerCase() === username.toLowerCase()
    );
 
    if(!user) return { ok:false, reason:"invalid", attemptsLeft: null };
    if(user.locked) return { ok:false, reason:"locked" };
 
    if(user.password !== password){
      user.failedAttempts++;
      if(user.failedAttempts >= MAX_LOGIN_ATTEMPTS){
        user.locked = true;
      }
      saveData(data);
      return {
        ok:false,
        reason: user.locked ? "locked" : "invalid",
        attemptsLeft: MAX_LOGIN_ATTEMPTS - user.failedAttempts
      };
    }
 
    user.failedAttempts = 0;
    saveData(data);
    return { ok:true, user };
  },
 
  loginAs(user){
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, name: user.name, role: user.role }));
  },
 
  getLoggedInUser(){
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  getCustomer(id){
    return loadData().customers.find(c => c.id === id);
  },

  isCustomerUsernameTaken(username, ignoreId){
    const normalized = username.trim().toLowerCase();
    const data = loadData();

    return data.customers.some(c =>
      c.username.toLowerCase() === normalized && c.id !== ignoreId
    ) || data.staff.some(s =>
      s.username.toLowerCase() === normalized
    );
  },

  updateCustomer(id, changes){
    const data = loadData();
    const customer = data.customers.find(c => c.id === id);
    if(!customer) return { ok:false, reason:"customer-not-found" };

    Object.assign(customer, changes);
    saveData(data);
    return { ok:true, customer };
  },

  changeCustomerPassword(id, currentPassword, newPassword){
    const data = loadData();
    const customer = data.customers.find(c => c.id === id);
    if(!customer) return { ok:false, reason:"customer-not-found" };
    if(customer.password !== currentPassword) return { ok:false, reason:"invalid-password" };

    customer.password = newPassword;
    saveData(data);
    return { ok:true, customer };
  },

  getCurrentCustomer(){
    const user = this.getLoggedInUser();
    if(!user || user.role !== "Customer") return null;
    return this.getCustomer(user.id);
  },
 
  logout(){
    sessionStorage.removeItem(SESSION_KEY);
  },
 
  // Call this at the top of protected pages. Sends the user
  // back to the login page if nobody is logged in.
  requireLogin(){
    const user = this.getLoggedInUser();
    if(!user){
      window.location.href = "index.html";
    }
    return user;
  },
 
  /* ================= VEHICLES ================= */

  getPossibleLicenseClasses(vehicleType){
    return [...(VEHICLE_LICENSE_CLASSES[vehicleType] || [])];
  },

  getVehicleConfigurations(){
    return VEHICLE_CONFIGURATIONS.map(function(configuration){
      return { ...configuration };
    });
  },

  canDriverOperateVehicle(driver, vehicle){
    return !!driver && !!vehicle && this.getPossibleLicenseClasses(vehicle.type).includes(driver.licenseClass);
  },
 
  getVehicles(){
    return loadData().vehicles;
  },
 
  getVehicle(plate){
    return loadData().vehicles.find(v => v.plate === plate);
  },
 
  isPlateTaken(plate, ignorePlate){
    return loadData().vehicles.some(
      v => v.plate.toLowerCase() === plate.toLowerCase() && v.plate !== ignorePlate
    );
  },
 
  addVehicle(vehicle){
    const data = loadData();
    data.vehicles.push(vehicle);
    saveData(data);
  },
 
  editVehicle(plate, changes){
    const data = loadData();
    const vehicle = data.vehicles.find(v => v.plate === plate);
    if(!vehicle) return false;
    Object.assign(vehicle, changes);
    saveData(data);
    return true;
  },
 
  // Vehicles that are "Assigned" cannot be deleted.
  deleteVehicle(plate){
    const data = loadData();
    const vehicle = data.vehicles.find(v => v.plate === plate);
    if(!vehicle) return { ok:false };
    if(vehicle.status === "Assigned") return { ok:false, reason:"in-use" };
 
    data.vehicles = data.vehicles.filter(v => v.plate !== plate);
    saveData(data);
    return { ok:true };
  },
 
  /* ================= DRIVERS ================= */
 
  getDrivers(){
    return loadData().drivers;
  },
 
  getDriver(id){
    return loadData().drivers.find(d => d.id === id);
  },
 
  isLicenseTaken(licenseNumber, ignoreId){
    return loadData().drivers.some(
      d => d.licenseNumber.toLowerCase() === licenseNumber.toLowerCase() && d.id !== ignoreId
    );
  },
 
  addDriver(driver){
    const data = loadData();
    driver.id = makeId("DR");
    data.drivers.push(driver);
    saveData(data);
    return driver;
  },
 
  editDriver(id, changes){
    const data = loadData();
    const driver = data.drivers.find(d => d.id === id);
    if(!driver) return false;
    Object.assign(driver, changes);
    saveData(data);
    return true;
  },
 
  // Drivers that are "Assigned" cannot be deleted.
    deleteDriver(id){
      const data = loadData();
      const driver = data.drivers.find(d => d.id === id);
      if(!driver) return { ok:false };
      if(driver.status === "Assigned") return { ok:false, reason:"in-use" };
  
      data.drivers = data.drivers.filter(d => d.id !== id);
      saveData(data);
      return { ok:true };
    },
  
    /* ================= ASSIGNMENT ================= */
  
    updateExpiredDrivers() {
    const data = loadData();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    data.drivers.forEach(driver => {
      const expiry = new Date(`${driver.licenseExpiry}T00:00:00`);

      if (expiry <= today) {

        // If assigned, free the vehicle
        if (driver.assignedVehicle) {
          const vehicle = data.vehicles.find(
            v => v.plate === driver.assignedVehicle
          );

          if (vehicle) {
            vehicle.status = "Available";
            vehicle.assignedDriver = null;
          }
        }

        // Make driver unavailable
        driver.status = "Unavailable";
        driver.assignedVehicle = null;
      }
    });

    saveData(data);
  },


  assignDriverToVehicle(plate, driverId){
    const data = loadData();
    const vehicle = data.vehicles.find(v => v.plate === plate);
    const driver = data.drivers.find(d => d.id === driverId);
    if(!vehicle || !driver) return { ok:false };
    const expiredLicense = new Date(`${driver.licenseExpiry}T00:00:00`) <= new Date();
    if (expiredLicense) return { ok:false, reason:"license-expired" };
    if(!this.canDriverOperateVehicle(driver, vehicle)){
      return { ok:false, reason:"incompatible-license" };
    }
    if(vehicle.status === "Maintenance") return { ok:false, reason:"vehicle-unavailable" };
    if(driver.status === "Assigned") return { ok:false, reason:"driver-unavailable" };
 
    // If this vehicle already has a driver, unassign them first
    if(vehicle.assignedDriver){
      const previousDriver = data.drivers.find(d => d.id === vehicle.assignedDriver);

      if(previousDriver){
        previousDriver.status = "Available";
        previousDriver.assignedVehicle = null;
      }
    }

    vehicle.status = "Assigned";
    vehicle.assignedDriver = driver.id;
    driver.status = "Assigned";
    driver.assignedVehicle = vehicle.plate;
    saveData(data);
    return { ok:true };
  },
 
  unassignVehicle(plate){
    const data = loadData();
    const vehicle = data.vehicles.find(v => v.plate === plate);
    if(!vehicle) return { ok:false };
 
    if(vehicle.assignedDriver){
      const driver = data.drivers.find(d => d.id === vehicle.assignedDriver);
      if(driver){
        driver.status = "Available";
        driver.assignedVehicle = null;
      }
    }
    vehicle.status = "Available";
    vehicle.assignedDriver = null;
    saveData(data);
    return { ok:true };
  },

  /* ================= CUSTOMER LOGIN ================= */

  loginCustomer(username, password){
    const data = loadData();
    const user = data.customers.find(
      c => c.username.toLowerCase() === username.toLowerCase()
    );

    if(!user) return { ok:false, reason:"invalid", attemptsLeft: null };
    if(user.locked) return { ok:false, reason:"locked" };

    if(user.password !== password){
      user.failedAttempts++;
      if(user.failedAttempts >= MAX_LOGIN_ATTEMPTS){
        user.locked = true;
      }
      saveData(data);
      return {
        ok:false,
        reason: user.locked ? "locked" : "invalid",
        attemptsLeft: MAX_LOGIN_ATTEMPTS - user.failedAttempts
      };
    }

    user.failedAttempts = 0;
    saveData(data);
    return { ok:true, user };
  },

  registerCustomer(customer){
    const data = loadData();
    const username = customer.username.trim();
    const email = customer.email.trim().toLowerCase();

    const usernameTaken = data.customers.some(
      c => c.username.toLowerCase() === username.toLowerCase()
    ) || data.staff.some(
      s => s.username.toLowerCase() === username.toLowerCase()
    );

    if(usernameTaken){
      return { ok:false, reason:"username-taken" };
    }

    const newCustomer = {
      id: makeId("CU"),
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      email: email,
      username: username,
      password: customer.password,
      role: "Customer",
      failedAttempts: 0,
      locked: false,
      preferences: {
        emailNotifications: true,
        smsNotifications: true,
        receiptCopies: true
      }
    };

    data.customers.push(newCustomer);
    saveData(data);
    return { ok:true, user: newCustomer };
  },

  /* ================= ORDERS ================= */

  getOrders(){
    return loadData().orders;
  },

  getCustomerOrders(customerId){
    return loadData().orders.filter(order => order.customerId === customerId);
  },

  getOrder(orderId){
    return loadData().orders.find(order => order.id === orderId);
  },

  createOrder(order){
    const data = loadData();
    const customer = data.customers.find(c => c.id === order.customerId);
    if(!customer) return { ok:false, reason:"customer-not-found" };

    const newOrder = {
      id: makeId("OR"),
      customerId: order.customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      pickupName: order.pickupName.trim(),
      pickupPhone: order.pickupPhone.trim(),
      pickupDate: order.pickupDate,
      pickupAddress: order.pickupAddress.trim(),
      deliveryName: order.deliveryName.trim(),
      deliveryPhone: order.deliveryPhone.trim(),
      deliveryAddress: order.deliveryAddress.trim(),
      packageType: order.packageType,
      packageDescription: order.packageDescription.trim(),
      weightKg: Number(order.weightKg),
      serviceType: order.serviceType,
      paymentMethod: order.paymentMethod,
      notes: order.notes.trim(),
      estimatedFee: order.estimatedFee,
      status: "Pending Payment",
      paymentStatus: "Unpaid",
      createdAt: new Date().toISOString()
    };

    data.orders.unshift(newOrder);
    saveData(data);
    return { ok:true, order: newOrder };
  },

  updateOrder(orderId, changes){
    const data = loadData();
    const order = data.orders.find(item => item.id === orderId);
    if(!order) return { ok:false };

    Object.assign(order, changes);
    saveData(data);
    return { ok:true, order };
  },

  payOrder(orderId, payment){
    const data = loadData();
    const order = data.orders.find(item => item.id === orderId);
    if(!order) return { ok:false, reason:"order-not-found" };
    if(order.paymentStatus === "Paid") return { ok:false, reason:"already-paid" };

    const paidAt = new Date().toISOString();
    const transactionId = makeId("TX");

    order.paymentStatus = "Paid";
    order.status = "Paid";
    order.paymentMethod = payment.method;
    order.paymentReference = transactionId;
    order.paidAt = paidAt;
    order.paymentNote = payment.note || (payment.method === "Card"
      ? `Card payment approved for ${payment.cardName}`
      : "Cash payment recorded");
    saveData(data);

    return { ok:true, order, transactionId, paidAt };
  }
};
 
/* ================= VALIDATION HELPERS ================= */
// Small reusable checks used by the form pages.
const Validate = {
  required(value){
    return !!value && value.trim().length > 0;
  },
  phone(value){
    return /^[0-9 ()+-]{8,15}$/.test(value.trim());
  },
  driverPhone(value){
    return /^0[35789][0-9]{2} [0-9]{3} [0-9]{3}$/.test(value.trim());
  },
  plate(value){
    // Four serial digits have no dot; five have a dot after the first three.
    return /^[1-9][0-9][A-Z]-(?:[0-9]{4}|[0-9]{3}\.[0-9]{2})$/.test(value.trim());
  },
  licenseNumber(value){
    return /^[0-9]{12}$/.test(value.trim());
  },
  email(value){
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  },
  notExpired(dateString){
    if(!dateString) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    return new Date(dateString) >= today;
  },
  futureDate(dateString){
    if(!dateString) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    return new Date(`${dateString}T00:00:00`) > today;
  },
  positiveNumber(value){
    const n = Number(value);
    return !isNaN(n) && n > 0;
  }
};
