/* Customer profile and settings page logic */

(async function(){
  const user = await CustomerApi.requireLogin();
  if(!user) return;

  if(user.role !== "Customer"){
    window.location.href = "manager-login.html";
    return;
  }

  let currentState = user;

  const alertBox = document.getElementById("alertBox");
  const logoutButton = document.getElementById("logoutButton");

  const overviewFields = {
    customerId: document.getElementById("customerId"),
    accountName: document.getElementById("accountName"),
    accountUsername: document.getElementById("accountUsername"),
    accountEmail: document.getElementById("accountEmail"),
    accountPhone: document.getElementById("accountPhone")
  };

  const profileForm = document.getElementById("profileForm");
  const resetProfileButton = document.getElementById("resetProfileButton");
  const profileButton = document.getElementById("saveProfileButton");
  const nameField = document.getElementById("nameField");
  const phoneField = document.getElementById("phoneField");
  const emailField = document.getElementById("emailField");
  const usernameField = document.getElementById("usernameField");
  const fullNameInput = document.getElementById("fullName");
  const phoneInput = document.getElementById("phone");
  const emailInput = document.getElementById("email");
  const usernameInput = document.getElementById("username");

  const passwordForm = document.getElementById("passwordForm");
  const passwordButton = document.getElementById("savePasswordButton");
  const currentPasswordField = document.getElementById("currentPasswordField");
  const newPasswordField = document.getElementById("newPasswordField");
  const confirmPasswordField = document.getElementById("confirmPasswordField");
  const currentPasswordInput = document.getElementById("currentPassword");
  const newPasswordInput = document.getElementById("newPassword");
  const confirmPasswordInput = document.getElementById("confirmPassword");

  const preferencesForm = document.getElementById("preferencesForm");
  const emailNotificationsInput = document.getElementById("emailNotifications");
  const smsNotificationsInput = document.getElementById("smsNotifications");
  const receiptCopiesInput = document.getElementById("receiptCopies");

  function showAlert(message, type){
    alertBox.textContent = message;
    alertBox.className = `alert show ${type === "success" ? "alert-success" : "alert-error"}`;
  }

  function hideAlert(){
    alertBox.className = "alert";
    alertBox.textContent = "";
  }

  function clearFieldErrors(){
    [nameField, phoneField, emailField, usernameField, currentPasswordField, newPasswordField, confirmPasswordField]
      .forEach(function(field){
        field.classList.remove("has-error");
      });
  }

  function markInvalid(field){
    field.classList.add("has-error");
  }

  function getCustomerDefaults(){
    return {
      id: currentState.id || user.id,
      name: currentState.name || user.name,
      phone: currentState.phone || "",
      email: currentState.email || "",
      username: currentState.username || "",
      preferences: {
        emailNotifications: currentState.preferences ? currentState.preferences.emailNotifications !== false : true,
        smsNotifications: currentState.preferences ? currentState.preferences.smsNotifications !== false : true,
        receiptCopies: currentState.preferences ? currentState.preferences.receiptCopies !== false : true
      }
    };
  }

  function renderOverview(data){
    overviewFields.customerId.textContent = data.id;
    overviewFields.accountName.textContent = data.name;
    overviewFields.accountUsername.textContent = data.username || "—";
    overviewFields.accountEmail.textContent = data.email || "—";
    overviewFields.accountPhone.textContent = data.phone || "—";
  }

  function populateForms(){
    const defaults = getCustomerDefaults();

    fullNameInput.value = defaults.name;
    phoneInput.value = defaults.phone;
    emailInput.value = defaults.email;
    usernameInput.value = defaults.username;

    emailNotificationsInput.checked = defaults.preferences.emailNotifications;
    smsNotificationsInput.checked = defaults.preferences.smsNotifications;
    receiptCopiesInput.checked = defaults.preferences.receiptCopies;

    renderOverview(defaults);
  }

  function saveSessionName(customer){
    const session = CustomerApi.getSession();
    if(session && session.token){
      CustomerApi.setSession({ token: session.token, customer });
    }
  }

  profileForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();
    clearFieldErrors();

    const nextName = fullNameInput.value.trim();
    const nextPhone = phoneInput.value.trim();
    const nextEmail = emailInput.value.trim();
    const nextUsername = usernameInput.value.trim();

    let valid = true;

    if(!Validate.required(nextName)){
      markInvalid(nameField);
      valid = false;
    }
    if(!Validate.required(nextPhone) || !Validate.phone(nextPhone)){
      markInvalid(phoneField);
      valid = false;
    }
    if(!Validate.required(nextEmail) || !Validate.email(nextEmail)){
      markInvalid(emailField);
      valid = false;
    }
    if(!Validate.required(nextUsername) || nextUsername.length < 4 || nextUsername.length > 20){
      markInvalid(usernameField);
      valid = false;
    }

    if(!valid){
      showAlert("Please fix the highlighted fields and try again.", "error");
      return;
    }

    profileButton.disabled = true;

    try{
      const customer = await CustomerApi.updateMe({
        name: nextName,
        phone: nextPhone,
        email: nextEmail,
        username: nextUsername
      });
      currentState = customer;
      saveSessionName(customer);
      renderOverview(customer);
      showAlert("Profile updated successfully.", "success");
    } catch(error){
      if(error.status === 409 || error.payload?.error === "username-taken"){
        markInvalid(usernameField);
        showAlert("That username is already in use. Please choose another one.", "error");
      } else {
        showAlert("We could not update your profile right now.", "error");
      }
    } finally {
      profileButton.disabled = false;
    }
  });

  resetProfileButton.addEventListener("click", function(){
    populateForms();
    hideAlert();
  });

  passwordForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();
    clearFieldErrors();

    const currentPassword = currentPasswordInput.value;
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    let valid = true;

    if(!Validate.required(currentPassword)){
      markInvalid(currentPasswordField);
      valid = false;
    }
    if(!Validate.required(newPassword) || newPassword.length < 8){
      markInvalid(newPasswordField);
      valid = false;
    }
    if(confirmPassword !== newPassword || !Validate.required(confirmPassword)){
      markInvalid(confirmPasswordField);
      valid = false;
    }

    if(!valid){
      showAlert("Please fix the highlighted password fields and try again.", "error");
      return;
    }

    passwordButton.disabled = true;

    try{
      await CustomerApi.changePassword(currentPassword, newPassword);
      currentPasswordInput.value = "";
      newPasswordInput.value = "";
      confirmPasswordInput.value = "";
      showAlert("Password updated successfully.", "success");
    } catch(error){
      if(error.payload?.error === "invalid-password"){
        markInvalid(currentPasswordField);
        showAlert("Your current password is incorrect.", "error");
      } else {
        showAlert("We could not update your password right now.", "error");
      }
    } finally {
      passwordButton.disabled = false;
    }
  });

  preferencesForm.addEventListener("submit", async function(event){
    event.preventDefault();
    hideAlert();

    try{
      const customer = await CustomerApi.updateMe({
        preferences: {
          emailNotifications: emailNotificationsInput.checked,
          smsNotifications: smsNotificationsInput.checked,
          receiptCopies: receiptCopiesInput.checked
        }
      });

      currentState = customer;
      showAlert("Preferences saved successfully.", "success");
    } catch(error){
      showAlert("We could not update your preferences right now.", "error");
    }
  });

  logoutButton.addEventListener("click", function(){
    CustomerApi.logout();
    window.location.href = "customer-login.html";
  });

  populateForms();
})();
