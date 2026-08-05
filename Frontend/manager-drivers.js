/* Driver Management page logic */
 
const badgeClassByStatus = {
  Available: "badge-available",
  Assigned: "badge-assigned",
  Unavailable: "badge-expired"
};
 
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const driverRows = document.getElementById("driverRows");
/* ---------- Start ---------- */
async function init() {
    await ManagerApi.updateExpiredDrivers();
    await renderDriverTable();
}

init();

 
function isLicenseExpired(dateString){
  const today = new Date();
  today.setHours(0,0,0,0);
  return new Date(`${dateString}T00:00:00`) <= today;
}



/* ---------- Render table ---------- */
 
async function renderDriverTable(){
  const searchText = searchInput.value.trim().toLowerCase();
  const statusValue = statusFilter.value;
 
  let drivers = await ManagerApi.getDrivers();
 
  drivers = drivers.filter(function(driver){
    const searchable = (
      driver.name + " " + driver.licenseClass + " " + driver.licenseNumber + " " + driver.branch
    ).toLowerCase();
    const matchesSearch = searchText === "" || searchable.includes(searchText);
    const matchesStatus = statusValue === "" || driver.status === statusValue;
    return matchesSearch && matchesStatus;
  });
 
  if(drivers.length === 0){
    driverRows.innerHTML = `<tr class="empty-row"><td colspan="9">No drivers found.</td></tr>`;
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
        <td>${driver.licenseClass}</td>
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
 
searchInput.addEventListener("input", async () => {
    await renderDriverTable();
});

statusFilter.addEventListener("change", async () => {
    await renderDriverTable();
});
 
/* ---------- Add / Edit driver modal ---------- */
 
const driverModal = document.getElementById("driverModal");
const driverForm = document.getElementById("driverForm");
const editingDriverIdInput = document.getElementById("editingDriverId");
 
const nameInput = document.getElementById("name");
const autoFillDriverButton = document.getElementById("autoFillDriverButton");
const phoneInput = document.getElementById("phone");
const licenseClassInput = document.getElementById("licenseClass");
const licenseClassError = document.getElementById("licenseClassError");
const licenseNumberInput = document.getElementById("licenseNumber");
const licenseExpiryInput = document.getElementById("licenseExpiry");
const branchInput = document.getElementById("branch");
const statusInput = document.getElementById("status");

function clearDriverFormErrors(){
  ["field_name", "field_phone", "field_licenseClass", "field_license", "field_expiry", "field_branch"].forEach(function(id){
    document.getElementById(id).classList.remove("has-error");
  });
  licenseClassError.textContent = "Select a licence class.";
}

const vietnameseFamilyNames = [
  "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ",
  "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"
];
const vietnameseMiddleNames = [
  "Văn", "Thị", "Minh", "Đức", "Hữu", "Quốc", "Thanh", "Ngọc",
  "Gia", "Hoài"
];
const vietnameseGivenNames = [
  "An", "Anh", "Bình", "Cường", "Dũng", "Hải", "Hùng", "Khang",
  "Linh", "Long", "Mai", "Nam", "Phúc", "Quân", "Sơn", "Trang",
  "Tuấn", "Vy"
];

function randomInteger(min, max){
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(items){
  return items[randomInteger(0, items.length - 1)];
}

function formatDateForInput(date){
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function tomorrowDateString(){
  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return formatDateForInput(tomorrow);
}

function generateVietnameseName(){
  return `${randomItem(vietnameseFamilyNames)} ${randomItem(vietnameseMiddleNames)} ${randomItem(vietnameseGivenNames)}`;
}

function formatVietnamesePhone(value){
  const digits = String(value).replace(/\D/g, "").slice(0, 10);
  return [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7, 10)]
    .filter(Boolean)
    .join(" ");
}

function generateVietnamesePhone(){
  const mobileSecondDigit = randomItem(["3", "5", "7", "8", "9"]);
  const remainingDigits = String(randomInteger(0, 99999999)).padStart(8, "0");
  return formatVietnamesePhone(`0${mobileSecondDigit}${remainingDigits}`);
}

function generateDriverLicenseNumber(){
  return String(randomInteger(0, 999999999999)).padStart(12, "0");
}

async function generateUnusedDriverLicense(excludedLicense){
  for(let attempt = 0; attempt < 100; attempt += 1){
    const licenseNumber = generateDriverLicenseNumber();
    if(licenseNumber !== excludedLicense && !(await ManagerApi.isLicenseTaken(licenseNumber))) {
      return licenseNumber;
    }
  }
  return null;
}

function generateFutureExpiryDate(){
  const expiry = new Date();
  expiry.setHours(0, 0, 0, 0);
  expiry.setDate(expiry.getDate() + randomInteger(365, 365 * 5));
  return formatDateForInput(expiry);
}

async function autoFillDriverDetails(){
  const licenseNumber = await generateUnusedDriverLicense(licenseNumberInput.value.trim().toUpperCase());
  if(!licenseNumber) return false;

  const branches = Array.from(branchInput.options)
    .map(function(option){ return option.value; })
    .filter(Boolean);

  nameInput.value = generateVietnameseName();
  phoneInput.value = generateVietnamesePhone();
  licenseClassInput.value = randomItem(["B", "C1", "C", "CE"]);
  licenseNumberInput.value = licenseNumber;
  licenseExpiryInput.value = generateFutureExpiryDate();
  branchInput.value = randomItem(branches);
  clearDriverFormErrors();
  return true;
}
 
async function openDriverModal(driverId){
  driverForm.reset();
  clearDriverFormErrors();
  licenseExpiryInput.min = tomorrowDateString();
 
  if(driverId){
    const driver =  await ManagerApi.getDriver(driverId);
    document.getElementById("driverModalTitle").textContent = "Edit driver";
    editingDriverIdInput.value = driverId;
    nameInput.value = driver.name;
    phoneInput.value = driver.phone;
    licenseClassInput.value = driver.licenseClass;
    licenseNumberInput.value = driver.licenseNumber;
    licenseExpiryInput.value = driver.licenseExpiry;
    branchInput.value = driver.branch;
    statusInput.value = driver.status;

    // Can't manually change status while assigned
    statusInput.disabled = driver.assignedVehicle !== null;
    autoFillDriverButton.hidden = true;
  } else {
    document.getElementById("driverModalTitle").textContent = "Add driver";
    editingDriverIdInput.value = "";
    autoFillDriverButton.hidden = false;
    statusInput.value = "Available";
    statusInput.disabled = false;
  }
 
  driverModal.classList.add("show");
}
 
function closeDriverModal(){
  driverModal.classList.remove("show");
}
 
document.getElementById("addDriverButton").addEventListener("click", async function(){
    await openDriverModal(null);
});
document.getElementById("closeDriverModal").addEventListener("click", closeDriverModal);
document.getElementById("cancelDriverModal").addEventListener("click", closeDriverModal);

autoFillDriverButton.addEventListener("click", async function(){
  if(!(await autoFillDriverDetails())){
    showToast("Could not generate an unused license number. Try again.", false);
    return;
  }
  showToast("Driver details auto-filled. Click again for another option.", true);
});

phoneInput.addEventListener("input", function(){
  phoneInput.value = formatVietnamesePhone(phoneInput.value);
});

licenseNumberInput.addEventListener("input", function(){
  licenseNumberInput.value = licenseNumberInput.value.replace(/\D/g, "").slice(0, 12);
});
 
driverForm.addEventListener("submit", async function(event){
  event.preventDefault();
  clearDriverFormErrors();
 
  const editingId = editingDriverIdInput.value || null;
  let isValid = true;
 
  if(!Validate.required(nameInput.value)){
    document.getElementById("field_name").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(phoneInput.value) || !Validate.driverPhone(phoneInput.value)){
    document.getElementById("field_phone").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(licenseClassInput.value)){
    document.getElementById("field_licenseClass").classList.add("has-error");
    isValid = false;
  }
  if(editingId){
    const existingDriver = await ManagerApi.getDriver(editingId);
    const assignedVehicle = existingDriver && existingDriver.assignedVehicle
      ? (await ManagerApi.getVehicle(existingDriver.assignedVehicle))
      : null;
    if(assignedVehicle && !Store.canDriverOperateVehicle(
      { licenseClass: licenseClassInput.value },
      assignedVehicle
    )){
      licenseClassError.textContent = `This assigned ${assignedVehicle.type} requires ${Store.getPossibleLicenseClasses(assignedVehicle.type).join(" or ")}.`;
      document.getElementById("field_licenseClass").classList.add("has-error");
      isValid = false;
    }
  }
  if(!Validate.required(licenseNumberInput.value) ||
     !Validate.licenseNumber(licenseNumberInput.value) ||
     await ManagerApi.isLicenseTaken(licenseNumberInput.value.trim(),editingId)){
    document.getElementById("field_license").classList.add("has-error");
    isValid = false;
  }
  if(!Validate.required(licenseExpiryInput.value) || !Validate.futureDate(licenseExpiryInput.value)){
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
    licenseClass: licenseClassInput.value,
    licenseNumber: licenseNumberInput.value.trim(),
    licenseExpiry: licenseExpiryInput.value,
    branch: branchInput.value,
    status: statusInput.value
  };
 
  if(editingId){
    // Prevent changing status for assigned drivers
    const existingDriver = await ManagerApi.getDriver(editingId);

    if (existingDriver.assignedVehicle) {
    driverData.status = "Assigned";
    }

    await ManagerApi.editDriver(editingId, driverData);
    showToast("Driver updated.", true);
  } else {
    driverData.status = statusInput.value || "Available"; 
    driverData.assignedVehicle = null;
    await ManagerApi.addDriver(driverData);
    showToast("Driver registered.", true);
  }
 
  closeDriverModal();
  await renderDriverTable();
});
 
/* ---------- Delete driver modal ---------- */
 
const deleteModal = document.getElementById("deleteModal");
const deleteMessage = document.getElementById("deleteMessage");
const confirmDeleteButton = document.getElementById("confirmDeleteButton");
let driverIdBeingDeleted = null;
 
async function openDeleteModal(driverId){
  driverIdBeingDeleted = driverId;
  const driver = await ManagerApi.getDriver(driverId);
 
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
confirmDeleteButton.addEventListener("click", async function(){
  try {
    await ManagerApi.deleteDriver(driverIdBeingDeleted);

    deleteModal.classList.remove("show");
    showToast("Driver removed.", true);
    await renderDriverTable();

  } catch(error) {
      deleteModal.classList.remove("show");
      showToast(error.message || "Could not remove driver.", false);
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
 
