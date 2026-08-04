/* Customer freight-order booking page logic. */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  const orderForm = document.getElementById("orderForm");
  const bookingPage = document.querySelector(".booking-page");
  const bookingContent = document.getElementById("bookingContent");
  const alertBox = document.getElementById("alertBox");
  const submitButton = document.getElementById("submitButton");
  const autofillButton = document.getElementById("autofillButton");
  const confirmationPanel = document.getElementById("confirmationPanel");
  const confirmationText = document.getElementById("confirmationText");
  const confirmationStatus = document.getElementById("confirmationStatus");
  const confirmationRoute = document.getElementById("confirmationRoute");
  const confirmationCargo = document.getElementById("confirmationCargo");
  const confirmationVehicle = document.getElementById("confirmationVehicle");
  const confirmationService = document.getElementById("confirmationService");
  const confirmationTotal = document.getElementById("confirmationTotal");
  const payNowButton = document.getElementById("payNowButton");

  const inputs = {
    pickupName: document.getElementById("pickupName"),
    pickupPhone: document.getElementById("pickupPhone"),
    pickupCompany: document.getElementById("pickupCompany"),
    pickupAddress: document.getElementById("pickupAddress"),
    pickupCity: document.getElementById("pickupCity"),
    deliveryName: document.getElementById("deliveryName"),
    deliveryPhone: document.getElementById("deliveryPhone"),
    deliveryCompany: document.getElementById("deliveryCompany"),
    deliveryAddress: document.getElementById("deliveryAddress"),
    deliveryCity: document.getElementById("deliveryCity"),
    packageDescription: document.getElementById("packageDescription"),
    packageType: document.getElementById("packageType"),
    handlingUnit: document.getElementById("handlingUnit"),
    units: document.getElementById("units"),
    weightKg: document.getElementById("weightKg"),
    cargoCondition: document.getElementById("cargoCondition"),
    notes: document.getElementById("notes"),
    serviceType: document.getElementById("serviceType")
  };

  const quote = {
    origin: document.getElementById("quoteOrigin"),
    destination: document.getElementById("quoteDestination"),
    weight: document.getElementById("quoteWeight"),
    cargo: document.getElementById("quoteCargo"),
    transit: document.getElementById("quoteTransit"),
    fleet: document.getElementById("quoteFleet"),
    baseFee: document.getElementById("baseFee"),
    weightFee: document.getElementById("weightFee"),
    serviceFee: document.getElementById("serviceFee"),
    estimatedFee: document.getElementById("estimatedFee")
  };

  const fleet = {
    container: document.getElementById("fleetMatch"),
    vehicle: document.getElementById("matchedVehicle"),
    payload: document.getElementById("matchedPayload"),
    licence: document.getElementById("matchedLicence"),
    condition: document.getElementById("matchedCondition"),
    hint: document.getElementById("fleetMatchHint")
  };

  const fieldMap = {};
  [
    "pickupAddress", "pickupCity", "deliveryName", "deliveryPhone", "deliveryAddress",
    "deliveryCity", "packageDescription", "packageType", "handlingUnit", "units",
    "weightKg", "cargoCondition", "serviceType"
  ].forEach(function(key){
    fieldMap[key] = document.getElementById(`field_${key}`);
  });

  const vehicleConfigurations = Store.getVehicleConfigurations();
  const weightError = fieldMap.weightKg.querySelector(".error-text");
  let currentVehicleMatch = null;

  function showAlert(message){
    alertBox.textContent = message;
    alertBox.className = "alert show alert-error";
    alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function hideAlert(){
    alertBox.className = "alert";
  }

  function clearErrors(){
    Object.values(fieldMap).forEach(function(field){
      field.classList.remove("has-error");
    });
    weightError.textContent = "Enter a weight greater than 0.";
  }

  function setFieldError(key){
    fieldMap[key].classList.add("has-error");
  }

  function formatMoney(value){
    return `${Number(value || 0).toLocaleString("en-US")} VND`;
  }

  function serviceTransit(service){
    if(service === "Same Day") return "Same day";
    if(service === "Express") return "1–2 business days";
    if(service === "Standard") return "2–4 business days";
    return "—";
  }

  function vehicleSize(vehicle){
    const exact = vehicleConfigurations.find(function(configuration){
      return configuration.type === vehicle.type && configuration.size === vehicle.size;
    });
    if(exact) return exact.size;

    const payloadKg = Math.round(Number(vehicle.capacityTon || 0) * 1000);
    const matching = vehicleConfigurations.find(function(configuration){
      return configuration.type === vehicle.type &&
        payloadKg >= configuration.minPayloadKg && payloadKg <= configuration.maxPayloadKg;
    });
    return matching ? matching.size : (vehicle.size || "Unspecified");
  }

  function compatibleVehicleTypes(condition){
    if(condition === "Chilled" || condition === "Frozen"){
      return ["Refrigerated Truck"];
    }
    return ["Cargo Van", "Flatbed Truck", "Container Truck"];
  }

  function matchVehicle(weight, condition){
    if(!Number.isFinite(weight) || weight <= 0) return null;
    const compatibleTypes = compatibleVehicleTypes(condition);

    const availableVehicle = Store.getVehicles()
      .filter(function(vehicle){
        const capacityKg = Math.round(Number(vehicle.capacityTon || 0) * 1000);
        return vehicle.status !== "Maintenance" && compatibleTypes.includes(vehicle.type) && capacityKg >= weight;
      })
      .sort(function(left, right){
        return Number(left.capacityTon) - Number(right.capacityTon);
      })[0];

    if(availableVehicle){
      const capacityKg = Math.round(Number(availableVehicle.capacityTon || 0) * 1000);
      return {
        type: availableVehicle.type,
        size: vehicleSize(availableVehicle),
        capacityKg,
        minPayloadKg: 0,
        maxPayloadKg: capacityKg,
        licenceClasses: Store.getPossibleLicenseClasses(availableVehicle.type),
        available: true
      };
    }

    const configuredVehicle = vehicleConfigurations
      .filter(function(configuration){
        return compatibleTypes.includes(configuration.type) && configuration.maxPayloadKg >= weight;
      })
      .sort(function(left, right){
        return left.maxPayloadKg - right.maxPayloadKg;
      })[0];

    if(!configuredVehicle) return null;
    return {
      ...configuredVehicle,
      capacityKg: configuredVehicle.maxPayloadKg,
      licenceClasses: Store.getPossibleLicenseClasses(configuredVehicle.type),
      available: false
    };
  }

  function calculateFees(){
    const weight = Number(inputs.weightKg.value);
    if(!Number.isFinite(weight) || weight <= 0 || !inputs.serviceType.value || !currentVehicleMatch){
      return null;
    }

    const base = 25000;
    const weightCharge = Math.ceil(weight) * 5000;
    const serviceCharge = {
      Standard: 0,
      Express: 25000,
      "Same Day": 45000
    }[inputs.serviceType.value] || 0;
    const conditionCharge = {
      Ambient: 0,
      Fragile: 15000,
      Chilled: 40000,
      Frozen: 60000
    }[inputs.cargoCondition.value] || 0;

    return {
      base,
      weightCharge,
      serviceCharge: serviceCharge + conditionCharge,
      total: Math.round((base + weightCharge + serviceCharge + conditionCharge) / 1000) * 1000
    };
  }

  function renderVehicleMatch(){
    const weight = Number(inputs.weightKg.value);
    currentVehicleMatch = matchVehicle(weight, inputs.cargoCondition.value);
    fleet.container.classList.toggle("unmatched", weight > 0 && !currentVehicleMatch);

    if(!weight || weight <= 0){
      fleet.vehicle.textContent = "Enter cargo weight";
      fleet.payload.textContent = "—";
      fleet.licence.textContent = "—";
      fleet.condition.textContent = "—";
      fleet.hint.textContent = "Vehicle type and size are selected from the same payload rules used by manager vehicle setup.";
      return;
    }

    if(!currentVehicleMatch){
      const refrigerated = ["Chilled", "Frozen"].includes(inputs.cargoCondition.value);
      fleet.vehicle.textContent = "No compatible configuration";
      fleet.payload.textContent = refrigerated ? "Maximum 14,500 kg" : "Maximum 30,000 kg";
      fleet.licence.textContent = "—";
      fleet.condition.textContent = inputs.cargoCondition.value;
      fleet.hint.textContent = "Reduce the cargo weight or split this order into multiple vehicle loads.";
      return;
    }

    fleet.vehicle.textContent = `${currentVehicleMatch.type} · ${currentVehicleMatch.size}`;
    fleet.payload.textContent = `${currentVehicleMatch.capacityKg.toLocaleString("en-US")} kg`;
    fleet.licence.textContent = currentVehicleMatch.licenceClasses.join(" or ");
    fleet.condition.textContent = inputs.cargoCondition.value;
    fleet.hint.textContent = currentVehicleMatch.available
      ? "An operational manager-side vehicle matches this load. Final assignment is confirmed after review."
      : "This configuration matches manager payload rules; an available vehicle must be assigned after review.";
  }

  function updateQuote(){
    renderVehicleMatch();
    const weight = Number(inputs.weightKg.value);
    const fees = calculateFees();
    quote.origin.textContent = inputs.pickupCity.value.trim() || inputs.pickupAddress.value.trim() || "Not set";
    quote.destination.textContent = inputs.deliveryCity.value.trim() || inputs.deliveryAddress.value.trim() || "Not set";
    quote.weight.textContent = weight > 0 ? `${weight.toLocaleString("en-US")} kg` : "—";
    quote.cargo.textContent = inputs.packageType.value || "—";
    quote.transit.textContent = serviceTransit(inputs.serviceType.value);
    quote.fleet.textContent = currentVehicleMatch
      ? `${currentVehicleMatch.type} · ${currentVehicleMatch.size}`
      : (weight > 0 ? "No compatible vehicle" : "Enter cargo weight");
    quote.baseFee.textContent = fees ? formatMoney(fees.base) : "—";
    quote.weightFee.textContent = fees ? formatMoney(fees.weightCharge) : "—";
    quote.serviceFee.textContent = fees ? formatMoney(fees.serviceCharge) : "—";
    quote.estimatedFee.textContent = fees ? formatMoney(fees.total) : "—";
  }

  function populateCustomerInfo(){
    document.getElementById("customerName").textContent = user.name || "Customer";
    document.getElementById("customerId").textContent = user.id || "—";
    inputs.pickupName.value = user.name || "";
    inputs.pickupPhone.value = user.phone || "";
    inputs.pickupCompany.value = user.name || "";
  }

  function validateForm(){
    clearErrors();
    let valid = true;

    function requireText(key){
      if(!Validate.required(inputs[key].value)){
        setFieldError(key);
        valid = false;
      }
    }

    ["pickupAddress", "pickupCity", "deliveryName", "deliveryAddress", "deliveryCity",
      "packageDescription", "packageType", "handlingUnit", "cargoCondition", "serviceType"
    ].forEach(requireText);

    if(!Validate.phone(inputs.deliveryPhone.value)){
      setFieldError("deliveryPhone");
      valid = false;
    }
    if(!Number.isInteger(Number(inputs.units.value)) || Number(inputs.units.value) < 1){
      setFieldError("units");
      valid = false;
    }
    if(!Validate.positiveNumber(inputs.weightKg.value)){
      setFieldError("weightKg");
      valid = false;
    } else if(!currentVehicleMatch){
      setFieldError("weightKg");
      weightError.textContent = ["Chilled", "Frozen"].includes(inputs.cargoCondition.value)
        ? "Cold cargo exceeds the 14,500 kg refrigerated fleet limit."
        : "Cargo exceeds the 30,000 kg fleet limit.";
      valid = false;
    }

    return valid;
  }

  function orderPayload(){
    const fees = calculateFees();
    return {
      customerId: user.id,
      pickupName: inputs.pickupName.value,
      pickupPhone: inputs.pickupPhone.value,
      pickupCompany: inputs.pickupCompany.value.trim(),
      pickupStreet: inputs.pickupAddress.value.trim(),
      pickupCity: inputs.pickupCity.value.trim(),
      pickupAddress: `${inputs.pickupAddress.value.trim()}, ${inputs.pickupCity.value.trim()}`,
      deliveryName: inputs.deliveryName.value.trim(),
      deliveryPhone: inputs.deliveryPhone.value.trim(),
      deliveryCompany: inputs.deliveryCompany.value.trim(),
      deliveryStreet: inputs.deliveryAddress.value.trim(),
      deliveryCity: inputs.deliveryCity.value.trim(),
      deliveryAddress: `${inputs.deliveryAddress.value.trim()}, ${inputs.deliveryCity.value.trim()}`,
      packageType: inputs.packageType.value,
      packageDescription: inputs.packageDescription.value.trim(),
      handlingUnit: inputs.handlingUnit.value,
      units: Number(inputs.units.value),
      weightKg: Number(inputs.weightKg.value),
      cargoCondition: inputs.cargoCondition.value,
      vehicleType: currentVehicleMatch.type,
      vehicleSize: currentVehicleMatch.size,
      vehicleCapacityKg: currentVehicleMatch.capacityKg,
      requiredLicenseClasses: currentVehicleMatch.licenceClasses,
      serviceType: inputs.serviceType.value,
      paymentMethod: "Cash",
      notes: inputs.notes.value.trim(),
      estimatedFee: fees.total
    };
  }

  function renderConfirmation(order){
    bookingContent.style.display = "none";
    bookingPage.classList.add("confirmation-active");
    confirmationPanel.classList.add("show");
    const submittedAt = new Date(order.submittedAt || order.createdAt).toLocaleString();
    const unitCount = Number(order.units || 1);
    const handlingUnit = order.handlingUnit || "unit";
    confirmationText.textContent = `${order.id} was submitted on ${submittedAt}. Review the details below, then continue to payment.`;
    confirmationStatus.textContent = order.status || "Pending payment";
    confirmationRoute.textContent = `${order.pickupCity || order.pickupAddress} → ${order.deliveryCity || order.deliveryAddress}`;
    confirmationCargo.textContent = `${unitCount} ${handlingUnit}${unitCount === 1 ? "" : "s"} · ${Number(order.weightKg).toLocaleString("en-US")} kg · ${order.cargoCondition || "Ambient"}`;
    confirmationVehicle.textContent = `${order.vehicleType || "Manager selection"} · ${order.vehicleSize || "To be confirmed"}`;
    confirmationService.textContent = `${order.serviceType} · ${serviceTransit(order.serviceType)}`;
    confirmationTotal.textContent = formatMoney(order.estimatedFee);
    payNowButton.href = `customer-payment.html?order=${encodeURIComponent(order.id)}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm(){
    orderForm.reset();
    hideAlert();
    clearErrors();
    bookingPage.classList.remove("confirmation-active");
    confirmationPanel.classList.remove("show");
    bookingContent.style.display = "grid";
    inputs.units.value = "1";
    inputs.cargoCondition.value = "Ambient";
    populateCustomerInfo();
    updateQuote();
  }

  function autofillDemoOrder(){
    inputs.pickupCompany.value = "SmartFM Customer Warehouse";
    inputs.pickupAddress.value = "88 Nguyen Hue, District 1";
    inputs.pickupCity.value = "Ho Chi Minh City";
    inputs.deliveryName.value = "Nguyen Thi Mai";
    inputs.deliveryPhone.value = "0908 123 456";
    inputs.deliveryCompany.value = "Binh Duong Distribution Centre";
    inputs.deliveryAddress.value = "19 Dai Lo Binh Duong, Thu Dau Mot";
    inputs.deliveryCity.value = "Binh Duong";
    inputs.packageDescription.value = "Packaged consumer electronics";
    inputs.packageType.value = "Medium Parcel";
    inputs.handlingUnit.value = "Pallet";
    inputs.units.value = "2";
    inputs.weightKg.value = "850";
    inputs.cargoCondition.value = "Ambient";
    inputs.notes.value = "Call before arrival. Loading dock access from Gate 2.";
    inputs.serviceType.value = "Express";
    hideAlert();
    clearErrors();
    updateQuote();
  }

  autofillButton.addEventListener("click", autofillDemoOrder);

  Object.values(inputs).forEach(function(input){
    input.addEventListener("input", updateQuote);
    input.addEventListener("change", updateQuote);
  });

  orderForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();
    updateQuote();

    if(!validateForm()){
      showAlert("Please fix the highlighted route, cargo, and service details.");
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Creating order…";

    try{
      const order = await CustomerApi.createOrder(orderPayload());
      renderConfirmation(order);
    } catch(error){
      showAlert("We could not create the order right now. Please try again.");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Create order";
    }
  });

  resetForm();
})();
