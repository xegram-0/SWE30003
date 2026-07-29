/* Customer registration page logic */

(async function(){
  const session = CustomerApi.getSession();
  if(session && session.token){
    window.location.href = "customer.html";
    return;
  }

  const registerForm = document.getElementById("customerRegisterForm");
  const nameField = document.getElementById("nameField");
  const phoneField = document.getElementById("phoneField");
  const emailField = document.getElementById("emailField");
  const usernameField = document.getElementById("usernameField");
  const passwordField = document.getElementById("passwordField");
  const confirmPasswordField = document.getElementById("confirmPasswordField");
  const fullNameInput = document.getElementById("fullName");
  const phoneInput = document.getElementById("phone");
  const emailInput = document.getElementById("email");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const confirmPasswordInput = document.getElementById("confirmPassword");
  const alertBox = document.getElementById("alertBox");
  const autofillRegisterButton = document.getElementById("autofillRegisterButton");
  const registerButton = document.getElementById("registerButton");

  function showAlert(message, type){
    alertBox.textContent = message;
    alertBox.className = "alert show " + (type === "success" ? "alert-success" : "alert-error");
  }

  function hideAlert(){
    alertBox.className = "alert";
  }

  function clearFieldErrors(){
    [nameField, phoneField, emailField, usernameField, passwordField, confirmPasswordField].forEach(function(field){
      field.classList.remove("has-error");
    });
  }

  function markInvalid(field){
    field.classList.add("has-error");
  }

  function autofillDemoCustomer(){
    fullNameInput.value = "Nguyen Thi Mai";
    phoneInput.value = "0938 112 004";
    emailInput.value = "mai@example.com";
    usernameInput.value = `mai${Math.floor(100 + Math.random() * 900)}`;
    passwordInput.value = "Customer@123";
    confirmPasswordInput.value = "Customer@123";
    clearFieldErrors();
    hideAlert();
    fullNameInput.focus();
  }

  autofillRegisterButton.addEventListener("click", function(){
    autofillDemoCustomer();
  });

  registerForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();
    clearFieldErrors();

    const fullName = fullNameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    let isValid = true;

    if(!Validate.required(fullName)){
      markInvalid(nameField);
      isValid = false;
    }
    if(!Validate.required(phone) || !Validate.phone(phone)){
      markInvalid(phoneField);
      isValid = false;
    }
    if(!Validate.required(email) || !Validate.email(email)){
      markInvalid(emailField);
      isValid = false;
    }
    if(!Validate.required(username) || username.length < 4 || username.length > 20){
      markInvalid(usernameField);
      isValid = false;
    }
    if(!Validate.required(password) || password.length < 8){
      markInvalid(passwordField);
      isValid = false;
    }
    if(!Validate.required(confirmPassword) || confirmPassword !== password){
      markInvalid(confirmPasswordField);
      isValid = false;
    }

    if(!isValid){
      showAlert("Please fix the highlighted fields and try again.", "error");
      return;
    }

    registerButton.disabled = true;

    try{
      await CustomerApi.register({
        name: fullName,
        phone,
        email,
        username,
        password
      });
      showAlert("Account created successfully. Taking you to your customer portal...", "success");
      setTimeout(function(){
        window.location.href = "customer.html";
      }, 700);
    } catch(error){
      if(error.status === 409 || error.payload?.error === "username-taken"){
        markInvalid(usernameField);
        showAlert("That username is already in use. Please choose another one.", "error");
      } else {
        showAlert("We could not create your account right now.", "error");
      }
    } finally {
      registerButton.disabled = false;
    }
  });
})();
