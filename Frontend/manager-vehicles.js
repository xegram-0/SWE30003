/* Vehicle Management page logic */
 
const badgeClassByStatus = {
  Available: "badge-available",
  Assigned: "badge-assigned",
  Maintenance: "badge-maintenance"
};
 
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const vehicleRows = document.getElementById("vehicleRows");

Store.updateExpiredDrivers();
/* ---------- Render table ---------- */
 
function renderVehicleTable(){
  const searchText = searchInput.value.trim().toLowerCase();
  const statusValue = statusFilter.value;
 
  let vehicles = Store.getVehicles();
 
  vehicles = vehicles.filter(function(vehicle){
    const searchable = (
      vehicle.plate + " " + vehicle.type + " " + inferVehicleSize(vehicle) + " " + vehicle.branch
    ).toLowerCase();
    const matchesSearch = searchText === "" || searchable.includes(searchText);
    const matchesStatus = statusValue === "" || vehicle.status === statusValue;
    return matchesSearch && matchesStatus;
  });
 
  if(vehicles.length === 0){
    vehicleRows.innerHTML = `<tr class="empty-row"><td colspan="9">No vehicles found.</td></tr>`;
    return;
  }
 
  vehicleRows.innerHTML = vehicles.map(function(vehicle){
    const driver = vehicle.assignedDriver ? Store.getDriver(vehicle.assignedDriver) : null;
    const driverName = driver ? driver.name : "—";
    const badgeClass = badgeClassByStatus[vehicle.status];
    const assignDisabled = vehicle.status === "Maintenance" ? "disabled" : "";
 
    return `
      <tr>
        <td><strong>${vehicle.plate}</strong></td>
        <td>${vehicle.type}</td>
        <td>${inferVehicleSize(vehicle)}</td>
        <td>${vehicle.manufacturer}</td>
        <td>${vehiclePayloadKg(vehicle).toLocaleString()} kg</td>
        <td>${vehicle.branch}</td>
        <td><span class="badge ${badgeClass}">${vehicle.status}</span></td>
        <td>${driverName}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-outline btn-small" onclick="openAssignModal('${vehicle.plate}')" ${assignDisabled}>Assign</button>
            <button class="btn btn-outline btn-small" onclick="openVehicleModal('${vehicle.plate}')">Edit</button>
            <button class="btn btn-danger btn-small" onclick="openDeleteModal('${vehicle.plate}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}
 
searchInput.addEventListener("input", renderVehicleTable);
statusFilter.addEventListener("change", renderVehicleTable);
 
/* ---------- Add / Edit vehicle modal ---------- */
 
const vehicleModal = document.getElementById("vehicleModal");
const vehicleForm = document.getElementById("vehicleForm");
const editingPlateInput = document.getElementById("editingPlate");
 
const plateInput = document.getElementById("plate");
const autoFillPlateButton = document.getElementById("autoFillPlateButton");
const typeInput = document.getElementById("type");
const sizeInput = document.getElementById("size");
const capacityInput = document.getElementById("capacity");
const payloadRange = document.getElementById("payloadRange");
const manufacturerInput = document.getElementById("manufacturer");
const branchInput = document.getElementById("branch");
const statusInput = document.getElementById("status");
 
function clearVehicleFormErrors(){
  ["field_plate", "field_type", "field_size", "field_capacity", "field_manufacturer", "field_branch"].forEach(function(id){
    document.getElementById(id).classList.remove("has-error");
  });
}

function randomInteger(min, max){
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(items){
  return items[randomInteger(0, items.length - 1)];
}

const vehicleConfigurations = [
  { type: "Cargo Van", size: "Small", minPayloadKg: 500, maxPayloadKg: 950 },
  { type: "Cargo Van", size: "Medium", minPayloadKg: 1000, maxPayloadKg: 1500 },
  { type: "Cargo Van", size: "Large", minPayloadKg: 1500, maxPayloadKg: 2500 },
  { type: "Flatbed Truck", size: "Light", minPayloadKg: 2000, maxPayloadKg: 3500 },
  { type: "Flatbed Truck", size: "Medium", minPayloadKg: 4000, maxPayloadKg: 8000 },
  { type: "Flatbed Truck", size: "Heavy", minPayloadKg: 9000, maxPayloadKg: 15000 },
  { type: "Refrigerated Truck", size: "Light", minPayloadKg: 1500, maxPayloadKg: 2500 },
  { type: "Refrigerated Truck", size: "Medium", minPayloadKg: 3000, maxPayloadKg: 7000 },
  { type: "Refrigerated Truck", size: "Heavy", minPayloadKg: 8000, maxPayloadKg: 14500 },
  { type: "Container Truck", size: "20-foot container", minPayloadKg: 20000, maxPayloadKg: 24000 },
  { type: "Container Truck", size: "40-foot container", minPayloadKg: 25000, maxPayloadKg: 30000 }
];

const manufacturersByVehicleType = {
  "Cargo Van": ["THACO", "Hyundai", "Kia", "Toyota", "Ford", "Suzuki", "VinFast"],
  "Flatbed Truck": [
    "THACO", "Isuzu", "Hino", "Hyundai", "Foton", "Sinotruk/Howo",
    "Dongfeng", "JAC", "UD Trucks", "Daewoo Trucks"
  ],
  "Refrigerated Truck": [
    "THACO", "Isuzu", "Hino", "Hyundai", "Kia", "Mitsubishi Fuso",
    "Foton", "IVECO", "JAC"
  ],
  "Container Truck": [
    "THACO", "Isuzu", "Hino", "Hyundai", "Mitsubishi Fuso", "Foton",
    "IVECO", "Sinotruk/Howo", "Dongfeng", "JAC", "UD Trucks", "Daewoo Trucks"
  ]
};

function configurationsForType(type){
  return vehicleConfigurations.filter(function(configuration){
    return configuration.type === type;
  });
}

function selectedVehicleConfiguration(){
  return vehicleConfigurations.find(function(configuration){
    return configuration.type === typeInput.value && configuration.size === sizeInput.value;
  }) || null;
}

function vehiclePayloadKg(vehicle){
  return Math.round(Number(vehicle.capacityTon || 0) * 1000);
}

function inferVehicleSize(vehicle){
  const configurations = configurationsForType(vehicle.type);
  if(configurations.some(function(configuration){ return configuration.size === vehicle.size; })){
    return vehicle.size;
  }

  const payloadKg = vehiclePayloadKg(vehicle);
  const matching = configurations.find(function(configuration){
    return payloadKg >= configuration.minPayloadKg && payloadKg <= configuration.maxPayloadKg;
  });
  if(matching) return matching.size;
  if(configurations.length === 0) return "—";

  return configurations.reduce(function(nearest, configuration){
    const distance = payloadKg < configuration.minPayloadKg
      ? configuration.minPayloadKg - payloadKg
      : payloadKg - configuration.maxPayloadKg;
    const nearestDistance = payloadKg < nearest.minPayloadKg
      ? nearest.minPayloadKg - payloadKg
      : payloadKg - nearest.maxPayloadKg;
    return distance < nearestDistance ? configuration : nearest;
  }).size;
}

function updatePayloadConstraints(){
  const configuration = selectedVehicleConfiguration();
  if(!configuration){
    capacityInput.removeAttribute("min");
    capacityInput.removeAttribute("max");
    capacityInput.placeholder = "Select type and size first";
    payloadRange.textContent = "Select a vehicle type and size to see its payload range.";
    return;
  }

  capacityInput.min = configuration.minPayloadKg;
  capacityInput.max = configuration.maxPayloadKg;
  capacityInput.placeholder = `${configuration.minPayloadKg.toLocaleString()}–${configuration.maxPayloadKg.toLocaleString()}`;
  payloadRange.textContent = `Allowed payload: ${configuration.minPayloadKg.toLocaleString()}–${configuration.maxPayloadKg.toLocaleString()} kg.`;
}

function populateSizeOptions(selectedSize){
  const configurations = configurationsForType(typeInput.value);
  sizeInput.innerHTML = `<option value="">${configurations.length ? "Select size..." : "Select type first..."}</option>`;
  configurations.forEach(function(configuration){
    const option = document.createElement("option");
    option.value = configuration.size;
    option.textContent = configuration.size;
    sizeInput.appendChild(option);
  });
  sizeInput.value = selectedSize || "";
  updatePayloadConstraints();
}

function generateLicensePlate(){
  const region = randomInteger(10, 99);
  const letter = String.fromCharCode(randomInteger(65, 90));
  const serialLength = randomInteger(4, 5);
  const serial = String(randomInteger(0, (10 ** serialLength) - 1)).padStart(serialLength, "0");
  const formattedSerial = serialLength === 4
    ? serial
    : `${serial.slice(0, 3)}.${serial.slice(3)}`;
  return `${region}${letter}-${formattedSerial}`;
}

function generateUnusedLicensePlate(excludedPlate){
  for(let attempt = 0; attempt < 100; attempt += 1){
    const plate = generateLicensePlate();
    if(plate !== excludedPlate && !Store.isPlateTaken(plate, null)) return plate;
  }
  return null;
}

function autoFillVehicleDetails(){
  const generatedPlate = generateUnusedLicensePlate(plateInput.value.trim().toUpperCase());
  if(!generatedPlate) return false;

  const alternativeConfigurations = vehicleConfigurations.filter(function(configuration){
    return configuration.type !== typeInput.value || configuration.size !== sizeInput.value;
  });
  const configuration = randomItem(
    alternativeConfigurations.length ? alternativeConfigurations : vehicleConfigurations
  );
  const payloadSteps = Math.floor(
    (configuration.maxPayloadKg - configuration.minPayloadKg) / 50
  );
  const branches = Array.from(branchInput.options)
    .map(function(option){ return option.value; })
    .filter(Boolean);

  plateInput.value = generatedPlate;
  typeInput.value = configuration.type;
  populateSizeOptions(configuration.size);
  capacityInput.value = configuration.minPayloadKg + (randomInteger(0, payloadSteps) * 50);
  manufacturerInput.value = randomItem(manufacturersByVehicleType[configuration.type]);
  branchInput.value = randomItem(branches);
  statusInput.value = randomItem(["Available", "Maintenance"]);
  clearVehicleFormErrors();
  return true;
}
 
function openVehicleModal(plateToEdit){
  vehicleForm.reset();
  clearVehicleFormErrors();
 
  if(plateToEdit){
    const vehicle = Store.getVehicle(plateToEdit);
    document.getElementById("vehicleModalTitle").textContent = "Edit vehicle";
    editingPlateInput.value = plateToEdit;
    plateInput.value = vehicle.plate;
    typeInput.value = vehicle.type;
    populateSizeOptions(inferVehicleSize(vehicle));
    capacityInput.value = vehiclePayloadKg(vehicle);
    const matchingManufacturer = Array.from(manufacturerInput.options).find(function(option){
      return option.value.toLowerCase() === String(vehicle.manufacturer).toLowerCase();
    });
    manufacturerInput.value = matchingManufacturer
      ? matchingManufacturer.value
      : (vehicle.manufacturer === "Ford Transit" ? "Ford" : "Other");
    branchInput.value = vehicle.branch;
    statusInput.value = (vehicle.status === "Assigned") ? "Available" : vehicle.status;
    autoFillPlateButton.hidden = true;
  } else {
    document.getElementById("vehicleModalTitle").textContent = "Add vehicle";
    editingPlateInput.value = "";
    populateSizeOptions("");
    statusInput.value = "Available";
    autoFillPlateButton.hidden = false;
  }
 
  vehicleModal.classList.add("show");
}
 
function closeVehicleModal(){
  vehicleModal.classList.remove("show");
}
 
document.getElementById("addVehicleButton").addEventListener("click", function(){
  openVehicleModal(null);
});
document.getElementById("closeVehicleModal").addEventListener("click", closeVehicleModal);
document.getElementById("cancelVehicleModal").addEventListener("click", closeVehicleModal);

autoFillPlateButton.addEventListener("click", function(){
  if(!autoFillVehicleDetails()){
    showToast("Could not generate an unused license plate. Try again.", false);
    return;
  }

  showToast("Vehicle details auto-filled. Click again for another option.", true);
});

plateInput.addEventListener("input", function(){
  plateInput.value = plateInput.value.toUpperCase();
});

typeInput.addEventListener("change", function(){
  populateSizeOptions("");
  capacityInput.value = "";
});

sizeInput.addEventListener("change", function(){
  updatePayloadConstraints();
  const configuration = selectedVehicleConfiguration();
  const payload = Number(capacityInput.value);
  if(configuration && capacityInput.value && (
    payload < configuration.minPayloadKg || payload > configuration.maxPayloadKg
  )){
    capacityInput.value = "";
  }
});
 
vehicleForm.addEventListener("submit", function(event){
  event.preventDefault();
  clearVehicleFormErrors();
 
  const editingPlate = editingPlateInput.value || null;
  const plateValue = plateInput.value.trim().toUpperCase();
 
  let isValid = true;
 
  if(!Validate.required(plateValue) || !Validate.plate(plateValue) || Store.isPlateTaken(plateValue, editingPlate)){
    document.getElementById("field_plate").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(typeInput.value)){
    document.getElementById("field_type").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(sizeInput.value)){
    document.getElementById("field_size").classList.add("has-error");
    isValid = false;
  }
  const selectedConfiguration = selectedVehicleConfiguration();
  const payloadKg = Number(capacityInput.value);
  if(
    !selectedConfiguration ||
    !Validate.positiveNumber(capacityInput.value) ||
    payloadKg < selectedConfiguration.minPayloadKg ||
    payloadKg > selectedConfiguration.maxPayloadKg
  ){
    document.getElementById("field_capacity").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(manufacturerInput.value)){
    document.getElementById("field_manufacturer").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(branchInput.value)){
    document.getElementById("field_branch").classList.add("has-error");
    isValid = false;
  }
 
  if(!isValid) return;
 
  if(editingPlate){
    const existing = Store.getVehicle(editingPlate);
    Store.editVehicle(editingPlate, {
      plate: plateValue,
      type: typeInput.value,
      size: sizeInput.value,
      capacityTon: payloadKg / 1000,
      manufacturer: manufacturerInput.value.trim(),
      branch: branchInput.value,
      status: existing.status === "Assigned" ? "Assigned" : statusInput.value
    });
    showToast("Vehicle updated.", true);
  } else {
    Store.addVehicle({
      plate: plateValue,
      type: typeInput.value,
      size: sizeInput.value,
      capacityTon: payloadKg / 1000,
      manufacturer: manufacturerInput.value.trim(),
      branch: branchInput.value,
      status: statusInput.value,
      assignedDriver: null
    });
    showToast("Vehicle added.", true);
  }
 
  closeVehicleModal();
  renderVehicleTable();
});
 
/* ---------- Assign driver modal ---------- */
 
const assignModal = document.getElementById("assignModal");
const assignVehicleLabel = document.getElementById("assignVehicleLabel");
const driverSelect = document.getElementById("driverSelect");
const driverSelectField = document.getElementById("field_driverSelect");
const driverSelectError = document.getElementById("driverSelectError");
const unassignButton = document.getElementById("unassignButton");
let plateBeingAssigned = null;
 
function openAssignModal(plate){
  plateBeingAssigned = plate;
  const vehicle = Store.getVehicle(plate);
  const possibleLicenseClasses = Store.getPossibleLicenseClasses(vehicle.type);
  assignVehicleLabel.textContent =
    vehicle.plate + " — " + vehicle.type + " (" + vehicle.branch + ") — Licence: " +
    possibleLicenseClasses.join(" or ");
 
  const availableDrivers = Store.getDrivers().filter(function(driver){
    return driver.status === "Available" && possibleLicenseClasses.includes(driver.licenseClass);
  });
  driverSelectField.classList.remove("has-error");
 
  if(availableDrivers.length === 0){
    driverSelect.innerHTML = "";
    driverSelectError.textContent = `No available drivers with a ${possibleLicenseClasses.join(" or ")} licence.`;
    driverSelectField.classList.add("has-error");
  } else {
    driverSelect.innerHTML = availableDrivers.map(function(driver){
      return `<option value="${driver.id}">${driver.name} — ${driver.licenseClass} — ${driver.branch}</option>`;
    }).join("");
  }
 
  unassignButton.style.display = vehicle.assignedDriver ? "inline-block" : "none";
  assignModal.classList.add("show");
}
 
function closeAssignModal(){
  assignModal.classList.remove("show");
}
 
document.getElementById("closeAssignModal").addEventListener("click", closeAssignModal);
 
document.getElementById("confirmAssignButton").addEventListener("click", function(){
  if(!driverSelect.value){
    driverSelectField.classList.add("has-error");
    return;
  }
  const result = Store.assignDriverToVehicle(plateBeingAssigned, driverSelect.value);
  if(!result.ok){
    const message = result.reason === "incompatible-license"
      ? "The driver's licence class is not valid for this vehicle."
      : "The driver could not be assigned.";
    showToast(message, false);
    return;
  }
  showToast("Driver assigned.", true);
  closeAssignModal();
  renderVehicleTable();
});
 
unassignButton.addEventListener("click", function(){
  Store.unassignVehicle(plateBeingAssigned);
  showToast("Driver unassigned.", true);
  closeAssignModal();
  renderVehicleTable();
});
 
/* ---------- Delete vehicle modal ---------- */
 
const deleteModal = document.getElementById("deleteModal");
const deleteMessage = document.getElementById("deleteMessage");
const confirmDeleteButton = document.getElementById("confirmDeleteButton");
let plateBeingDeleted = null;
 
function openDeleteModal(plate){
  plateBeingDeleted = plate;
  const vehicle = Store.getVehicle(plate);
 
  if(vehicle.status === "Assigned"){
    deleteMessage.innerHTML = `<strong>${plate}</strong> is currently assigned to a driver and cannot be removed. Unassign it first.`;
    confirmDeleteButton.style.display = "none";
  } else {
    deleteMessage.innerHTML = `Remove <strong>${plate}</strong> from the fleet? This cannot be undone.`;
    confirmDeleteButton.style.display = "inline-block";
  }
 
  deleteModal.classList.add("show");
}
 
document.getElementById("closeDeleteModal").addEventListener("click", function(){
  deleteModal.classList.remove("show");
});
document.getElementById("cancelDeleteButton").addEventListener("click", function(){
  deleteModal.classList.remove("show");
});
confirmDeleteButton.addEventListener("click", function(){
  const result = Store.deleteVehicle(plateBeingDeleted);
  deleteModal.classList.remove("show");
  if(result.ok){
    showToast("Vehicle removed.", true);
    renderVehicleTable();
  } else {
    showToast("Could not remove vehicle — it is in use.", false);
  }
});
 
/* ---------- Toast ---------- */
 
const toast = document.getElementById("toast");
let toastTimer = null;
 
function showToast(message, success){
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.style.background = success ? "#10192E" : "#D64545";
  toast.classList.add("show");
  toastTimer = setTimeout(function(){ toast.classList.remove("show"); }, 2500);
}
 
/* ---------- Start ---------- */
renderVehicleTable();
