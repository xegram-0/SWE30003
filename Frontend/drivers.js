/* Driver Management page logic */
 
const badgeClassByStatus = {
  Available: "badge-available",
  Assigned: "badge-assigned",
  Unavailable: "badge-expired"
};
 
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const driverRows = document.getElementById("driverRows");
 
function isLicenseExpired(dateString){
  const today = new Date();
  today.setHours(0,0,0,0);
  return new Date(dateString) < today;
}

Store.updateExpiredDrivers();

/* ---------- Render table ---------- */
 
function renderDriverTable(){
  const searchText = searchInput.value.trim().toLowerCase();
  const statusValue = statusFilter.value;
 
  let drivers = Store.getDrivers();
 
  drivers = drivers.filter(function(driver){
    const searchable = (driver.name + " " + driver.licenseNumber + " " + driver.branch).toLowerCase();
    const matchesSearch = searchText === "" || searchable.includes(searchText);
    const matchesStatus = statusValue === "" || driver.status === statusValue;
    return matchesSearch && matchesStatus;
  });
 
  if(drivers.length === 0){
    driverRows.innerHTML = `<tr class="empty-row"><td colspan="8">No drivers found.</td></tr>`;
    return;
  }
 
  driverRows.innerHTML = drivers.map(function(driver){
    const expired = isLicenseExpired(driver.licenseExpiry);
    const expiryCell = expired
      ? `<span class="badge badge-expired">Expired ${driver.licenseExpiry}</span>`
      : driver.licenseExpiry;
    const badgeClass = badgeClassByStatus[driver.status];
    const vehicleCell = driver.assignedVehicle || "—";
 
    return `
      <tr>
        <td><strong>${driver.name}</strong></td>
        <td>${driver.phone}</td>
        <td>${driver.licenseNumber}</td>
        <td>${expiryCell}</td>
        <td>${driver.branch}</td>
        <td><span class="badge ${badgeClass}">${driver.status}</span></td>
        <td>${vehicleCell}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-outline btn-small" onclick="openDriverModal('${driver.id}')">Edit</button>
            <button class="btn btn-danger btn-small" onclick="openDeleteModal('${driver.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}
 
searchInput.addEventListener("input", renderDriverTable);
statusFilter.addEventListener("change", renderDriverTable);
 
/* ---------- Add / Edit driver modal ---------- */
 
const driverModal = document.getElementById("driverModal");
const driverForm = document.getElementById("driverForm");
const editingDriverIdInput = document.getElementById("editingDriverId");
 
const nameInput = document.getElementById("name");
const phoneInput = document.getElementById("phone");
const licenseNumberInput = document.getElementById("licenseNumber");
const licenseExpiryInput = document.getElementById("licenseExpiry");
const branchInput = document.getElementById("branch");
 
function clearDriverFormErrors(){
  ["field_name", "field_phone", "field_license", "field_expiry", "field_branch"].forEach(function(id){
    document.getElementById(id).classList.remove("has-error");
  });
}
 
function openDriverModal(driverId){
  driverForm.reset();
  clearDriverFormErrors();
 
  if(driverId){
    const driver = Store.getDriver(driverId);
    document.getElementById("driverModalTitle").textContent = "Edit driver";
    editingDriverIdInput.value = driverId;
    nameInput.value = driver.name;
    phoneInput.value = driver.phone;
    licenseNumberInput.value = driver.licenseNumber;
    licenseExpiryInput.value = driver.licenseExpiry;
    branchInput.value = driver.branch;
  } else {
    document.getElementById("driverModalTitle").textContent = "Add driver";
    editingDriverIdInput.value = "";
  }
 
  driverModal.classList.add("show");
}
 
function closeDriverModal(){
  driverModal.classList.remove("show");
}
 
document.getElementById("addDriverButton").addEventListener("click", function(){
  openDriverModal(null);
});
document.getElementById("closeDriverModal").addEventListener("click", closeDriverModal);
document.getElementById("cancelDriverModal").addEventListener("click", closeDriverModal);
 
driverForm.addEventListener("submit", function(event){
  event.preventDefault();
  clearDriverFormErrors();
 
  const editingId = editingDriverIdInput.value || null;
  let isValid = true;
 
  if(!Validate.required(nameInput.value)){
    document.getElementById("field_name").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(phoneInput.value) || !Validate.phone(phoneInput.value)){
    document.getElementById("field_phone").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(licenseNumberInput.value) ||
     !Validate.licenseNumber(licenseNumberInput.value) ||
     Store.isLicenseTaken(licenseNumberInput.value.trim(), editingId)){
    document.getElementById("field_license").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(licenseExpiryInput.value) || !Validate.notExpired(licenseExpiryInput.value)){
    document.getElementById("field_expiry").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(branchInput.value)){
    document.getElementById("field_branch").classList.add("has-error");
    isValid = false;
  }
 
  if(!isValid) return;
 
  const driverData = {
    name: nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    licenseNumber: licenseNumberInput.value.trim(),
    licenseExpiry: licenseExpiryInput.value,
    branch: branchInput.value
  };
 
  if(editingId){
    Store.editDriver(editingId, driverData);
    showToast("Driver updated.", true);
  } else {
    driverData.status = "Available";
    driverData.assignedVehicle = null;
    Store.addDriver(driverData);
    showToast("Driver registered.", true);
  }
 
  closeDriverModal();
  renderDriverTable();
});
 
/* ---------- Delete driver modal ---------- */
 
const deleteModal = document.getElementById("deleteModal");
const deleteMessage = document.getElementById("deleteMessage");
const confirmDeleteButton = document.getElementById("confirmDeleteButton");
let driverIdBeingDeleted = null;
 
function openDeleteModal(driverId){
  driverIdBeingDeleted = driverId;
  const driver = Store.getDriver(driverId);
 
  if(driver.status === "Assigned"){
    deleteMessage.innerHTML = `<strong>${driver.name}</strong> is assigned to vehicle <strong>${driver.assignedVehicle}</strong> and cannot be removed. Unassign them first.`;
    confirmDeleteButton.style.display = "none";
  } else {
    deleteMessage.innerHTML = `Remove <strong>${driver.name}</strong> from the driver roster? This cannot be undone.`;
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
  const result = Store.deleteDriver(driverIdBeingDeleted);
  deleteModal.classList.remove("show");
  if(result.ok){
    showToast("Driver removed.", true);
    renderDriverTable();
  } else {
    showToast("Could not remove driver — they are assigned.", false);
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
renderDriverTable();
