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
    drivers: [
      {
        id: "DR-2001",
        name: "Pham Van Hung",
        phone: "0938 112 004",
        licenseNumber: "B2-778214",
        licenseExpiry: "2027-08-01",
        branch: "Bien Hoa Branch",
        status: "Assigned",
        assignedVehicle: "51C-889.21"
      },
      {
        id: "DR-2002",
        name: "Nguyen Thi Lan",
        phone: "0977 442 019",
        licenseNumber: "C-556231",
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
        manufacturer: "Hino",
        capacityTon: 5,
        branch: "District 7 Branch",
        status: "Assigned",
        assignedDriver: "DR-2001"
      },
      {
        plate: "60A-102.55",
        type: "Cargo Van",
        manufacturer: "Ford Transit",
        capacityTon: 1.5,
        branch: "Bien Hoa Branch",
        status: "Available",
        assignedDriver: null
      },
      {
        plate: "51D-334.09",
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
 
function loadData(){
  const saved = localStorage.getItem(STORAGE_KEY);
  if(saved){
    return JSON.parse(saved);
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
      const expiry = new Date(driver.licenseExpiry);

      if (expiry < today) {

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
    const expiredLicense = new Date(driver.licenseExpiry) < new Date();

    
  
    if(!vehicle || !driver) return { ok:false };
    if (expiredLicense) return { ok:false, reason:"license-expired" };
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
  plate(value){
    // Expected format like: 51C-889.21
    return /^[0-9]{2}[A-Za-z]-[0-9.]{4,8}$/.test(value.trim());
  },
  licenseNumber(value){
    return /^[A-Za-z0-9-]{5,15}$/.test(value.trim());
  },
  notExpired(dateString){
    if(!dateString) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    return new Date(dateString) >= today;
  },
  positiveNumber(value){
    const n = Number(value);
    return !isNaN(n) && n > 0;
  }
};