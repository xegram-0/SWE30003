/* Login page logic */
 
// If already logged in, skip straight to the dashboard.
async function checkLogin() {
  if (ManagerApi.getLoggedInManager()) {
    window.location.href = "manager-dashboard.html";
  }
}
checkLogin();
const loginForm = document.getElementById("loginForm");
const usernameField = document.getElementById("usernameField");
const passwordField = document.getElementById("passwordField");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const alertBox = document.getElementById("alertBox");
const loginButton = document.getElementById("loginButton");
 
function showAlert(message, isLockAlert){
  alertBox.textContent = message;
  alertBox.className = "alert show " + (isLockAlert ? "alert-lock" : "alert-error");
}
 
function hideAlert(){
  alertBox.className = "alert";
}
 
loginForm.addEventListener("submit", async function(event){
  event.preventDefault();
  hideAlert();
  usernameField.classList.remove("has-error");
  passwordField.classList.remove("has-error");
 
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
 
  // Check required fields before contacting the "server".
  let hasError = false;
  if(!Validate.required(username)){
    usernameField.classList.add("has-error");
    hasError = true;
  }
  if(!Validate.required(password)){
    passwordField.classList.add("has-error");
    hasError = true;
  }
  if(hasError) return;
 
try {
  await ManagerApi.login(username, password);
  window.location.href = "/manager-dashboard.html";
} catch (error) {
  if (error.payload?.reason === "locked") {
    showAlert(
      "This account is locked after too many failed attempts. Contact your administrator.",
      true
    );
  } else {
    const extra = error.payload?.attemptsLeft != null
      ? ` (${error.payload.attemptsLeft} attempt(s) left before lockout)`
      : "";

    showAlert("Incorrect username or password." + extra, false);
  }
}});

