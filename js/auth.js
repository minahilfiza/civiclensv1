/* =====================================================================
   CivicLens - auth.js
   Login, register, logout, session check and the role guard.

   The logged-in user id is kept in sessionStorage (per browser TAB).
   That means you can open one tab as citizen, one as admin and one as
   officer at the same time - while all tabs share the SAME data in
   localStorage. Perfect for testing how the portals are linked.
   ===================================================================== */

const SESSION_KEY = "civiclens_session";

// Which page each role lives on.
const ROLE_PAGES = {
  citizen: "citizen.html",
  admin: "admin.html",
  officer: "officer.html"
};

// Check a username + password. Returns { ok, user, message }.
function login(username, password) {
  const user = getUserByUsername(username);
  if (!user || user.password !== password) {
    return { ok: false, message: "Wrong username or password." };
  }
  if (user.active === false) {
    return { ok: false, message: "This account has been deactivated. Please contact the city admin." };
  }
  sessionStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user: user };
}

// Create a new citizen account. Returns { ok, user, message }.
function registerCitizen(form) {
  const username = form.username.trim();
  if (!/^[a-zA-Z0-9_.]{3,20}$/.test(username)) {
    return { ok: false, message: "Username must be 3-20 letters, numbers, dots or underscores." };
  }
  if (getUserByUsername(username)) {
    return { ok: false, message: "This username is already taken. Please choose another." };
  }
  const passwordProblem = checkPasswordStrength(form.password);
  if (passwordProblem) return { ok: false, message: passwordProblem };

  const user = {
    id: generateId("u"),
    username: username,
    password: form.password,
    role: "citizen",
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    city: form.city,
    joinedAt: nowISO(),
    active: true
  };
  const users = getUsers();
  users.push(user);
  saveUsers(users);
  sessionStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user: user };
}

// Simple password rule: 6+ characters with at least one letter and one number.
// Returns an error message, or "" when the password is fine.
function checkPasswordStrength(password) {
  if (!password || password.length < 6) return "Password must be at least 6 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "Password must contain letters and numbers.";
  return "";
}

// The user who is logged in on this tab (or null).
function getCurrentUser() {
  const id = sessionStorage.getItem(SESSION_KEY);
  return id ? getUserById(id) : null;
}

// Log out and go back to the login page.
function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = "index.html";
}

// Send a user to their own portal page.
function redirectByRole(user) {
  window.location.href = ROLE_PAGES[user.role] || "index.html";
}

// Role guard: call at the top of each portal page.
// If nobody is logged in, or the role does not match, leave the page.
function requireRole(role) {
  const user = getCurrentUser();
  if (!user || user.active === false) {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.replace("index.html?reason=login");
    return null;
  }
  if (user.role !== role) {
    window.location.replace(ROLE_PAGES[user.role] + "#denied");
    return null;
  }
  document.body.classList.remove("is-loading");   // page may be shown now
  return user;
}
