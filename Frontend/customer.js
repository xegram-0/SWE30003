(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const customer = user;
  const recentOrdersEl = document.getElementById("recentOrders");
  const portalActions = document.querySelector(".portal-actions");

  document.getElementById("welcomeHeading").textContent = `Welcome, ${user.name}!`;
  document.getElementById("welcomeText").textContent =
    "You are signed in to the customer portal. Use it to create new orders and review recent requests.";
  document.getElementById("customerName").textContent = customer ? customer.name : user.name;
  document.getElementById("customerId").textContent = customer ? customer.id : user.id;

  if(portalActions && portalActions.querySelectorAll(".btn").length === 2){
    portalActions.classList.add("portal-actions-two");
  }

  function statusClass(status){
    if(status === "Paid") return "pill-paid";
    if(status === "Pending Payment") return "pill-pending";
    if(status === "In Transit") return "pill-transit";
    if(status === "Delivered") return "pill-delivered";
    return "pill-pending";
  }

  function renderRecentOrders(orders){
    if(orders.length === 0){
      recentOrdersEl.innerHTML = `
        <div class="portal-order-item">
          <strong>No orders yet</strong>
          <p class="mt-0">Create your first order to begin tracking shipments here.</p>
        </div>
      `;
      document.getElementById("recentOrdersHint").textContent = "Your latest 3 orders will appear here.";
      return;
    }

    recentOrdersEl.innerHTML = orders.map(function(order){
      return `
        <button type="button" class="portal-order-item" data-order="${order.id}">
          <div class="topline">
            <strong>${order.id}</strong>
            <span class="pill ${statusClass(order.status)}">${order.status}</span>
          </div>
          <div class="small text-muted">${order.deliveryAddress}</div>
        </button>
      `;
    }).join("");

    recentOrdersEl.querySelectorAll(".portal-order-item").forEach(function(item){
      item.addEventListener("click", function(){
        const orderId = item.getAttribute("data-order");
        window.location.href = `customer-order-details.html?order=${encodeURIComponent(orderId)}`;
      });
    });

    document.getElementById("recentOrdersHint").textContent = `${orders.length} recent order(s) shown.`;
  }

  const orders = (await CustomerApi.getOrders()).slice(0, 3);
  renderRecentOrders(orders);
})();
