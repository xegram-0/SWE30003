/* Customer order details page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const emptyState = document.getElementById("emptyState");
  const detailsContent = document.getElementById("detailsContent");
  const query = new URLSearchParams(window.location.search);
  const orderId = query.get("order");

  const fields = {
    orderId: document.getElementById("orderId"),
    orderStatus: document.getElementById("orderStatus"),
    paymentSummary: document.getElementById("paymentSummary"),
    amountSummary: document.getElementById("amountSummary"),
    createdSummary: document.getElementById("createdSummary"),
    pickupSummary: document.getElementById("pickupSummary"),
    deliverySummary: document.getElementById("deliverySummary"),
    serviceSummary: document.getElementById("serviceSummary"),
    packageSummary: document.getElementById("packageSummary"),
    notesSummary: document.getElementById("notesSummary"),
    timeline: document.getElementById("timeline"),
    primaryActionButton: document.getElementById("primaryActionButton"),
    receiptButton: document.getElementById("receiptButton"),
    detailsBannerText: document.getElementById("detailsBannerText"),
    detailsStatusPill: document.getElementById("detailsStatusPill")
  };

  function formatMoney(value){
    return `${Number(value || 0).toLocaleString("en-US")} VND`;
  }

  function formatDate(value){
    if(!value) return "—";
    return new Date(value).toLocaleString();
  }

  function getTrackingStage(order){
    if(order.status === "Delivered") return 4;
    if(order.status === "In Transit") return 3;
    if(order.paymentStatus === "Paid") return 2;
    return 1;
  }

  function getTrackingSteps(order){
    const current = getTrackingStage(order);
    return [
      { label: "Order created", active: current >= 1, detail: `Created ${formatDate(order.createdAt)}` },
      { label: "Payment confirmed", active: current >= 2, detail: order.paymentStatus === "Paid" ? `Paid ${formatDate(order.paidAt)}` : "Waiting for payment" },
      { label: "In transit", active: current >= 3, detail: order.status === "In Transit" ? "Shipment is in transit" : "Not dispatched yet" },
      { label: "Delivered", active: current >= 4, detail: order.status === "Delivered" ? "Delivered to the destination" : "Delivery pending" }
    ];
  }

  function statusClass(status){
    if(status === "Paid") return "pill-paid";
    if(status === "Pending Payment") return "pill-pending";
    if(status === "In Transit") return "pill-transit";
    if(status === "Delivered") return "pill-delivered";
    return "pill-pending";
  }

  function showEmptyState(){
    emptyState.style.display = "block";
    detailsContent.style.display = "none";
  }

  function renderDetails(order){
    emptyState.style.display = "none";
    detailsContent.style.display = "block";

    const isArchived = order.paymentStatus === "Paid" || order.status === "Delivered";
    fields.detailsBannerText.textContent = isArchived
      ? "Archived order summary with its full tracking history and receipt."
      : "Active order summary with payment and tracking progress.";
    fields.detailsStatusPill.textContent = order.status;
    fields.detailsStatusPill.className = `pill ${statusClass(order.status)}`;

    fields.orderId.textContent = order.id;
    fields.orderStatus.textContent = order.status;
    fields.paymentSummary.textContent = `${order.paymentMethod} • ${order.paymentStatus}`;
    fields.amountSummary.textContent = formatMoney(order.estimatedFee);
    fields.createdSummary.textContent = formatDate(order.createdAt);
    fields.pickupSummary.textContent = `${order.pickupName} • ${order.pickupAddress}`;
    fields.deliverySummary.textContent = `${order.deliveryName} • ${order.deliveryAddress}`;
    fields.serviceSummary.textContent = `${order.packageType} • ${order.serviceType}`;
    fields.packageSummary.textContent = `${order.weightKg} kg • ${order.packageDescription}`;
    fields.notesSummary.textContent = order.notes ? `Notes: ${order.notes}` : "No special notes were added.";

    const steps = getTrackingSteps(order);
    fields.timeline.innerHTML = steps.map(function(step, index){
      return `
        <div class="timeline-step ${step.active ? "active" : ""}">
          <div class="timeline-marker">${index + 1}</div>
          <div class="timeline-body">
            <strong>${step.label}</strong>
            <p>${step.detail}</p>
          </div>
        </div>
      `;
    }).join("");

    if(order.paymentStatus === "Paid"){
      fields.primaryActionButton.style.display = "none";
      fields.receiptButton.style.display = "inline-flex";
      fields.receiptButton.href = `customer-receipt.html?order=${encodeURIComponent(order.id)}`;
      fields.orderStatus.textContent = `${order.status} • Archived`;
    } else {
      fields.receiptButton.style.display = "none";
      fields.primaryActionButton.style.display = "inline-flex";
      fields.primaryActionButton.href = `customer-payment.html?order=${encodeURIComponent(order.id)}`;
      fields.primaryActionButton.textContent = "Continue payment";
      fields.orderStatus.textContent = order.status;
    }
  }

  async function init(){
    if(!orderId){
      showEmptyState();
      return;
    }

    const order = await CustomerApi.getOrder(orderId).catch(function(){
      return null;
    });
    if(!order || order.customerId !== user.id){
      showEmptyState();
      return;
    }

    renderDetails(order);
  }

  await init();
})();
