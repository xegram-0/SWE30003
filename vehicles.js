(function(){
  const session = Store.requireSession();
  if(!session) return;

  document.getElementById("whoName").textContent = session.name;
  document.getElementById("whoRole").textContent = session.role === "OrderManager" ? "Order Manager" : session.role;
  document.getElementById("avatarInitial").textContent = session.name.split(" ").map(p => p[0]).slice(-2).join("");
  document.getElementById("logoutBtn").addEventListener("click", function(){
    Store.endSession(); window.location.href = "index.html";
  });

  const badgeClass = { Available: "badge-available", Assigned: "badge-assigned", Maintenance: "badge-maintenance" };

  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const tbody = document.getElementById("vehicleRows");
  const emptyState = document.getElementById("emptyState");
  const resultCount = document.getElementById("resultCount");

  function render(){
    const q = searchInput.value.trim().toLowerCase();
    const statusQ = statusFilter.value;
    let vehicles = Store.getVehicles();

    vehicles = vehicles.filter(v => {
      const matchesQ = !q || [v.licensePlate, v.type, v.manufacturer, v.branch].join(" ").toLowerCase().includes(q);
      const matchesStatus = !statusQ || v.status === statusQ;
      return matchesQ && matchesStatus;
    });

    resultCount.textContent = `${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}`;

    if(vehicles.length === 0){
      tbody.innerHTML = "";
      emptyState.style.display = "block";
      return;
    }
    emptyState.style.display = "none";

    tbody.innerHTML = vehicles.map(v => {
      const driver = v.assignedDriver ? Store.getDriver(v.assignedDriver) : null;
      return `
      <tr>
        <td><strong>${v.licensePlate}</strong></td>
        <td>${v.type}</td>
        <td>${v.manufacturer}</td>
        <td>${v.capacityTon} t</td>
        <td>${v.branch}</td>
        <td><span class="badge ${badgeClass[v.status]}">${v.status}</span></td>
        <td>${driver ? driver.name : '<span class="text-muted">—</span>'}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-ghost btn-sm" data-action="assign" data-plate="${v.licensePlate}" ${v.status === "Maintenance" ? "disabled title='Vehicle in maintenance'" : ""}>Assign</button>
            <button class="btn btn-ghost btn-sm" data-action="edit" data-plate="${v.licensePlate}">Edit</button>
            <button class="btn btn-danger btn-sm" data-action="delete" data-plate="${v.licensePlate}">Delete</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  searchInput.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

  /* ---------------- Add / Edit modal ---------------- */
  const vehicleModal = document.getElementById("vehicleModalBackdrop");
  const vehicleForm = document.getElementById("vehicleForm");
  const vehicleModalTitle = document.getElementById("vehicleModalTitle");
  const originalPlateInput = document.getElementById("originalPlate");

  const plateInput = document.getElementById("v_plate");
  const typeInput = document.getElementById("v_type");
  const capacityInput = document.getElementById("v_capacity");
  const manufacturerInput = document.getElementById("v_manufacturer");
  const branchInput = document.getElementById("v_branch");
  const statusInput = document.getElementById("v_status");

  function openVehicleModal(plate){
    vehicleForm.reset();
    ["f_plate","f_type","f_capacity","f_manufacturer","f_branch"].forEach(id =>
      document.getElementById(id).classList.remove("invalid"));

    if(plate){
      const v = Store.getVehicle(plate);
      vehicleModalTitle.textContent = "Edit vehicle";
      originalPlateInput.value = plate;
      plateInput.value = v.licensePlate;
      typeInput.value = v.type;
      capacityInput.value = v.capacityTon;
      manufacturerInput.value = v.manufacturer;
      branchInput.value = v.branch;
      statusInput.value = v.status === "Assigned" ? "Available" : v.status; // status editable only between Available/Maintenance
      plateInput.disabled = false;
    } else {
      vehicleModalTitle.textContent = "Add vehicle";
      originalPlateInput.value = "";
      statusInput.value = "Available";
    }
    vehicleModal.classList.add("show");
  }
  function closeVehicleModal(){ vehicleModal.classList.remove("show"); }

  document.getElementById("addVehicleBtn").addEventListener("click", () => openVehicleModal(null));
  document.getElementById("closeVehicleModal").addEventListener("click", closeVehicleModal);
  document.getElementById("cancelVehicleModal").addEventListener("click", closeVehicleModal);

  vehicleForm.addEventListener("submit", function(e){
    e.preventDefault();
    const fields = {
      f_plate: { input: plateInput, valid: () => Validate.required(plateInput.value) && Validate.plate(plateInput.value) && !Store.plateExists(plateInput.value.trim().toUpperCase(), originalPlateInput.value || null) },
      f_type: { input: typeInput, valid: () => Validate.required(typeInput.value) },
      f_capacity: { input: capacityInput, valid: () => Validate.positiveNumber(capacityInput.value) },
      f_manufacturer: { input: manufacturerInput, valid: () => Validate.required(manufacturerInput.value) },
      f_branch: { input: branchInput, valid: () => Validate.required(branchInput.value) }
    };

    let ok = true;
    Object.entries(fields).forEach(([id, f]) => {
      const fieldEl = document.getElementById(id);
      if(!f.valid()){ fieldEl.classList.add("invalid"); ok = false; }
      else fieldEl.classList.remove("invalid");
    });
    if(!ok) return;

    const isEdit = !!originalPlateInput.value;
    const plate = plateInput.value.trim().toUpperCase();

    if(isEdit){
      const existing = Store.getVehicle(originalPlateInput.value);
      const updated = {
        ...existing,
        licensePlate: plate,
        type: typeInput.value,
        capacityTon: Number(capacityInput.value),
        manufacturer: manufacturerInput.value.trim(),
        branch: branchInput.value,
        status: existing.status === "Assigned" ? "Assigned" : statusInput.value
      };
      Store.updateVehicle(originalPlateInput.value, updated);
      showToast("Vehicle updated successfully.", true);
    } else {
      Store.createVehicle({
        licensePlate: plate,
        type: typeInput.value,
        capacityTon: Number(capacityInput.value),
        manufacturer: manufacturerInput.value.trim(),
        branch: branchInput.value,
        status: statusInput.value,
        assignedDriver: null
      });
      showToast("Vehicle added successfully.", true);
    }
    closeVehicleModal();
    render();
  });

  /* ---------------- Assign driver modal ---------------- */
  const assignModal = document.getElementById("assignModalBackdrop");
  const assignVehicleLabel = document.getElementById("assignVehicleLabel");
  const driverSelect = document.getElementById("driverSelect");
  const f_driverSelect = document.getElementById("f_driverSelect");
  let assignTargetPlate = null;

  function openAssignModal(plate){
    assignTargetPlate = plate;
    const v = Store.getVehicle(plate);
    assignVehicleLabel.textContent = `${v.licensePlate} — ${v.type} (${v.branch})`;
    const available = Store.getDrivers().filter(d => d.status === "Available");

    f_driverSelect.classList.remove("invalid");
    if(available.length === 0){
      driverSelect.innerHTML = "";
      f_driverSelect.classList.add("invalid");
    } else {
      driverSelect.innerHTML = available.map(d => `<option value="${d.driverId}">${d.name} — ${d.branch}</option>`).join("");
    }
    document.getElementById("unassignBtn").style.display = v.assignedDriver ? "inline-flex" : "none";
    assignModal.classList.add("show");
  }
  function closeAssignModal(){ assignModal.classList.remove("show"); }

  document.getElementById("closeAssignModal").addEventListener("click", closeAssignModal);

  document.getElementById("confirmAssignBtn").addEventListener("click", function(){
    if(!driverSelect.value){ f_driverSelect.classList.add("invalid"); return; }
    const result = Store.assignDriverToVehicle(assignTargetPlate, driverSelect.value);
    if(result.ok){
      showToast("Driver assigned to vehicle.", true);
      closeAssignModal();
      render();
    } else {
      showToast("Could not assign driver — please refresh and try again.", false);
    }
  });

  document.getElementById("unassignBtn").addEventListener("click", function(){
    Store.unassignVehicle(assignTargetPlate);
    showToast("Driver unassigned from vehicle.", true);
    closeAssignModal();
    render();
  });

  /* ---------------- Delete ---------------- */
  const deleteModal = document.getElementById("deleteModalBackdrop");
  const deleteMessage = document.getElementById("deleteMessage");
  let deleteTargetPlate = null;

  function openDeleteModal(plate){
    deleteTargetPlate = plate;
    const v = Store.getVehicle(plate);
    if(v.status === "Assigned"){
      deleteMessage.innerHTML = `<strong>${plate}</strong> is currently assigned to a driver and cannot be removed. Unassign it first from the "Assign" action.`;
      document.getElementById("confirmDelete").style.display = "none";
    } else {
      deleteMessage.innerHTML = `Remove <strong>${plate}</strong> from the fleet? This cannot be undone.`;
      document.getElementById("confirmDelete").style.display = "inline-flex";
    }
    deleteModal.classList.add("show");
  }
  document.getElementById("closeDeleteModal").addEventListener("click", () => deleteModal.classList.remove("show"));
  document.getElementById("cancelDelete").addEventListener("click", () => deleteModal.classList.remove("show"));
  document.getElementById("confirmDelete").addEventListener("click", function(){
    const result = Store.deleteVehicle(deleteTargetPlate);
    deleteModal.classList.remove("show");
    if(result.ok){
      showToast("Vehicle removed.", true);
      render();
    } else {
      showToast("Vehicle is in use and cannot be removed.", false);
    }
  });

  /* ---------------- Row action delegation ---------------- */
  tbody.addEventListener("click", function(e){
    const btn = e.target.closest("button[data-action]");
    if(!btn || btn.disabled) return;
    const plate = btn.dataset.plate;
    if(btn.dataset.action === "edit") openVehicleModal(plate);
    if(btn.dataset.action === "assign") openAssignModal(plate);
    if(btn.dataset.action === "delete") openDeleteModal(plate);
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
