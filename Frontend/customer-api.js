/* Customer-facing API client */

const CustomerApi = (() => {
  const SESSION_KEY = "smartfm_customer_session";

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

  function sessionCustomer(customer) {
    const session = getSession();
    if (session && session.token) {
      setSession({ token: session.token, customer });
    }
  }

  return {
    getSession,
    setSession,
    clearSession,
    async requireLogin() {
      const session = getSession();
      if (!session || !session.token) {
        window.location.href = "customer-login.html";
        return null;
      }

      try {
        const result = await request("/api/customer/me", { method: "GET" });
        sessionCustomer(result.customer);
        return result.customer;
      } catch (error) {
        clearSession();
        window.location.href = "customer-login.html";
        return null;
      }
    },
    async login(username, password) {
      const result = await request("/api/customer/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setSession({ token: result.token, customer: result.customer });
      return result.customer;
    },
    async register(customer) {
      const result = await request("/api/customer/register", {
        method: "POST",
        body: JSON.stringify(customer),
      });
      setSession({ token: result.token, customer: result.customer });
      return result.customer;
    },
    logout() {
      clearSession();
    },
    async getMe() {
      const result = await request("/api/customer/me", { method: "GET" });
      sessionCustomer(result.customer);
      return result.customer;
    },
    async updateMe(changes) {
      const result = await request("/api/customer/me", {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      sessionCustomer(result.customer);
      return result.customer;
    },
    async changePassword(currentPassword, newPassword) {
      await request("/api/customer/me/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      return true;
    },
    async getOrders() {
      const result = await request("/api/customer/orders", { method: "GET" });
      return result.orders;
    },
    async getOrder(orderId) {
      const result = await request(`/api/customer/orders/${encodeURIComponent(orderId)}`, {
        method: "GET",
      });
      return result.order;
    },
    async createOrder(order) {
      const result = await request("/api/customer/orders", {
        method: "POST",
        body: JSON.stringify(order),
      });
      return result.order;
    },
    async payOrder(orderId, payment) {
      const result = await request(`/api/customer/orders/${encodeURIComponent(orderId)}/pay`, {
        method: "POST",
        body: JSON.stringify(payment),
      });
      return result;
    },
  };
})();
