/* Builds the sidebar for manager.html / vehicles.html / drivers.html
   so the markup only lives in one place. Each page just needs:
     <div id="sidebar"></div>
   and must set window.currentPage to "dashboard" | "vehicles" | "drivers"
   before this script runs. */
 
function renderSidebar(){
  const user = Store.requireLogin();
  if(!user) return; // requireLogin() already redirected to index.html
 
  const links = [
    { key: "dashboard", href: "manager.html", label: "Dashboard" },
    { key: "vehicles", href: "vehicles.html", label: "Vehicle Management" },
    { key: "drivers", href: "drivers.html", label: "Driver Management" }
  ];
 
  const linksHtml = links.map(link => {
    const activeClass = (link.key === window.currentPage) ? " active" : "";
    return `<a href="${link.href}" class="nav-link${activeClass}">${link.label}</a>`;
  }).join("");
 
  document.getElementById("sidebar").innerHTML = `
    <div class="logo">Smart<span>FM</span></div>
    ${linksHtml}
    <div class="sidebar-user">
      <div class="name">${user.name}</div>
      <div class="role">Order Manager</div>
      <button class="btn btn-outline btn-small" id="logoutButton" style="width:100%;">Log out</button>
    </div>
  `;
 
  document.getElementById("logoutButton").addEventListener("click", function(){
    Store.logout();
    window.location.href = "index.html";
  });
}
 
renderSidebar();