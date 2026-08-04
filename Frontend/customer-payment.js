/* Customer payment page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const customer = user;
  const emptyState = document.getElementById("emptyState");
  const paymentContent = document.getElementById("paymentContent");
  const alertBox = document.getElementById("alertBox");
  const orderTitle = document.getElementById("orderTitle");
  const orderSubtitle = document.getElementById("orderSubtitle");
  const customerNameEl = document.getElementById("customerName");
  const customerIdEl = document.getElementById("customerId");
  const amountDueEl = document.getElementById("amountDue");
  const pickupSummaryEl = document.getElementById("pickupSummary");
  const deliverySummaryEl = document.getElementById("deliverySummary");
  const serviceSummaryEl = document.getElementById("serviceSummary");
  const statusSummaryEl = document.getElementById("statusSummary");
  const payButton = document.getElementById("payButton");
  const paymentAction = payButton.closest(".order-actions");
  const paymentNoteInput = document.getElementById("paymentNote");
  const paymentNoteField = document.getElementById("paymentNoteField");
  const cardFields = document.getElementById("cardFields");
  const cashOption = document.getElementById("cashOption");
  const cardOption = document.getElementById("cardOption");
  const autofillCardButton = document.getElementById("autofillCardButton");
  const receiptBox = document.getElementById("receiptBox");
  const receiptCode = document.getElementById("receiptCode");
  const receiptText = document.getElementById("receiptText");
  const viewReceiptButton = document.getElementById("viewReceiptButton");
  const paymentFailureBox = document.getElementById("paymentFailureBox");
  const paymentFailureText = document.getElementById("paymentFailureText");
  const retryPaymentButton = document.getElementById("retryPaymentButton");

  const cardNameInput = document.getElementById("cardName");
  const cardNumberInput = document.getElementById("cardNumber");
  const cardExpiryInput = document.getElementById("cardExpiry");
  const cardCvvInput = document.getElementById("cardCvv");

  const fieldMap = {
    cardName: document.getElementById("field_cardName"),
    cardNumber: document.getElementById("field_cardNumber"),
    cardExpiry: document.getElementById("field_cardExpiry"),
    cardCvv: document.getElementById("field_cardCvv")
  };

  const query = new URLSearchParams(window.location.search);
  let selectedOrderId = query.get("order");
  let selectedMethod = "Cash";
  let orders = [];
  let selectedOrder = null;

  function showAlert(message){
    alertBox.textContent = message;
    alertBox.className = "alert show alert-error";
  }

  function hideAlert(){
    alertBox.className = "alert";
  }

  function clearCardErrors(){
    Object.values(fieldMap).forEach(function(field){
      field.classList.remove("has-error");
    });
  }

  function hidePaymentFailure(){
    paymentFailureBox.style.display = "none";
  }

  function showPaymentFailure(message){
    receiptBox.style.display = "none";
    paymentFailureText.textContent = message;
    paymentFailureBox.style.display = "grid";
    paymentFailureBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function setCardError(fieldKey){
    fieldMap[fieldKey].classList.add("has-error");
  }

  function statusClass(status){
    if(status === "Paid") return "pill-paid";
    if(status === "Pending Payment") return "pill-pending";
    if(status === "In Transit") return "pill-transit";
    if(status === "Delivered") return "pill-delivered";
    return "pill-pending";
  }

  function formatMoney(value){
    return `${Number(value || 0).toLocaleString("en-US")} VND`;
  }

  function formatDate(value){
    if(!value) return "—";
    return new Date(value).toLocaleDateString();
  }

  function getDigits(value, maxLength){
    return String(value || "").replace(/\D/g, "").slice(0, maxLength);
  }

  function formatCardNumber(value){
    const digits = getDigits(value, 16);
    const groups = digits.match(/.{1,4}/g);
    return groups ? groups.join(" ") : "";
  }

  function formatExpiry(value){
    const digits = getDigits(value, 4);
    if(digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }

  function demoExpiry(){
    const date = new Date();
    date.setFullYear(date.getFullYear() + 2);
    return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getFullYear()).slice(-2)}`;
  }

  function parseExpiry(value){
    const cleaned = String(value || "").trim();
    const match = cleaned.match(/^(\d{2})\/?(\d{2})$/);
    if(!match) return null;

    const month = Number(match[1]);
    const year = Number(`20${match[2]}`);
    if(month < 1 || month > 12) return null;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if(year < currentYear) return null;
    if(year === currentYear && month < currentMonth) return null;

    return { month, year };
  }

  function getSelectableOrder(){
    if(orders.length === 0) return null;
    if(selectedOrderId){
      const match = orders.find(order => order.id === selectedOrderId);
      if(match) return match;
    }
    const unpaid = orders.find(order => order.paymentStatus !== "Paid");
    return unpaid || orders[0];
  }

  function setPaymentMethod(method){
    selectedMethod = method;
    cashOption.classList.toggle("active", method === "Cash");
    cardOption.classList.toggle("active", method === "Card");
    cardFields.classList.toggle("show", method === "Card");
    if(method === "Cash"){
      clearCardErrors();
    }
    hidePaymentFailure();
    if(selectedOrder && selectedOrder.paymentStatus !== "Paid"){
      serviceSummaryEl.textContent = `${selectedOrder.serviceType} • ${selectedMethod}`;
    }
  }

  cardNumberInput.addEventListener("input", function(){
    cardNumberInput.value = formatCardNumber(cardNumberInput.value);
  });

  cardExpiryInput.addEventListener("input", function(){
    cardExpiryInput.value = formatExpiry(cardExpiryInput.value);
  });

  autofillCardButton.addEventListener("click", function(){
    cardNameInput.value = customer.name || user.name || "Customer One";
    cardNumberInput.value = "4242 4242 4242 4242";
    cardExpiryInput.value = demoExpiry();
    cardCvvInput.value = "123";
    clearCardErrors();
    hideAlert();
    hidePaymentFailure();
  });

  retryPaymentButton.addEventListener("click", function(){
    hidePaymentFailure();
    hideAlert();
    payButton.focus();
  });

  function updateOrderDetails(){
    if(!selectedOrder) return;

    customerNameEl.textContent = customer ? customer.name : user.name;
    customerIdEl.textContent = customer ? customer.id : user.id;
    amountDueEl.textContent = selectedOrder.paymentStatus === "Paid" ? "0 VND" : formatMoney(selectedOrder.estimatedFee);
    pickupSummaryEl.textContent = `${selectedOrder.pickupName} • ${formatDate(selectedOrder.submittedAt || selectedOrder.createdAt)}`;
    deliverySummaryEl.textContent = selectedOrder.deliveryAddress;
    serviceSummaryEl.textContent = `${selectedOrder.serviceType} • ${selectedOrder.paymentStatus === "Paid" ? selectedOrder.paymentMethod : selectedMethod}`;
    statusSummaryEl.textContent = selectedOrder.paymentStatus;

    orderTitle.textContent = selectedOrder.id;
    orderSubtitle.textContent = selectedOrder.paymentStatus === "Paid"
      ? "This order has already been paid."
      : "Complete the payment below to finalize this order.";

    const isPaid = selectedOrder.paymentStatus === "Paid";
    payButton.disabled = isPaid;
    paymentAction.style.display = isPaid ? "none" : "flex";
    paymentNoteField.style.display = isPaid ? "none" : "block";
    cashOption.style.display = isPaid ? "none" : "block";
    cardOption.style.display = isPaid ? "none" : "block";
    cardNameInput.disabled = isPaid;
    cardNumberInput.disabled = isPaid;
    cardExpiryInput.disabled = isPaid;
    cardCvvInput.disabled = isPaid;
    paymentNoteInput.disabled = isPaid;

    if(isPaid){
      cardFields.classList.remove("show");
    } else if(selectedOrder.paymentMethod === "Card"){
      setPaymentMethod("Card");
    } else {
      setPaymentMethod("Cash");
    }

    if(isPaid){
      hidePaymentFailure();
      receiptBox.style.display = "grid";
      receiptCode.textContent = selectedOrder.paymentReference || "-";
      receiptText.textContent = `Paid on ${selectedOrder.paidAt ? new Date(selectedOrder.paidAt).toLocaleString() : "unknown date"}.`;
      viewReceiptButton.href = `customer-receipt.html?order=${encodeURIComponent(selectedOrder.id)}`;
    } else {
      receiptBox.style.display = "none";
      hidePaymentFailure();
      receiptCode.textContent = "";
      receiptText.textContent = "";
    }
  }

  function validateCardDetails(){
    clearCardErrors();
    let valid = true;

    if(!Validate.required(cardNameInput.value)){
      setCardError("cardName");
      valid = false;
    }
    const cardDigits = getDigits(cardNumberInput.value, 16);
    if(cardDigits.length !== 16){
      setCardError("cardNumber");
      valid = false;
    }
    if(!parseExpiry(cardExpiryInput.value)){
      setCardError("cardExpiry");
      valid = false;
    }
    if(!/^\d{3,4}$/.test(cardCvvInput.value.trim())){
      setCardError("cardCvv");
      valid = false;
    }

    return valid;
  }

  async function loadOrders(){
    orders = await CustomerApi.getOrders();
    selectedOrder = getSelectableOrder();
    if(!selectedOrder){
      emptyState.style.display = "block";
      paymentContent.style.display = "none";
      return;
    }

    customerNameEl.textContent = customer ? customer.name : user.name;
    customerIdEl.textContent = customer ? customer.id : user.id;
    updateOrderDetails();
    paymentContent.style.display = "block";
  }

  cashOption.addEventListener("click", function(){
    if(selectedOrder && selectedOrder.paymentStatus === "Paid") return;
    setPaymentMethod("Cash");
  });

  cardOption.addEventListener("click", function(){
    if(selectedOrder && selectedOrder.paymentStatus === "Paid") return;
    setPaymentMethod("Card");
  });

  payButton.addEventListener("click", async function(){
    if(!selectedOrder){
      showAlert("Please select an order first.");
      return;
    }
    if(selectedOrder.paymentStatus === "Paid"){
      return;
    }

    hideAlert();
    hidePaymentFailure();

    if(selectedMethod === "Card" && !validateCardDetails()){
      showAlert("Please fix the highlighted card details.");
      showPaymentFailure("The card details were not accepted. Correct the highlighted fields or use the demo card autofill, then try again.");
      return;
    }

    try{
      const result = await CustomerApi.payOrder(selectedOrder.id, {
        method: selectedMethod,
        cardName: cardNameInput.value.trim(),
        cardNumber: cardNumberInput.value.trim(),
        cardExpiry: cardExpiryInput.value.trim(),
        note: paymentNoteInput.value.trim()
      });

      selectedOrder = result.order;
      orders = orders.map(function(order){
        return order.id === result.order.id ? result.order : order;
      });
      receiptBox.style.display = "grid";
      hidePaymentFailure();
      receiptCode.textContent = result.transactionId;
      receiptText.textContent = `Payment approved at ${new Date(result.paidAt).toLocaleString()}.`;
      viewReceiptButton.href = `customer-receipt.html?order=${encodeURIComponent(result.order.id)}`;
      orderSubtitle.textContent = "Payment complete.";
      payButton.disabled = true;
      updateOrderDetails();
    } catch(error){
      if(error.payload?.error === "already-paid"){
        showPaymentFailure("This order was already paid in another session. Refresh the page to view its completed payment details.");
      } else {
        showPaymentFailure("We could not complete the payment. Your order remains unpaid and no new receipt was created. Please try again.");
      }
    }
  });

  await loadOrders();
})();
