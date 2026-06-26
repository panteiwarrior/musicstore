// -------------------------------------------------------
// MAIN.JS: Client-Side Interactions
// Handles login form submission, validation, and UI feedback.
// No frameworks — plain JS for minimal load and Vercel compatibility.
// -------------------------------------------------------

// -------------------------------------------------------
// SECTION: Login Form
// -------------------------------------------------------

(function initLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form) return; // Only run on pages that have the login form

  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const submitBtn = document.getElementById("submitBtn");
  const errorBox = document.getElementById("loginError");

  // --- Show Error Message ---
  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add("is-visible");
    usernameInput.classList.add("is-error");
    passwordInput.classList.add("is-error");
  }

  // --- Clear Error Message ---
  function clearError() {
    errorBox.classList.remove("is-visible");
    errorBox.textContent = "";
    usernameInput.classList.remove("is-error");
    passwordInput.classList.remove("is-error");
  }

  // --- Set Loading State on Button ---
  function setLoading(isLoading) {
    if (isLoading) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in…";
      submitBtn.classList.add("is-loading");
    } else {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
      submitBtn.classList.remove("is-loading");
    }
  }

  // --- Clear errors when user starts typing ---
  [usernameInput, passwordInput].forEach(function (input) {
    input.addEventListener("input", clearError);
  });

  // --- Form Submit Handler ---
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearError();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    // Client-side validation before sending request
    if (!username || !password) {
      showError("Please enter both username and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (data.success) {
        // Redirect to dashboard on success
        window.location.href = data.redirect || "/dashboard";
      } else {
        setLoading(false);
        showError(data.message || "Login failed. Please try again.");
        passwordInput.value = ""; // Clear password field on failure
        passwordInput.focus();
      }

    } catch (err) {
      setLoading(false);
      showError("Unable to connect. Please check your connection and try again.");
      console.error("[Login] Fetch error:", err);
    }
  });
})();

// -------------------------------------------------------
// SECTION: Dashboard
// Fetches session info and personalizes the UI on load.
// -------------------------------------------------------

(function initDashboard() {
  const greetingEl = document.getElementById("dashGreeting");
  const roleEl = document.getElementById("dashRole");
  const subEl = document.getElementById("dashSub");

  if (!greetingEl) return; // Only run on dashboard page

  // --- Fetch current user session from server ---
  fetch("/session-info")
    .then(function (res) {
      if (!res.ok) {
        window.location.href = "/login";
        return;
      }
      return res.json();
    })
    .then(function (data) {
      if (!data) return;

      // Personalize greeting
      greetingEl.textContent = "Hello, " + data.displayName + ".";

      // Display sub-text based on role
      if (data.role === "admin") {
        subEl.textContent = "You're signed in as Administrator.";
        roleEl.textContent = "Admin";
        roleEl.classList.add("topbar__role--admin");
      } else {
        subEl.textContent = "You're signed in as Music Teacher.";
        roleEl.textContent = "Music Teacher";
      }
    })
    .catch(function () {
      window.location.href = "/login";
    });
})();
