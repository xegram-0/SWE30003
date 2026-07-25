(function(){
  // Already logged in? skip straight to dashboard.
  if(Store.getSession()){
    window.location.href = "manager.html";
    return;
  }

  const form = document.getElementById("loginForm");
  const usernameField = document.getElementById("usernameField");
  const passwordField = document.getElementById("passwordField");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const banner = document.getElementById("banner");
  const submitBtn = document.getElementById("submitBtn");

  function clearFieldErrors(){
    usernameField.classList.remove("invalid");
    passwordField.classList.remove("invalid");
  }
  function showBanner(message, kind){
    banner.textContent = message;
    banner.className = "banner show " + (kind === "lock" ? "banner-lock" : "banner-error");
  }
  function hideBanner(){
    banner.className = "banner";
  }

  form.addEventListener("submit", function(e){
    e.preventDefault();
    clearFieldErrors();
    hideBanner();

    const username = usernameInput.value;
    const password = passwordInput.value;

    // ---- Input validation (SRS 1.2.3: Invalid Data Exception) ----
    let hasError = false;
    if(!Validate.required(username)){
      usernameField.classList.add("invalid");
      hasError = true;
    }
    if(!Validate.required(password)){
      passwordField.classList.add("invalid");
      hasError = true;
    }
    if(hasError) return;

    // ---- Authenticate ----
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in…";

    setTimeout(function(){ // tiny delay so the loading state is visible
      const result = Store.authenticate(username, password);

      if(result.ok){
        if(result.account.role !== "OrderManager"){
          showBanner("This console is for Order Manager accounts only. Contact your administrator if you believe this is an error.", "error");
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign in";
          return;
        }
        Store.startSession(result.account);
        window.location.href = "manager.html";
        return;
      }

      // Per SRS 1.2.2 / Task 2: never reveal which field was wrong.
      if(result.reason === "locked"){
        showBanner("This account has been temporarily locked after multiple failed attempts. Please contact your system administrator to unlock it.", "lock");
      } else {
        const remaining = result.remaining;
        const suffix = (typeof remaining === "number")
          ? ` You have ${remaining} attempt${remaining === 1 ? "" : "s"} remaining before this account is locked.`
          : "";
        showBanner("Invalid username or password." + suffix, "error");
      }
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign in";
    }, 350);
  });

  // Clear inline error state as the user starts fixing a field.
  usernameInput.addEventListener("input", () => usernameField.classList.remove("invalid"));
  passwordInput.addEventListener("input", () => passwordField.classList.remove("invalid"));
})();
