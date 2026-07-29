/* Customer login page logic */

(async function(){
  const session = CustomerApi.getSession();
  if(session && session.token){
    window.location.href = "customer.html";
    return;
  }

  const loginForm = document.getElementById("customerLoginForm");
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

    loginButton.disabled = true;

    try{
      await CustomerApi.login(username, password);
      window.location.href = "customer.html";
    } catch(error){
      if(error.status === 423 || error.payload?.error === "locked"){
        showAlert("This account is locked after too many failed attempts. Contact support.", true);
      } else {
        showAlert("Incorrect username or password.", false);
      }
    } finally {
      loginButton.disabled = false;
    }
  });
})();
