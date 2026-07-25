(function(){
  const session = Store.requireSession();
  if(!session) return;

  document.getElementById("whoName").textContent = session.name;
  document.getElementById("whoRole").textContent = session.role === "OrderManager" ? "Order Manager" : session.role;
  document.getElementById("avatarInitial").textContent = session.name.split(" ").map(p => p[0]).slice(-2).join("");
  document.getElementById("welcomeName").textContent = ", " + session.name.split(" ").slice(-1)[0];

  document.getElementById("logoutBtn").addEventListener("click", function(){
    Store.endSession();
    window.location.href = "index.html";
  });

  const vehicles = Store.getVehicles();
  const drivers = Store.getDrivers();

  document.getElementById("statTotalVehicles").textContent = vehicles.length;
  document.getElementById("statAvailVehicles").textContent = vehicles.filter(v => v.status === "Available").length;
  document.getElementById("statTotalDrivers").textContent = drivers.length;
  document.getElementById("statAvailDrivers").textContent = drivers.filter(d => d.status === "Available").length;

  const badgeClass = { Available: "badge-available", Assigned: "badge-assigned", Maintenance: "badge-maintenance" };
  const attention = vehicles.filter(v => v.status === "Maintenance");
  const tbody = document.getElementById("attentionRows");

  if(attention.length === 0){
    tbody.innerHTML = `<tr><td colspan="4" class="text-muted" style="text-align:center; padding:28px;">No vehicles currently need attention.</td></tr>`;
  } else {
    tbody.innerHTML = attention.map(v => `
      <tr>
        <td><strong>${v.licensePlate}</strong></td>
        <td>${v.type}</td>
        <td>${v.branch}</td>
        <td><span class="badge ${badgeClass[v.status]}">${v.status}</span></td>
      </tr>
    `).join("");
  }
})();
