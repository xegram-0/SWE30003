(function(){
  const session = Store.requireSession();
  if(!session) return;

  document.getElementById("whoName").textContent = session.name;
  document.getElementById("whoRole").textContent = session.role === "OrderManager" ? "Order Manager" : session.role;
  document.getElementById("avatarInitial").textContent = session.name.split(" ").map(p => p[0]).slice(-2).join("");
  document.getElementById("logoutBtn").addEventListener("click", function(){
    Store.endSession(); window.location.href = "index.html";
  });

  const badgeClass = { Available: "badge-available", Assigned: "badge-assigned" };

  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const tbody = document.getElementById("driverRows");
  const emptyState = document.getElementById("emptyState");
  const resultCount = document.getElementById("resultCount");

  function isExpired(dateStr){
    const today = new Date(); today.setHours(0,0,0,0);
    return new Date(dateStr) < today;
  }

  function render(){
    const q = searchInput.value.trim().toLowerCase();
    const statusQ = statusFilter.value;
    let drivers = Store.getDrivers();

    drivers = drivers.filter(d => {
      const matchesQ = !q || [d.name, d.licenseNumber, d.branch, d.phone].join(" ").toLowerCase().includes(q);
      const matchesStatus = !statusQ || d.status === statusQ;
      return matchesQ && matchesStatus;
    });

    resultCount.textContent = `${drivers.length} driver${drivers.length === 1 ? "" : "s"}`;

    if(drivers.length === 0){
      tbody.innerHTML = "";
      emptyState.style.display = "block";
      return;
    }
    emptyState.style.display = "none";

    tbody.innerHTML = drivers.map(d => {
      const expired = isExpired(d.licenseExpiry);
      return `
      <tr>
        <td><strong>${d.name}</strong></td>
        <td>${d.phone}</td>
        <td>${d.licenseNumber}</td>
        <td>${expired ? `<span class="badge badge-expired">Expired ${d.licenseExpiry}</span>` : d.licenseExpiry}</td>
        <td>${d.branch}</td>
        <td><span class="badge ${badgeClass[d.status]}">${d.status}</span></td>
        <td>${d.assignedVehicle ? d.assignedVehicle : '<span class="text-muted">—</span>'}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${d.driverId}">Edit</button>
            <button class="btn btn-danger btn-sm" data-action="delete" data-id="${d.driverId}">Delete</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  searchInput.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

  /* ---------------- Add / Edit modal ---------------- */
  const driverModal = document.getElementById("driverModalBackdrop");
  const driverForm = document.getElementById("driverForm");
  const driverModalTitle = document.getElementById("driverModalTitle");
  const editDriverIdInput = document.getElementById("editDriverId");

  const nameInput = document.getElementById("d_name");
  const phoneInput = document.getElementById("d_phone");
  const licenseInput = document.getElementById("d_license");
  const expiryInput = document.getElementById("d_expiry");
  const branchInput = document.getElementById("d_branch");

  function openDriverModal(id){
    driverForm.reset();
    ["f_name","f_phone","f_license","f_expiry","f_dbranch"].forEach(fid =>
      document.getElementById(fid).classList.remove("invalid"));

    if(id){
      const d = Store.getDriver(id);
      driverModalTitle.textContent = "Edit driver";
      editDriverIdInput.value = id;
      nameInput.value = d.name;
      phoneInput.value = d.phone;
      licenseInput.value = d.licenseNumber;
      expiryInput.value = d.licenseExpiry;
      branchInput.value = d.branch;
    } else {
      driverModalTitle.textContent = "Add driver";
      editDriverIdInput.value = "";
    }
    driverModal.classList.add("show");
  }
  function closeDriverModal(){ driverModal.classList.remove("show"); }

  document.getElementById("addDriverBtn").addEventListener("click", () => openDriverModal(null));
  document.getElementById("closeDriverModal").addEventListener("click", closeDriverModal);
  document.getElementById("cancelDriverModal").addEventListener("click", closeDriverModal);

  driverForm.addEventListener("submit", function(e){
    e.preventDefault();
    const editId = editDriverIdInput.value || null;

    const fields = {
      f_name: { valid: () => Validate.required(nameInput.value) },
      f_phone: { valid: () => Validate.required(phoneInput.value) && Validate.phone(phoneInput.value) },
      f_license: { valid: () => Validate.required(licenseInput.value) && Validate.licenseNumber(licenseInput.value) && !Store.licenseExists(licenseInput.value.trim(), editId) },
      f_expiry: { valid: () => Validate.required(expiryInput.value) && Validate.futureDate(expiryInput.value) },
      f_dbranch: { valid: () => Validate.required(branchInput.value) }
    };

    let ok = true;
    Object.entries(fields).forEach(([id, f]) => {
      const el = document.getElementById(id);
      if(!f.valid()){ el.classList.add("invalid"); ok = false; }
      else el.classList.remove("invalid");
    });
    if(!ok) return;

    if(editId){
      Store.updateDriver(editId, {
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        licenseNumber: licenseInput.value.trim(),
        licenseExpiry: expiryInput.value,
        branch: branchInput.value
      });
      showToast("Driver updated successfully.", true);
    } else {
      Store.createDriver({
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        licenseNumber: licenseInput.value.trim(),
        licenseExpiry: expiryInput.value,
        branch: branchInput.value,
        status: "Available",
        assignedVehicle: null
      });
      showToast("Driver registered successfully.", true);
    }
    closeDriverModal();
    render();
  });

  /* ---------------- Delete ---------------- */
  const deleteModal = document.getElementById("deleteModalBackdrop");
  const deleteMessage = document.getElementById("deleteMessage");
  let deleteTargetId = null;

  function openDeleteModal(id){
    deleteTargetId = id;
    const d = Store.getDriver(id);
    if(d.status === "Assigned"){
      deleteMessage.innerHTML = `<strong>${d.name}</strong> is currently assigned to vehicle <strong>${d.assignedVehicle}</strong> and cannot be removed. Unassign them first from the Vehicle Management page.`;
      document.getElementById("confirmDelete").style.display = "none";
    } else {
      deleteMessage.innerHTML = `Remove <strong>${d.name}</strong> from the driver roster? This cannot be undone.`;
      document.getElementById("confirmDelete").style.display = "inline-flex";
    }
    deleteModal.classList.add("show");
  }
  document.getElementById("closeDeleteModal").addEventListener("click", () => deleteModal.classList.remove("show"));
  document.getElementById("cancelDelete").addEventListener("click", () => deleteModal.classList.remove("show"));
  document.getElementById("confirmDelete").addEventListener("click", function(){
    const result = Store.deleteDriver(deleteTargetId);
    deleteModal.classList.remove("show");
    if(result.ok){
      showToast("Driver removed.", true);
      render();
    } else {
      showToast("Driver is currently assigned and cannot be removed.", false);
    }
  });

  /* ---------------- Row action delegation ---------------- */
  tbody.addEventListener("click", function(e){
    const btn = e.target.closest("button[data-action]");
    if(!btn) return;
    const id = btn.dataset.id;
    if(btn.dataset.action === "edit") openDriverModal(id);
    if(btn.dataset.action === "delete") openDeleteModal(id);
  });

  /* ---------------- Toast ---------------- */
  const toast = document.getElementById("toast");
  let toastTimer;
  function showToast(message, ok){
    clearTimeout(toastTimer);
    toast.innerHTML = `<span class="${ok ? 'dot-ok' : 'dot-bad'}"></span>${message}`;
    toast.classList.add("show");
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  render();
})();
