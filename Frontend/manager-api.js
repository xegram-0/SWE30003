/* Manager-facing API client */

const ManagerApi = (() => {
  const SESSION_KEY = "smartfm_manager_session";

  function getSession() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function setSession(session) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  async function request(path, options = {}) {
    const session = getSession();
    const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});

    if (session && session.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }

    const response = await fetch(path, {
      ...options,
      headers,
    });

    let payload = {};
    try {
      payload = await response.json();
    } catch (error) {
      payload = {};
    }

    if (!response.ok) {
      const err = new Error(payload.error || "request-failed");
      err.payload = payload;
      err.status = response.status;
      throw err;
    }

    return payload;
  }

  return {
    getSession,
    setSession,
    clearSession,

    /* ================= LOGIN ================= */

    async login(username, password) {
      const result = await request("/api/manager/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setSession({ token: result.token, manager: result.manager });
      return result.manager;
    },

    logout() {
      clearSession();
    },

    requireLogin() {
      const session = getSession();
      if (!session || !session.token) {
        window.location.href = "manager-login.html";
        return null;
      }
      return session.manager;
    },

    getLoggedInManager() {
      const session = getSession();
      return session ? session.manager : null;
    },

    /* ================= DRIVERS ================= */

    async getDrivers() {
      const result = await request("/api/manager/drivers", { method: "GET" });
      return result.drivers;
    },

    async getDriver(driverId) {
      const result = await request(`/api/manager/drivers/${encodeURIComponent(driverId)}`, {
        method: "GET",
      });
      return result.driver;
    },

    async addDriver(driver) {
      const result = await request("/api/manager/drivers", {
        method: "POST",
        body: JSON.stringify(driver),
      });
      return result.driver;
    },

    async editDriver(driverId, changes) {
      const result = await request(`/api/manager/drivers/${encodeURIComponent(driverId)}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      return result.driver;
    },

    async deleteDriver(driverId) {
      await request(`/api/manager/drivers/${encodeURIComponent(driverId)}`, {
        method: "DELETE",
      });
      return true;
    },

    async isLicenseTaken(licenseNumber, ignoreId = null) {
      const drivers = await this.getDrivers();

      return drivers.some(driver =>
        driver.licenseNumber.toLowerCase() === licenseNumber.toLowerCase() &&
        driver.id !== ignoreId
      );
    },
    /* ================= VEHICLES ================= */

    async getVehicles() {
      const result = await request("/api/manager/vehicles", { method: "GET" });
      return result.vehicles;
    },

    async getVehicle(plate) {
      const result = await request(`/api/manager/vehicles/${encodeURIComponent(plate)}`, {
        method: "GET"
      });
      return result.vehicle;
    },

    async addVehicle(vehicle) {
      const result = await request("/api/manager/vehicles", {
        method: "POST",
        body: JSON.stringify(vehicle),
      });
      return result.vehicle;
    },

    async editVehicle(plate, changes) {
      const result = await request(`/api/manager/vehicles/${encodeURIComponent(plate)}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      return result.vehicle;
    },

    async deleteVehicle(plate) {
      await request(`/api/manager/vehicles/${encodeURIComponent(plate)}`, {
        method: "DELETE"
      });
      return true;
    },

    async isPlateTaken(plate, ignorePlate) {
      const result = await request("/api/manager/check-plate", {
        method: "POST",
        body: JSON.stringify({ plate, ignorePlate }),
      });
      return result.taken;
    },
    /* ================= ASSIGNMENT ================= */

    async assignDriverToVehicle(plate, driverId) {
      const result = await request(`/api/manager/vehicles/${encodeURIComponent(plate)}/assign`, {
        method: "POST",
        body: JSON.stringify({ driverId }),
      });
      return result;
    },

    async unassignVehicle(plate) {
      const result = await request(`/api/manager/vehicles/${encodeURIComponent(plate)}/unassign`, {
        method: "POST", body: JSON.stringify({}),
      });
      return result;
    },

    /* ================= UTILITIES ================= */


    async updateExpiredDrivers() {
      await request("/api/manager/update-expired-drivers", { method: "POST", body: JSON.stringify({}) });
      return true;
    },
  };
})();
