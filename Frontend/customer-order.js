/* Customer order creation page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const customer = user;
  const orderForm = document.getElementById("orderForm");
  const alertBox = document.getElementById("alertBox");
  const submitButton = document.getElementById("submitButton");
  const confirmationPanel = document.getElementById("confirmationPanel");
  const confirmationText = document.getElementById("confirmationText");
  const confirmationSummary = document.getElementById("confirmationSummary");
  const payNowButton = document.getElementById("payNowButton");
  const newOrderButton = document.getElementById("newOrderButton");
  const autofillButton = document.getElementById("autofillButton");

  const pickupNameInput = document.getElementById("pickupName");
  const pickupPhoneInput = document.getElementById("pickupPhone");
  const pickupDateInput = document.getElementById("pickupDate");
  const pickupAddressInput = document.getElementById("pickupAddress");
  const deliveryNameInput = document.getElementById("deliveryName");
  const deliveryPhoneInput = document.getElementById("deliveryPhone");
  const deliveryAddressInput = document.getElementById("deliveryAddress");
  const packageTypeInput = document.getElementById("packageType");
  const weightKgInput = document.getElementById("weightKg");
  const packageDescriptionInput = document.getElementById("packageDescription");
  const serviceTypeInput = document.getElementById("serviceType");
  const notesInput = document.getElementById("notes");

  const estimatedFeeEl = document.getElementById("estimatedFee");
  const estimatedDeliveryEl = document.getElementById("estimatedDelivery");
  const customerNameEl = document.getElementById("customerName");
  const customerIdEl = document.getElementById("customerId");

  const fieldMap = {
    pickupDate: document.getElementById("field_pickupDate"),
    pickupAddress: document.getElementById("field_pickupAddress"),
    deliveryName: document.getElementById("field_deliveryName"),
    deliveryPhone: document.getElementById("field_deliveryPhone"),
    deliveryAddress: document.getElementById("field_deliveryAddress"),
    packageType: document.getElementById("field_packageType"),
    weightKg: document.getElementById("field_weightKg"),
    packageDescription: document.getElementById("field_packageDescription"),
    serviceType: document.getElementById("field_serviceType")
  };

  function showAlert(message){
    alertBox.textContent = message;
    alertBox.className = "alert show alert-error";
  }

  function hideAlert(){
    alertBox.className = "alert";
  }

  function clearErrors(){
    Object.values(fieldMap).forEach(function(field){
      field.classList.remove("has-error");
    });
  }

  function setFieldError(fieldKey){
    fieldMap[fieldKey].classList.add("has-error");
  }

  function todayString(){
    const today = new Date();
    const offset = today.getTimezoneOffset();
    const local = new Date(today.getTime() - (offset * 60 * 1000));
    return local.toISOString().slice(0, 10);
  }

  function futureDate(daysAhead){
    const date = new Date();
    date.setDate(date.getDate() + daysAhead);
    const offset = date.getTimezoneOffset();
    const local = new Date(date.getTime() - (offset * 60 * 1000));
    return local.toISOString().slice(0, 10);
  }

  function isTodayOrFuture(dateString){
    if(!dateString) return false;
    return dateString >= todayString();
  }

  function getServiceDeliveryLabel(serviceType){
    if(serviceType === "Express") return "1-2 business days";
    if(serviceType === "Same Day") return "Same day";
    return "2-4 business days";
  }

  function estimateFee(){
    const weight = Number(weightKgInput.value);
    if(!Validate.positiveNumber(weightKgInput.value) || !serviceTypeInput.value){
      return null;
    }

    const baseFee = 25000;
    const weightFee = Math.ceil(weight) * 5000;
    const serviceFee = {
      Standard: 0,
      Express: 25000,
      "Same Day": 45000
    }[serviceTypeInput.value] || 0;

    return Math.round((baseFee + weightFee + serviceFee) / 1000) * 1000;
  }

  function renderEstimate(){
    const fee = estimateFee();
    estimatedFeeEl.textContent = fee ? `${fee.toLocaleString("en-US")} VND` : "—";
    estimatedDeliveryEl.textContent = serviceTypeInput.value
      ? getServiceDeliveryLabel(serviceTypeInput.value)
      : "—";
  }

  function populateCustomerInfo(){
    const profile = customer || { name: user.name, phone: "", id: user.id };
    customerNameEl.textContent = profile.name || user.name;
    customerIdEl.textContent = profile.id || user.id;
    pickupNameInput.value = profile.name || user.name;
    pickupPhoneInput.value = profile.phone || "";
  }

  function renderConfirmation(order){
    orderForm.style.display = "none";
    confirmationPanel.classList.add("show");
    confirmationText.textContent = `Your order ${order.id} has been saved and is now awaiting payment.`;
    payNowButton.href = `customer-payment.html?order=${encodeURIComponent(order.id)}`;
    confirmationSummary.innerHTML = `
      <div class="summary-row"><span>Pickup date</span><strong>${order.pickupDate}</strong></div>
      <div class="summary-row"><span>Delivery address</span><strong>${order.deliveryAddress}</strong></div>
      <div class="summary-row"><span>Service</span><strong>${order.serviceType}</strong></div>
      <div class="summary-row"><span>Total</span><strong>${order.estimatedFee.toLocaleString("en-US")} VND</strong></div>
    `;
  }

  function resetForm(){
    orderForm.reset();
    hideAlert();
    clearErrors();
    populateCustomerInfo();
    pickupDateInput.value = todayString();
    renderEstimate();
    confirmationPanel.classList.remove("show");
    orderForm.style.display = "";
  }

  function autofillDemoOrder(){
    const samplePickups = [
      "88 Nguyen Hue, District 1, Ho Chi Minh City",
      "12 Le Loi, District 3, Ho Chi Minh City",
      "45 Vo Van Tan, District 10, Ho Chi Minh City"
    ];
    const sampleDeliveries = [
      "27 Nguyen Trai, District 5, Ho Chi Minh City",
      "102 Tran Hung Dao, District 1, Ho Chi Minh City",
      "19 Pham Viet Chanh, Binh Thanh, Ho Chi Minh City"
    ];
    const sampleNotes = [
      "Leave package at reception if recipient is unavailable.",
      "Handle with care. Call before arriving.",
      "Call upon arrival and confirm delivery PIN."
    ];

    populateCustomerInfo();
    pickupDateInput.value = futureDate(1);
    pickupAddressInput.value = samplePickups[Math.floor(Math.random() * samplePickups.length)];
    deliveryNameInput.value = "Nguyen Thi Mai";
    deliveryPhoneInput.value = "0908 123 456";
    deliveryAddressInput.value = sampleDeliveries[Math.floor(Math.random() * sampleDeliveries.length)];
    packageTypeInput.value = "Small Parcel";
    weightKgInput.value = "3.5";
    packageDescriptionInput.value = "Prototype demo parcel with documents and small accessories.";
    serviceTypeInput.value = "Express";
    notesInput.value = sampleNotes[Math.floor(Math.random() * sampleNotes.length)];

    hideAlert();
    clearErrors();
    renderEstimate();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  populateCustomerInfo();
  pickupDateInput.min = todayString();
  pickupDateInput.value = todayString();
  renderEstimate();

  [weightKgInput, serviceTypeInput].forEach(function(input){
    input.addEventListener("input", renderEstimate);
    input.addEventListener("change", renderEstimate);
  });

  newOrderButton.addEventListener("click", function(){
    resetForm();
  });

  autofillButton.addEventListener("click", function(){
    autofillDemoOrder();
  });

  orderForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();
    clearErrors();

    const pickupDate = pickupDateInput.value;
    const pickupAddress = pickupAddressInput.value.trim();
    const deliveryName = deliveryNameInput.value.trim();
    const deliveryPhone = deliveryPhoneInput.value.trim();
    const deliveryAddress = deliveryAddressInput.value.trim();
    const packageType = packageTypeInput.value;
    const weightKg = weightKgInput.value.trim();
    const packageDescription = packageDescriptionInput.value.trim();
    const serviceType = serviceTypeInput.value;
    const notes = notesInput.value.trim();

    let isValid = true;

    if(!isTodayOrFuture(pickupDate)){
      setFieldError("pickupDate");
      isValid = false;
    }
    if(!Validate.required(pickupAddress)){
      setFieldError("pickupAddress");
      isValid = false;
    }
    if(!Validate.required(deliveryName)){
      setFieldError("deliveryName");
      isValid = false;
    }
    if(!Validate.required(deliveryPhone) || !Validate.phone(deliveryPhone)){
      setFieldError("deliveryPhone");
      isValid = false;
    }
    if(!Validate.required(deliveryAddress)){
      setFieldError("deliveryAddress");
      isValid = false;
    }
    if(!Validate.required(packageType)){
      setFieldError("packageType");
      isValid = false;
    }
    if(!Validate.positiveNumber(weightKg)){
      setFieldError("weightKg");
      isValid = false;
    }
    if(!Validate.required(packageDescription)){
      setFieldError("packageDescription");
      isValid = false;
    }
    if(!Validate.required(serviceType)){
      setFieldError("serviceType");
      isValid = false;
    }

    if(!isValid){
      showAlert("Please fix the highlighted fields before creating the order.");
      return;
    }

    submitButton.disabled = true;

    try{
      const estimatedFee = estimateFee();
      const order = await CustomerApi.createOrder({
        customerId: user.id,
        pickupName: pickupNameInput.value,
        pickupPhone: pickupPhoneInput.value,
        pickupDate,
        pickupAddress,
        deliveryName,
        deliveryPhone,
        deliveryAddress,
        packageType,
        packageDescription,
        weightKg,
        serviceType,
        paymentMethod: "Cash",
        notes,
        estimatedFee
      });

      renderConfirmation(order);
    } catch(error){
      showAlert("We could not create the order right now. Please try again.");
    } finally {
      submitButton.disabled = false;
    }
  });
})();
