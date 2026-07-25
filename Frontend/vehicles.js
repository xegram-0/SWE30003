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
    const searchable = (vehicle.plate + " " + vehicle.type + " " + vehicle.branch).toLowerCase();
    const matchesSearch = searchText === "" || searchable.includes(searchText);
    const matchesStatus = statusValue === "" || vehicle.status === statusValue;
    return matchesSearch && matchesStatus;
  });
 
  if(vehicles.length === 0){
    vehicleRows.innerHTML = `<tr class="empty-row"><td colspan="8">No vehicles found.</td></tr>`;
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
        <td>${vehicle.manufacturer}</td>
        <td>${vehicle.capacityTon} t</td>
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
const typeInput = document.getElementById("type");
const capacityInput = document.getElementById("capacity");
const manufacturerInput = document.getElementById("manufacturer");
const branchInput = document.getElementById("branch");
const statusInput = document.getElementById("status");
 
function clearVehicleFormErrors(){
  ["field_plate", "field_type", "field_capacity", "field_manufacturer", "field_branch"].forEach(function(id){
    document.getElementById(id).classList.remove("has-error");
  });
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
    capacityInput.value = vehicle.capacityTon;
    manufacturerInput.value = vehicle.manufacturer;
    branchInput.value = vehicle.branch;
    statusInput.value = (vehicle.status === "Assigned") ? "Available" : vehicle.status;
  } else {
    document.getElementById("vehicleModalTitle").textContent = "Add vehicle";
    editingPlateInput.value = "";
    statusInput.value = "Available";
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
  if(!Validate.positiveNumber(capacityInput.value)){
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
      capacityTon: Number(capacityInput.value),
      manufacturer: manufacturerInput.value.trim(),
      branch: branchInput.value,
      status: existing.status === "Assigned" ? "Assigned" : statusInput.value
    });
    showToast("Vehicle updated.", true);
  } else {
    Store.addVehicle({
      plate: plateValue,
      type: typeInput.value,
      capacityTon: Number(capacityInput.value),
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
const unassignButton = document.getElementById("unassignButton");
let plateBeingAssigned = null;
 
function openAssignModal(plate){
  plateBeingAssigned = plate;
  const vehicle = Store.getVehicle(plate);
  assignVehicleLabel.textContent = vehicle.plate + " — " + vehicle.type + " (" + vehicle.branch + ")";
 
  const availableDrivers = Store.getDrivers().filter(d => d.status === "Available");
  driverSelectField.classList.remove("has-error");
 
  if(availableDrivers.length === 0){
    driverSelect.innerHTML = "";
    driverSelectField.classList.add("has-error");
  } else {
    driverSelect.innerHTML = availableDrivers.map(function(driver){
      return `<option value="${driver.id}">${driver.name} — ${driver.branch}</option>`;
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
  Store.assignDriverToVehicle(plateBeingAssigned, driverSelect.value);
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
