/* Customer order history and tracking page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const emptyState = document.getElementById("emptyState");
  const historyContent = document.getElementById("historyContent");
  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const historyList = document.getElementById("historyList");
  const paginationTopEl = document.getElementById("paginationTop");
  const paginationBottomEl = document.getElementById("paginationBottom");

  const query = new URLSearchParams(window.location.search);
  const PAGE_SIZE = 10;
  let currentPage = Math.max(1, Number(query.get("page") || 1));
  let allOrders = [];

  function formatMoney(value){
    return `${Number(value || 0).toLocaleString("en-US")} VND`;
  }

  function statusClass(status){
    if(status === "Paid") return "pill-paid";
    if(status === "Pending Payment") return "pill-pending";
    if(status === "In Transit") return "pill-transit";
    if(status === "Delivered") return "pill-delivered";
    return "pill-pending";
  }

  function getFilteredOrders(){
    const searchText = searchInput.value.trim().toLowerCase();
    const statusValue = statusFilter.value;

    return allOrders.filter(function(order){
      const searchable = [
        order.id,
        order.deliveryAddress,
        order.serviceType,
        order.packageType,
        order.status,
        order.paymentStatus
      ].join(" ").toLowerCase();

      const matchesSearch = searchText === "" || searchable.includes(searchText);
      const matchesStatus = statusValue === "" || order.status === statusValue;
      return matchesSearch && matchesStatus;
    });
  }

  function updatePageUrl(page){
    const nextQuery = new URLSearchParams(window.location.search);
    if(page > 1){
      nextQuery.set("page", String(page));
    } else {
      nextQuery.delete("page");
    }

    const nextUrl = `${window.location.pathname}${nextQuery.toString() ? `?${nextQuery.toString()}` : ""}`;
    window.history.replaceState({}, "", nextUrl);
  }

  function setPage(page){
    currentPage = Math.max(1, page);
    updatePageUrl(currentPage);
    renderHistory();
  }

  function renderPagination(totalOrders){
    const totalPages = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE));
    currentPage = Math.min(currentPage, totalPages);

    if(totalPages <= 1){
      paginationTopEl.innerHTML = "";
      paginationBottomEl.innerHTML = "";
      return;
    }

    const start = (currentPage - 1) * PAGE_SIZE + 1;
    const end = Math.min(currentPage * PAGE_SIZE, totalOrders);
    const markup = `
      <div class="history-pagination-info">Showing ${start}–${end} of ${totalOrders}</div>
      <div class="history-pagination-actions">
        <button type="button" class="btn btn-outline btn-small" data-action="prev" ${currentPage === 1 ? "disabled" : ""}>Previous</button>
        <label class="history-page-jump">
          <span>Page</span>
          <input type="number" min="1" max="${totalPages}" value="${currentPage}" data-role="pageInput" aria-label="Page number">
        </label>
        <span class="history-pagination-page">of ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-small" data-action="go">Go</button>
        <button type="button" class="btn btn-outline btn-small" data-action="next" ${currentPage === totalPages ? "disabled" : ""}>Next</button>
      </div>
    `;

    paginationTopEl.innerHTML = markup;
    paginationBottomEl.innerHTML = markup;

    [paginationTopEl, paginationBottomEl].forEach(function(container){
      const prevButton = container.querySelector('[data-action="prev"]');
      const nextButton = container.querySelector('[data-action="next"]');
      const goButton = container.querySelector('[data-action="go"]');
      const pageInput = container.querySelector('[data-role="pageInput"]');

      prevButton.addEventListener("click", function(){
        if(currentPage > 1) setPage(currentPage - 1);
      });

      nextButton.addEventListener("click", function(){
        if(currentPage < totalPages) setPage(currentPage + 1);
      });

      goButton.addEventListener("click", function(){
        const requestedPage = Math.max(1, Math.min(totalPages, Number(pageInput.value || 1)));
        setPage(requestedPage);
      });

      pageInput.addEventListener("keydown", function(event){
        if(event.key === "Enter"){
          event.preventDefault();
          const requestedPage = Math.max(1, Math.min(totalPages, Number(pageInput.value || 1)));
          setPage(requestedPage);
        }
      });
    });
  }

  function renderHistory(){
    const orders = getFilteredOrders();

    if(orders.length === 0){
      historyList.innerHTML = `
        <div class="payment-empty">
          <strong>No matching orders</strong>
          <p class="mt-0">Try a different filter or create a new shipment.</p>
        </div>
      `;
      paginationTopEl.innerHTML = "";
      paginationBottomEl.innerHTML = "";
      return;
    }

    const totalPages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE));
    currentPage = Math.min(currentPage, totalPages);
    updatePageUrl(currentPage);
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const pagedOrders = orders.slice(startIndex, startIndex + PAGE_SIZE);

    historyList.innerHTML = pagedOrders.map(function(order){
      return `
        <button type="button" class="history-item" data-order="${order.id}">
          <div class="topline">
            <strong>${order.id}</strong>
            <span class="pill ${statusClass(order.status)}">${order.status}</span>
          </div>
          <div class="small text-muted">${order.deliveryAddress}</div>
          <div class="small text-muted">${order.serviceType} • ${formatMoney(order.estimatedFee)}</div>
        </button>
      `;
    }).join("");

    historyList.querySelectorAll(".history-item").forEach(function(item){
      item.addEventListener("click", function(){
        const orderId = item.getAttribute("data-order");
        window.location.href = `customer-order-details.html?order=${encodeURIComponent(orderId)}`;
      });
    });

    renderPagination(orders.length);
  }

  async function refreshPage(){
    allOrders = await CustomerApi.getOrders();

    if(allOrders.length === 0){
      emptyState.style.display = "block";
      historyContent.style.display = "none";
      return;
    }

    emptyState.style.display = "none";
    historyContent.style.display = "block";
    renderHistory();
  }

  searchInput.addEventListener("input", function(){
    currentPage = 1;
    updatePageUrl(currentPage);
    renderHistory();
  });

  statusFilter.addEventListener("change", function(){
    currentPage = 1;
    updatePageUrl(currentPage);
    renderHistory();
  });

  await refreshPage();
})();
