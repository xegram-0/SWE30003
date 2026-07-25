/* ============================================================
   SmartFM — Mock data store (front-end only, no backend yet)
   Models mirror the CRC cards from Assignment 2:
     Account / StaffAccount / AccountCredential / Driver /
     OrderManager / Vehicle
   Persisted to localStorage so state survives page reloads;
   swap swapping this file for real API calls is the intended
   integration seam once the backend exists.
   ============================================================ */

const DB_KEY = "smartfm_db_v1";
const SESSION_KEY = "smartfm_session_v1";
const MAX_LOGIN_ATTEMPTS = 3;

function uid(prefix){
  return prefix + "_" + Math.random().toString(36).slice(2, 9);
}

function seedDatabase(){
  return {
    staffAccounts: [
      {
        accountId: "OM-1001",
        name: "Le Minh Anh",
        email: "leminhanh.om@abctrans.vn",
        phone: "0901 234 567",
        role: "OrderManager",
        payroll: "Grade 3 — Salaried",
        createdDate: "2025-03-11",
        credential: { username: "manager1", password: "Manager@123" },
        failedAttempts: 0,
        locked: false
      },
      {
        accountId: "OM-1002",
        name: "Tran Bao Ngoc",
        email: "tranbaongoc.om@abctrans.vn",
        phone: "0912 555 981",
        role: "OrderManager",
        payroll: "Grade 3 — Salaried",
        createdDate: "2025-06-02",
        credential: { username: "bngoc", password: "Ngoc@2025" },
        failedAttempts: 0,
        locked: false
      }
    ],
    drivers: [
      {
        driverId: "DR-2001",
        name: "Pham Van Hung",
        phone: "0938 112 004",
        licenseNumber: "B2-778214",
        licenseExpiry: "2027-08-01",
        branch: "Bien Hoa Branch",
        status: "Available",
        assignedVehicle: null
      },
      {
        driverId: "DR-2002",
        name: "Nguyen Thi Lan",
        phone: "0977 442 019",
        licenseNumber: "C-556231",
        licenseExpiry: "2026-01-15",
        branch: "District 7 Branch",
        status: "Assigned",
        assignedVehicle: "51C-889.21"
      },
      {
        driverId: "DR-2003",
        name: "Vo Thanh Dat",
        phone: "0909 887 763",
        licenseNumber: "B2-990147",
        licenseExpiry: "2025-11-30",
        branch: "Bien Hoa Branch",
        status: "Available",
        assignedVehicle: null
      }
    ],
    vehicles: [
      {
        licensePlate: "51C-889.21",
        type: "Refrigerated Truck",
        manufacturer: "Hino",
        capacityTon: 5,
        branch: "District 7 Branch",
        status: "Assigned",
        assignedDriver: "DR-2002"
      },
      {
        licensePlate: "60A-102.55",
        type: "Cargo Van",
        manufacturer: "Ford Transit",
        capacityTon: 1.5,
        branch: "Bien Hoa Branch",
        status: "Available",
        assignedDriver: null
      },
      {
        licensePlate: "51D-334.09",
        type: "Flatbed Truck",
        manufacturer: "Isuzu",
        capacityTon: 8,
        branch: "Bien Hoa Branch",
        status: "Maintenance",
        assignedDriver: null
      }
    ]
  };
}

