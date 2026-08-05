async function loadDashboard() {
    const [vehicles, drivers] = await Promise.all([
    ManagerApi.getVehicles(),
    ManagerApi.getDrivers()
]);

    document.getElementById("totalVehicles").textContent = vehicles.length;
    document.getElementById("availableVehicles").textContent =
        vehicles.filter(v => v.status === "Available").length;

    document.getElementById("totalDrivers").textContent = drivers.length;
    document.getElementById("availableDrivers").textContent =
        drivers.filter(d => d.status === "Available").length;

    const maintenanceVehicles = vehicles.filter(v => v.status === "Maintenance");
    const maintenanceRows = document.getElementById("maintenanceRows");

    if (maintenanceVehicles.length === 0) {
        maintenanceRows.innerHTML =
            `<tr class="empty-row"><td colspan="3">No vehicles are in maintenance right now.</td></tr>`;
    } else {
        maintenanceRows.innerHTML = maintenanceVehicles.map(v => `
            <tr>
                <td><strong>${v.plate}</strong></td>
                <td>${v.type}</td>
                <td>${v.branch}</td>
            </tr>
        `).join("");
    }
}

loadDashboard();