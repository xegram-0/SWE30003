/* Customer payment receipt page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "index.html";
    return;
  }

  const customer = user;
  const query = new URLSearchParams(window.location.search);
  const emptyState = document.getElementById("emptyState");
  const receiptContent = document.getElementById("receiptContent");
  const printButton = document.getElementById("printButton");

  const fields = {
    customerName: document.getElementById("customerName"),
    customerId: document.getElementById("customerId"),
    orderId: document.getElementById("orderId"),
    paidAt: document.getElementById("paidAt"),
    paymentMethod: document.getElementById("paymentMethod"),
    status: document.getElementById("status"),
    amountPaid: document.getElementById("amountPaid"),
    paymentNote: document.getElementById("paymentNote"),
    pickupSummary: document.getElementById("pickupSummary"),
    deliverySummary: document.getElementById("deliverySummary"),
    serviceSummary: document.getElementById("serviceSummary"),
    packageSummary: document.getElementById("packageSummary"),
    receiptMessage: document.getElementById("receiptMessage"),
    receiptCode: document.getElementById("receiptCode"),
    totalPaid: document.getElementById("totalPaid")
  };

  function formatMoney(value){
    return `${Number(value || 0).toLocaleString("en-US")} VND`;
  }

  function formatDate(value){
    if(!value) return "—";
    return new Date(value).toLocaleString();
  }

  function showEmptyState(){
    emptyState.style.display = "block";
    receiptContent.style.display = "none";
  }

  function showReceipt(order){
    emptyState.style.display = "none";
    receiptContent.style.display = "block";

    fields.customerName.textContent = customer ? customer.name : user.name;
    fields.customerId.textContent = customer ? customer.id : user.id;
    fields.orderId.textContent = order.id;
    fields.paidAt.textContent = formatDate(order.paidAt);
    fields.paymentMethod.textContent = order.paymentMethod || "—";
    fields.status.textContent = order.paymentStatus || order.status || "—";
    fields.amountPaid.textContent = formatMoney(order.estimatedFee);
    fields.paymentNote.textContent = order.paymentNote || "—";
    fields.pickupSummary.textContent = `${order.pickupName} • ${order.pickupAddress}`;
    fields.deliverySummary.textContent = `${order.deliveryName} • ${order.deliveryAddress}`;
    fields.serviceSummary.textContent = `${order.serviceType} • ${order.paymentMethod}`;
    fields.packageSummary.textContent = `${order.packageType} • ${order.weightKg} kg`;
    fields.receiptMessage.textContent =
      `This receipt confirms payment for order ${order.id}. Keep it for your records.`;
    fields.receiptCode.textContent = order.paymentReference || "-";
    fields.totalPaid.textContent = formatMoney(order.estimatedFee);
  }

  async function getOrderFromQuery(){
    const orderId = query.get("order");
    if(!orderId) return null;
    return CustomerApi.getOrder(orderId).catch(function(){
      return null;
    });
  }

  async function init(){
    const order = await getOrderFromQuery();

    if(!order || order.customerId !== user.id || order.paymentStatus !== "Paid"){
      showEmptyState();
      return;
    }

    showReceipt(order);
  }

  printButton.addEventListener("click", function(){
    window.print();
  });

  await init();
})();