const Store = {
  _read(){
    const raw = localStorage.getItem(DB_KEY);
    if(!raw){
      const seeded = seedDatabase();
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw);
  },
  _write(db){
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  },
  reset(){
    localStorage.removeItem(DB_KEY);
    return this._read();
  },

  /* ---------- Auth ---------- */
  findStaffByUsername(username){
    const db = this._read();
    return db.staffAccounts.find(
      s => s.credential.username.toLowerCase() === String(username).toLowerCase()
    );
  },

  /**
   * Returns: { ok:true, account } on success
   *          { ok:false, reason:'locked'|'invalid', remaining } on failure
   */
  authenticate(username, password){
    const db = this._read();
    const account = db.staffAccounts.find(
      s => s.credential.username.toLowerCase() === String(username).toLowerCase()
    );
    if(!account) return { ok:false, reason:"invalid" };
    if(account.locked) return { ok:false, reason:"locked" };

    if(account.credential.password !== password){
      account.failedAttempts = (account.failedAttempts || 0) + 1;
      if(account.failedAttempts >= MAX_LOGIN_ATTEMPTS){
        account.locked = true;
      }
      this._write(db);
      return {
        ok:false,
        reason: account.locked ? "locked" : "invalid",
        remaining: Math.max(0, MAX_LOGIN_ATTEMPTS - account.failedAttempts)
      };
    }

    account.failedAttempts = 0;
    this._write(db);
    return { ok:true, account };
  },

  startSession(account){
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      accountId: account.accountId, name: account.name, role: account.role
    }));
  },
  getSession(){
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  endSession(){
    sessionStorage.removeItem(SESSION_KEY);
  },
  requireSession(){
    const s = this.getSession();
    if(!s) window.location.href = "index.html";
    return s;
  },

  /* ---------- Vehicles ---------- */
  getVehicles(){ return this._read().vehicles; },

  getVehicle(plate){
    return this._read().vehicles.find(v => v.licensePlate === plate);
  },

  plateExists(plate, excludePlate){
    return this._read().vehicles.some(
      v => v.licensePlate.toLowerCase() === plate.toLowerCase() && v.licensePlate !== excludePlate
    );
  },

  createVehicle(vehicle){
    const db = this._read();
    db.vehicles.push(vehicle);
    this._write(db);
  },

  updateVehicle(originalPlate, updated){
    const db = this._read();
    const idx = db.vehicles.findIndex(v => v.licensePlate === originalPlate);
    if(idx === -1) return false;
    db.vehicles[idx] = updated;
    this._write(db);
    return true;
  },

  deleteVehicle(plate){
    const db = this._read();
    const vehicle = db.vehicles.find(v => v.licensePlate === plate);
    if(!vehicle) return { ok:false, reason:"not-found" };
    if(vehicle.status === "Assigned"){
      return { ok:false, reason:"in-use" };
    }
    db.vehicles = db.vehicles.filter(v => v.licensePlate !== plate);
    this._write(db);
    return { ok:true };
  },

  /* ---------- Drivers ---------- */
  getDrivers(){ return this._read().drivers; },

  getDriver(id){
    return this._read().drivers.find(d => d.driverId === id);
  },

  licenseExists(licenseNumber, excludeId){
    return this._read().drivers.some(
      d => d.licenseNumber.toLowerCase() === licenseNumber.toLowerCase() && d.driverId !== excludeId
    );
  },

  createDriver(driver){
    const db = this._read();
    driver.driverId = uid("DR").toUpperCase();
    db.drivers.push(driver);
    this._write(db);
    return driver;
  },

  updateDriver(id, updated){
    const db = this._read();
    const idx = db.drivers.findIndex(d => d.driverId === id);
    if(idx === -1) return false;
    db.drivers[idx] = { ...db.drivers[idx], ...updated };
    this._write(db);
    return true;
  },

  deleteDriver(id){
    const db = this._read();
    const driver = db.drivers.find(d => d.driverId === id);
    if(!driver) return { ok:false, reason:"not-found" };
    if(driver.status === "Assigned"){
      return { ok:false, reason:"in-use" };
    }
    db.drivers = db.drivers.filter(d => d.driverId !== id);
    this._write(db);
    return { ok:true };
  },

  /* ---------- Assignment (Vehicle <-> Driver) ---------- */
  assignDriverToVehicle(plate, driverId){
    const db = this._read();
    const vehicle = db.vehicles.find(v => v.licensePlate === plate);
    const driver = db.drivers.find(d => d.driverId === driverId);
    if(!vehicle || !driver) return { ok:false, reason:"not-found" };
    if(vehicle.status === "Maintenance") return { ok:false, reason:"vehicle-unavailable" };
    if(driver.status === "Assigned") return { ok:false, reason:"driver-unavailable" };

    vehicle.status = "Assigned";
    vehicle.assignedDriver = driver.driverId;
    driver.status = "Assigned";
    driver.assignedVehicle = vehicle.licensePlate;
    this._write(db);
    return { ok:true };
  },

  unassignVehicle(plate){
    const db = this._read();
    const vehicle = db.vehicles.find(v => v.licensePlate === plate);
    if(!vehicle) return { ok:false };
    if(vehicle.assignedDriver){
      const driver = db.drivers.find(d => d.driverId === vehicle.assignedDriver);
      if(driver){ driver.status = "Available"; driver.assignedVehicle = null; }
    }
    vehicle.status = "Available";
    vehicle.assignedDriver = null;
    this._write(db);
    return { ok:true };
  }
};

/* ---------- Shared validation helpers ---------- */
const Validate = {
  required(value){
    return value !== undefined && value !== null && String(value).trim().length > 0;
  },
  phone(value){
    return /^[0-9 ()+-]{8,15}$/.test(value.trim());
  },
  plate(value){
    // Vietnamese-style plate e.g. 51C-889.21 or 60A-10255 — kept permissive
    return /^[0-9]{2}[A-Z]-[0-9.]{4,8}$/i.test(value.trim());
  },
  licenseNumber(value){
    return /^[A-Za-z0-9-]{5,15}$/.test(value.trim());
  },
  futureDate(value){
    if(!value) return false;
    const today = new Date(); today.setHours(0,0,0,0);
    const d = new Date(value);
    return !isNaN(d) && d >= today;
  },
  positiveNumber(value){
    const n = Number(value);
    return !isNaN(n) && n > 0;
  }
};
