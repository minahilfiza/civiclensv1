/* =====================================================================
   CivicLens - data.js
   ---------------------------------------------------------------------
   The ONE data layer used by all three portals (citizen, admin, officer).
   Everything is stored in the browser's localStorage, so every page
   opened in the same browser reads and writes the same data.

   Sections in this file:
     1. Storage keys + basic read/write helpers
     2. Fixed lists (statuses, departments)
     3. Small utilities (ids, dates, hashing, escaping)
     4. Getters / setters for each collection
     5. Report actions (create, support, assign, status, comments)
     6. Messages + notifications
     7. Image helpers (read + compress with canvas)
     8. Seed data (loaded automatically on first visit)
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. STORAGE KEYS + BASIC HELPERS
   --------------------------------------------------------------------- */

// All keys start with "civiclens_" so they never clash with other sites.
const KEYS = {
  users: "civiclens_users",
  cities: "civiclens_cities",
  categories: "civiclens_categories",
  reports: "civiclens_reports",
  messages: "civiclens_messages",
  notifications: "civiclens_notifications",
  counter: "civiclens_report_counter",
  seeded: "civiclens_seed_version"
};

// Change this number to force fresh seed data for everyone.
const SEED_VERSION = "6";

// Read a JSON list from localStorage (returns [] if missing or broken).
function loadList(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.warn("Could not read " + key, error);
    return [];
  }
}

// Save a list to localStorage. Throws a friendly error if storage is full.
function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (error) {
    throw new Error("Browser storage is full. Please delete some old reports or use a smaller photo.");
  }
}

/* ---------------------------------------------------------------------
   2. FIXED LISTS
   --------------------------------------------------------------------- */

// The ONLY statuses a report can have (in workflow order).
const STATUSES = ["Pending", "Assigned", "In Progress", "Resolved", "Rejected"];

// Departments an officer can belong to. Each category is handled by one of these.
const DEPARTMENTS = ["Roads & Infrastructure", "Water & Sanitation", "Electricity & Lighting"];

/* ---------------------------------------------------------------------
   3. SMALL UTILITIES
   --------------------------------------------------------------------- */

// Make a short unique id like "u_k3j9x2" (used for users, comments, messages).
function generateId(prefix) {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Make the next readable report id, e.g. "CL-1024".
function nextReportId() {
  const current = parseInt(localStorage.getItem(KEYS.counter) || "1000", 10);
  const next = current + 1;
  localStorage.setItem(KEYS.counter, String(next));
  return "CL-" + next;
}

// Current time as an ISO string (stored in every record).
function nowISO() {
  return new Date().toISOString();
}

// Simple string hash (djb2). Same input always gives the same short code.
// Used to fingerprint uploaded photos for duplicate detection.
function hashString(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return "h" + (hash >>> 0).toString(16) + "_" + text.length.toString(16);
}

// Normalise a title for comparison: trimmed, lower-case, single spaces.
function normaliseTitle(title) {
  return String(title || "").trim().toLowerCase().replace(/\s+/g, " ");
}

// Escape text before putting it into HTML (stops broken layouts and script injection).
function escapeHTML(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Format a date like "12 Dec 2026".
function formatDate(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Format a date with time like "12 Dec 2026, 3:45 pm".
function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return formatDate(iso) + ", " + d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
}

// Friendly relative time like "5 min ago" or "3 days ago".
function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
  const days = Math.floor(hours / 24);
  if (days < 30) return days + (days === 1 ? " day ago" : " days ago");
  return formatDate(iso);
}

/* ---------------------------------------------------------------------
   4. GETTERS / SETTERS
   --------------------------------------------------------------------- */

// ---- Users ----
function getUsers() { return loadList(KEYS.users); }
function saveUsers(users) { saveList(KEYS.users, users); }
function getUserById(id) { return getUsers().find(function (u) { return u.id === id; }) || null; }
function getUserByUsername(username) {
  const wanted = String(username || "").trim().toLowerCase();
  return getUsers().find(function (u) { return u.username.toLowerCase() === wanted; }) || null;
}
function getUsersByRole(role) { return getUsers().filter(function (u) { return u.role === role; }); }

// Update some fields of one user and save.
function updateUser(id, changes) {
  const users = getUsers();
  const index = users.findIndex(function (u) { return u.id === id; });
  if (index === -1) return null;
  users[index] = Object.assign({}, users[index], changes);
  saveUsers(users);
  return users[index];
}

// Show "Name" for a user id (or a fallback when the user was removed).
function userName(id) {
  const user = getUserById(id);
  return user ? user.name : "Removed user";
}

// ---- Cities and categories ----
function getCities() { return loadList(KEYS.cities); }
function saveCities(list) { saveList(KEYS.cities, list); }
function getCategories() { return loadList(KEYS.categories); }        // [{ name, department }]
function saveCategories(list) { saveList(KEYS.categories, list); }
function getCategoryNames() { return getCategories().map(function (c) { return c.name; }); }

// Which department handles a category (used to match officers).
function departmentForCategory(categoryName) {
  const found = getCategories().find(function (c) { return c.name === categoryName; });
  return found ? found.department : "";
}

// ---- Reports ----
function getReports() { return loadList(KEYS.reports); }
function saveReports(list) { saveList(KEYS.reports, list); }
function getReportById(id) { return getReports().find(function (r) { return r.id === id; }) || null; }

// Replace one report in storage with an updated copy.
function saveReport(report) {
  const reports = getReports();
  const index = reports.findIndex(function (r) { return r.id === report.id; });
  if (index === -1) reports.unshift(report); else reports[index] = report;
  saveReports(reports);
  return report;
}

// Delete a report for good.
function deleteReport(id) {
  saveReports(getReports().filter(function (r) { return r.id !== id; }));
}

// Newest first sorter used everywhere.
function newestFirst(a, b) {
  return new Date(b.createdAt) - new Date(a.createdAt);
}

// Officers who can handle a report: same city AND their department handles the category.
function getMatchingOfficers(report) {
  const department = departmentForCategory(report.category);
  return getUsersByRole("officer").filter(function (o) {
    return o.active !== false && o.city === report.city && o.department === department;
  });
}

// Count an officer's work by status.
function getOfficerWorkload(officerId) {
  const mine = getReports().filter(function (r) { return r.assignedOfficer === officerId; });
  return {
    assigned: mine.filter(function (r) { return r.status === "Assigned"; }).length,
    inProgress: mine.filter(function (r) { return r.status === "In Progress"; }).length,
    resolved: mine.filter(function (r) { return r.status === "Resolved"; }).length,
    total: mine.length
  };
}

/* ---------------------------------------------------------------------
   5. REPORT ACTIONS
   Every change goes through these functions so history + notifications
   are always recorded the same way.
   --------------------------------------------------------------------- */

// Build a history entry: who did what, when.
function makeHistoryEntry(status, actor, note) {
  return {
    status: status,
    note: note || "",
    by: actor ? actor.id : "system",
    byName: actor ? actor.name : "System",
    byRole: actor ? actor.role : "system",
    at: nowISO()
  };
}

// Find an existing report with the SAME photo hash AND the SAME title.
function findDuplicateReport(title, imageHash) {
  const wantedTitle = normaliseTitle(title);
  return getReports().find(function (r) {
    return r.imageHash === imageHash && normaliseTitle(r.title) === wantedTitle;
  }) || null;
}

// Create a new report OR, if it is a duplicate, add the citizen as a supporter.
// Returns { type: "created" | "supported" | "already", report }.
function submitReport(data, citizen) {
  const duplicate = findDuplicateReport(data.title, data.imageHash);

  if (duplicate) {
    if (duplicate.reportedBy === citizen.id || duplicate.supporters.indexOf(citizen.id) !== -1) {
      return { type: "already", report: duplicate };
    }
    addSupporter(duplicate.id, citizen);
    return { type: "supported", report: getReportById(duplicate.id) };
  }

  const report = {
    id: nextReportId(),
    title: data.title.trim(),
    description: data.description.trim(),
    category: data.category,
    city: data.city,
    area: data.area.trim(),
    image: data.image,
    imageHash: data.imageHash,
    afterImage: "",
    status: "Pending",
    supporters: [],
    supporterCount: 0,
    reportedBy: citizen.id,
    assignedOfficer: "",
    rejectReason: "",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    history: [makeHistoryEntry("Pending", citizen, "Report submitted")],
    comments: []
  };
  saveReport(report);
  notifyRole("admin", "New report " + report.id + " in " + report.city + ": " + report.title, report.id);
  return { type: "created", report: report };
}

// Add a citizen as supporter (once per user). Returns true if added.
function addSupporter(reportId, citizen) {
  const report = getReportById(reportId);
  if (!report) return false;
  if (report.reportedBy === citizen.id || report.supporters.indexOf(citizen.id) !== -1) return false;
  report.supporters.push(citizen.id);
  report.supporterCount = report.supporters.length;
  report.updatedAt = nowISO();
  saveReport(report);
  notifyUser(report.reportedBy, citizen.name + " supported your report " + report.id + ".", report.id);
  return true;
}

// Assign (or reassign) an officer. Status goes back to "Assigned" so the officer accepts it.
function assignOfficer(reportId, officerId, actor) {
  const report = getReportById(reportId);
  const officer = getUserById(officerId);
  if (!report || !officer) return null;

  const previousOfficer = report.assignedOfficer;
  report.assignedOfficer = officerId;
  report.status = "Assigned";
  report.rejectReason = "";
  report.updatedAt = nowISO();
  const verb = previousOfficer && previousOfficer !== officerId ? "Reassigned to " : "Assigned to ";
  report.history.push(makeHistoryEntry("Assigned", actor, verb + officer.name + " (" + officer.department + ")"));
  saveReport(report);

  notifyUser(officerId, "New request " + report.id + " assigned to you: " + report.title, report.id);
  if (previousOfficer && previousOfficer !== officerId) {
    notifyUser(previousOfficer, "Report " + report.id + " was reassigned to another officer.", report.id);
  }
  notifyCitizens(report, "Your report " + report.id + " was assigned to " + officer.name + ".");
  return report;
}

// Change status and record it. Used by admin and officer.
function changeReportStatus(reportId, newStatus, actor, note) {
  const report = getReportById(reportId);
  if (!report || STATUSES.indexOf(newStatus) === -1) return null;

  const previousOfficer = report.assignedOfficer;
  report.status = newStatus;
  report.updatedAt = nowISO();
  report.rejectReason = newStatus === "Rejected" ? (note || "") : "";
  if (newStatus === "Pending") report.assignedOfficer = "";   // back in the queue for reassignment
  report.history.push(makeHistoryEntry(newStatus, actor, note));
  saveReport(report);

  // Tell the people who care.
  const message = "Report " + report.id + " is now " + newStatus + (note ? ": " + note : ".");
  notifyCitizens(report, message);
  if (actor && actor.role === "officer") notifyRole("admin", actor.name + " marked " + report.id + " as " + newStatus + ".", report.id);
  if (actor && actor.role === "admin" && previousOfficer) notifyUser(previousOfficer, "Admin set " + report.id + " to " + newStatus + ".", report.id);
  return report;
}

// Add a public comment (visible to citizen, officer and admin).
function addComment(reportId, actor, text) {
  const report = getReportById(reportId);
  if (!report || !text.trim()) return null;
  report.comments.push({
    id: generateId("c"),
    userId: actor.id,
    name: actor.name,
    role: actor.role,
    text: text.trim(),
    createdAt: nowISO()
  });
  report.updatedAt = nowISO();
  saveReport(report);

  // Notify everyone involved except the writer.
  const short = text.trim().length > 60 ? text.trim().slice(0, 60) + "..." : text.trim();
  const line = actor.name + " commented on " + report.id + ": \"" + short + "\"";
  if (actor.role !== "citizen") notifyUser(report.reportedBy, line, report.id);
  if (actor.role !== "officer" && report.assignedOfficer) notifyUser(report.assignedOfficer, line, report.id);
  if (actor.role !== "admin") notifyRole("admin", line, report.id);
  return report;
}

// Save the officer's "after work" photo.
function setAfterImage(reportId, imageData, actor) {
  const report = getReportById(reportId);
  if (!report) return null;
  report.afterImage = imageData;
  report.updatedAt = nowISO();
  report.history.push(makeHistoryEntry(report.status, actor, "Uploaded an after-work photo"));
  saveReport(report);
  return report;
}

/* ---------------------------------------------------------------------
   6. MESSAGES + NOTIFICATIONS
   --------------------------------------------------------------------- */

// ---- Messages (one thread per officer, shared with admin) ----
function getMessages() { return loadList(KEYS.messages); }
function saveMessages(list) { saveList(KEYS.messages, list); }

// All messages in one officer's thread, oldest first.
function getThread(officerId) {
  return getMessages()
    .filter(function (m) { return m.officerId === officerId; })
    .sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); });
}

// Send a message in an officer's thread. fromRole is "admin" or "officer".
function sendMessage(officerId, sender, text) {
  const list = getMessages();
  list.push({
    id: generateId("m"),
    officerId: officerId,
    from: sender.id,
    fromName: sender.name,
    fromRole: sender.role,
    text: text.trim(),
    createdAt: nowISO(),
    read: false
  });
  saveMessages(list);
  if (sender.role === "officer") notifyRole("admin", "New message from " + sender.name, "", "messages");
  else notifyUser(officerId, "New message from Admin", "", "messages");
}

// Mark messages in a thread as read for the person viewing it.
function markThreadRead(officerId, viewerRole) {
  const list = getMessages();
  let changed = false;
  list.forEach(function (m) {
    if (m.officerId === officerId && m.fromRole !== viewerRole && !m.read) { m.read = true; changed = true; }
  });
  if (changed) saveMessages(list);
}

// How many unread messages the viewer has (admin: from all officers).
function countUnreadMessages(viewerRole, officerId) {
  return getMessages().filter(function (m) {
    if (m.read || m.fromRole === viewerRole) return false;
    return viewerRole === "admin" ? true : m.officerId === officerId;
  }).length;
}

// ---- Notifications (the little bell badge) ----
function getNotifications() { return loadList(KEYS.notifications); }
function saveNotifications(list) { saveList(KEYS.notifications, list.slice(0, 300)); }

// Add a notification for one user.
function notifyUser(userId, text, reportId, view) {
  if (!userId) return;
  const list = getNotifications();
  list.unshift({ id: generateId("n"), userId: userId, text: text, reportId: reportId || "", view: view || "", createdAt: nowISO(), read: false });
  saveNotifications(list);
}

// Notify every user with a given role (e.g. all admins).
function notifyRole(role, text, reportId, view) {
  getUsersByRole(role).forEach(function (u) { notifyUser(u.id, text, reportId, view); });
}

// Notify the citizen who reported + everyone who supported the report.
function notifyCitizens(report, text) {
  notifyUser(report.reportedBy, text, report.id);
  report.supporters.forEach(function (id) { notifyUser(id, text, report.id); });
}

// Notifications for one user, newest first.
function getUserNotifications(userId) {
  return getNotifications().filter(function (n) { return n.userId === userId; });
}

// Mark all of a user's notifications as read (only saves when something changed,
// so two open tabs never keep refreshing each other).
function markNotificationsRead(userId) {
  const list = getNotifications();
  let changed = false;
  list.forEach(function (n) { if (n.userId === userId && !n.read) { n.read = true; changed = true; } });
  if (changed) saveNotifications(list);
}

/* ---------------------------------------------------------------------
   7. IMAGE HELPERS
   --------------------------------------------------------------------- */

// Read a File into a base64 data URL.
function readFileAsDataURL(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(new Error("Could not read the photo.")); };
    reader.readAsDataURL(file);
  });
}

// Shrink a photo with a canvas so it fits in localStorage (about 60-150 KB).
function compressImage(dataURL, maxSize, quality) {
  maxSize = maxSize || 960;
  quality = quality || 0.7;
  return new Promise(function (resolve, reject) {
    const img = new Image();
    img.onload = function () {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";                     // white background for transparent PNGs
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = function () { reject(new Error("This file is not a valid image.")); };
    img.src = dataURL;
  });
}

// Full pipeline for an uploaded photo: hash the ORIGINAL data, then compress.
async function prepareUploadedImage(file) {
  if (!file) throw new Error("Please choose a photo.");
  if (!file.type || file.type.indexOf("image/") !== 0) throw new Error("Please choose an image file (JPG, PNG or WEBP).");
  if (file.size > 10 * 1024 * 1024) throw new Error("Photo is too large. Please use one under 10 MB.");
  const original = await readFileAsDataURL(file);
  const imageHash = hashString(original);
  const image = await compressImage(original);
  return { image: image, imageHash: imageHash };
}

/* ---------------------------------------------------------------------
   8. SEED DATA (first visit only)
   --------------------------------------------------------------------- */

// Return an ISO date N days (and H hours) before now.
function daysAgo(days, hours) {
  return new Date(Date.now() - (days * 24 + (hours || 0)) * 3600 * 1000).toISOString();
}

// Load demo users, cities, categories, reports and messages into localStorage.
function seedDatabase() {
  const cities = ["Rawalpindi", "Islamabad", "Lahore", "Karachi", "Peshawar"];
  const categories = [
    { name: "Roads & Potholes", department: "Roads & Infrastructure" },
    { name: "Water Supply", department: "Water & Sanitation" },
    { name: "Sanitation & Garbage", department: "Water & Sanitation" },
    { name: "Electricity", department: "Electricity & Lighting" },
    { name: "Street Lights", department: "Electricity & Lighting" },
    { name: "Drainage", department: "Water & Sanitation" }
  ];

  // ---- Users (passwords are plain text: this is a classroom demo with no server) ----
  const users = [
    { id: "u_admin", username: "admin", password: "Admin@123", role: "admin", name: "City Admin", email: "admin@civiclens.pk", phone: "051-1234567", city: "Islamabad", joinedAt: daysAgo(60), active: true },
    { id: "u_off1", username: "officer1", password: "Officer@123", role: "officer", name: "Ahmed Khan", email: "ahmed.khan@civiclens.pk", phone: "0300-1112233", city: "Rawalpindi", department: "Roads & Infrastructure", joinedAt: daysAgo(55), active: true },
    { id: "u_off2", username: "officer2", password: "Officer@123", role: "officer", name: "Sara Malik", email: "sara.malik@civiclens.pk", phone: "0301-2223344", city: "Islamabad", department: "Water & Sanitation", joinedAt: daysAgo(54), active: true },
    { id: "u_off3", username: "officer3", password: "Officer@123", role: "officer", name: "Bilal Hussain", email: "bilal.hussain@civiclens.pk", phone: "0302-3334455", city: "Lahore", department: "Water & Sanitation", joinedAt: daysAgo(50), active: true },
    { id: "u_off4", username: "officer4", password: "Officer@123", role: "officer", name: "Usman Ali", email: "usman.ali@civiclens.pk", phone: "0303-4445566", city: "Karachi", department: "Electricity & Lighting", joinedAt: daysAgo(48), active: true },
    { id: "u_off5", username: "officer5", password: "Officer@123", role: "officer", name: "Hina Shah", email: "hina.shah@civiclens.pk", phone: "0304-5556677", city: "Peshawar", department: "Roads & Infrastructure", joinedAt: daysAgo(45), active: true },
    // Extra officers so every city has one officer per department (any report can be assigned).
    { id: "u_off6", username: "officer6", password: "Officer@123", role: "officer", name: "Kamran Javed", email: "kamran.javed@civiclens.pk", phone: "0305-6667788", city: "Rawalpindi", department: "Water & Sanitation", joinedAt: daysAgo(44), active: true },
    { id: "u_off7", username: "officer7", password: "Officer@123", role: "officer", name: "Nadia Akram", email: "nadia.akram@civiclens.pk", phone: "0306-7778899", city: "Rawalpindi", department: "Electricity & Lighting", joinedAt: daysAgo(44), active: true },
    { id: "u_off8", username: "officer8", password: "Officer@123", role: "officer", name: "Imran Saeed", email: "imran.saeed@civiclens.pk", phone: "0307-1231231", city: "Islamabad", department: "Roads & Infrastructure", joinedAt: daysAgo(43), active: true },
    { id: "u_off9", username: "officer9", password: "Officer@123", role: "officer", name: "Rabia Tariq", email: "rabia.tariq@civiclens.pk", phone: "0308-3213213", city: "Islamabad", department: "Electricity & Lighting", joinedAt: daysAgo(43), active: true },
    { id: "u_off10", username: "officer10", password: "Officer@123", role: "officer", name: "Asad Mehmood", email: "asad.mehmood@civiclens.pk", phone: "0309-4564564", city: "Lahore", department: "Roads & Infrastructure", joinedAt: daysAgo(42), active: true },
    { id: "u_off11", username: "officer11", password: "Officer@123", role: "officer", name: "Sana Iqbal", email: "sana.iqbal@civiclens.pk", phone: "0310-6546546", city: "Lahore", department: "Electricity & Lighting", joinedAt: daysAgo(42), active: true },
    { id: "u_off12", username: "officer12", password: "Officer@123", role: "officer", name: "Danish Shaikh", email: "danish.shaikh@civiclens.pk", phone: "0312-7897897", city: "Karachi", department: "Roads & Infrastructure", joinedAt: daysAgo(41), active: true },
    { id: "u_off13", username: "officer13", password: "Officer@123", role: "officer", name: "Mehwish Baig", email: "mehwish.baig@civiclens.pk", phone: "0313-9879879", city: "Karachi", department: "Water & Sanitation", joinedAt: daysAgo(41), active: true },
    { id: "u_off14", username: "officer14", password: "Officer@123", role: "officer", name: "Junaid Khattak", email: "junaid.khattak@civiclens.pk", phone: "0314-1472583", city: "Peshawar", department: "Water & Sanitation", joinedAt: daysAgo(40), active: true },
    { id: "u_off15", username: "officer15", password: "Officer@123", role: "officer", name: "Ayesha Gul", email: "ayesha.gul@civiclens.pk", phone: "0316-3692581", city: "Peshawar", department: "Electricity & Lighting", joinedAt: daysAgo(40), active: true },
    { id: "u_cit1", username: "citizen1", password: "User@123", role: "citizen", name: "Ali Raza", email: "ali.raza@example.com", phone: "0311-1234567", city: "Rawalpindi", joinedAt: daysAgo(40), active: true },
    { id: "u_cit2", username: "citizen2", password: "User@123", role: "citizen", name: "Ayesha Siddiqui", email: "ayesha.s@example.com", phone: "0322-7654321", city: "Lahore", joinedAt: daysAgo(38), active: true },
    { id: "u_cit3", username: "citizen3", password: "User@123", role: "citizen", name: "Hamza Qureshi", email: "hamza.q@example.com", phone: "0333-2468101", city: "Islamabad", joinedAt: daysAgo(30), active: true },
    { id: "u_cit4", username: "citizen4", password: "User@123", role: "citizen", name: "Fatima Noor", email: "fatima.noor@example.com", phone: "0345-1357913", city: "Karachi", joinedAt: daysAgo(26), active: true },
    { id: "u_cit5", username: "citizen5", password: "User@123", role: "citizen", name: "Zain Afridi", email: "zain.afridi@example.com", phone: "0315-9876543", city: "Peshawar", joinedAt: daysAgo(20), active: true },
    { id: "u_cit6", username: "citizen6", password: "User@123", role: "citizen", name: "Maryam Javed", email: "maryam.j@example.com", phone: "0321-4567890", city: "Rawalpindi", joinedAt: daysAgo(15), active: true },
    { id: "u_cit7", username: "citizen7", password: "User@123", role: "citizen", name: "Omar Farooq", email: "omar.farooq@example.com", phone: "0332-8765432", city: "Islamabad", joinedAt: daysAgo(12), active: true },
    { id: "u_cit8", username: "citizen8", password: "User@123", role: "citizen", name: "Sadia Rehman", email: "sadia.rehman@example.com", phone: "0346-2345678", city: "Karachi", joinedAt: daysAgo(9), active: true },
    // A second officer for the busiest teams, so the admin has a real choice when assigning.
    { id: "u_off16", username: "officer16", password: "Officer@123", role: "officer", name: "Tariq Mahmood", email: "tariq.mahmood@civiclens.pk", phone: "0317-1112223", city: "Rawalpindi", department: "Roads & Infrastructure", joinedAt: daysAgo(35), active: true },
    { id: "u_off17", username: "officer17", password: "Officer@123", role: "officer", name: "Saima Riaz", email: "saima.riaz@civiclens.pk", phone: "0318-2223334", city: "Islamabad", department: "Water & Sanitation", joinedAt: daysAgo(34), active: true },
    { id: "u_off18", username: "officer18", password: "Officer@123", role: "officer", name: "Hassan Raza", email: "hassan.raza@civiclens.pk", phone: "0319-3334445", city: "Lahore", department: "Water & Sanitation", joinedAt: daysAgo(33), active: true },
    { id: "u_off19", username: "officer19", password: "Officer@123", role: "officer", name: "Kashif Ansari", email: "kashif.ansari@civiclens.pk", phone: "0320-4445556", city: "Karachi", department: "Water & Sanitation", joinedAt: daysAgo(32), active: true },
    { id: "u_off20", username: "officer20", password: "Officer@123", role: "officer", name: "Waqas Khan", email: "waqas.khan@civiclens.pk", phone: "0323-5556667", city: "Peshawar", department: "Roads & Infrastructure", joinedAt: daysAgo(31), active: true }
  ];
  const byId = {};
  users.forEach(function (u) { byId[u.id] = u; });

  // Short helper to describe one seeded report.
  // steps = list of [status, actorId, note, daysAfterCreation]
  function seedReport(n, title, category, city, area, file, reporter, created, supporters, officer, steps, comments, description, afterFile) {
    const createdAt = daysAgo(created, n % 5);
    const history = [{ status: "Pending", note: "Report submitted", by: reporter, byName: byId[reporter].name, byRole: "citizen", at: createdAt }];
    let status = "Pending";
    let rejectReason = "";
    let lastTime = createdAt;
    (steps || []).forEach(function (step) {
      const actor = byId[step[1]];
      lastTime = daysAgo(created - step[3], (n % 5) - 2);
      status = step[0];
      if (status === "Rejected") rejectReason = step[2];
      history.push({ status: step[0], note: step[2], by: actor.id, byName: actor.name, byRole: actor.role, at: lastTime });
    });
    const commentList = (comments || []).map(function (c, i) {
      const actor = byId[c[0]];
      return { id: "c_seed_" + n + "_" + i, userId: actor.id, name: actor.name, role: actor.role, text: c[1], createdAt: daysAgo(created - c[2], (n % 5) - 3) };
    });
    const imagePath = "images/" + file + ".jpg";
    return {
      id: "CL-" + (1000 + n),
      title: title, description: description, category: category, city: city, area: area,
      image: imagePath, imageHash: hashString(imagePath),
      afterImage: afterFile ? "images/" + afterFile + ".jpg" : "",
      status: status, supporters: supporters, supporterCount: supporters.length,
      reportedBy: reporter, assignedOfficer: officer || "", rejectReason: rejectReason,
      createdAt: createdAt, updatedAt: lastTime, history: history, comments: commentList
    };
  }

  const A = "u_admin";
  const reports = [
    // ---------------- Rawalpindi ----------------
    seedReport(1, "Large pothole on Murree Road", "Roads & Potholes", "Rawalpindi", "Murree Road, near Committee Chowk", "pothole-murree-road", "u_cit1", 9,
      ["u_cit3", "u_cit5", "u_cit2"], "u_off1",
      [["Assigned", A, "Assigned to Ahmed Khan (Roads & Infrastructure)", 1], ["In Progress", "u_off1", "Accepted. Site visit planned.", 2]],
      [["u_off1", "Our team inspected the spot. Patching material is ordered and work will start this week.", 3], ["u_cit1", "Thank you! Please put a warning sign until then, bikes are falling into it at night.", 3], ["u_off1", "Warning cones have been placed on both sides.", 4]],
      "A deep pothole about one metre wide has formed in the left lane. It fills with rain water so drivers cannot see it. Two motorcyclists have already fallen here."),
    seedReport(2, "Overflowing garbage container at Raja Bazaar", "Sanitation & Garbage", "Rawalpindi", "Raja Bazaar, behind the fruit market", "garbage-dumpster-raja-bazaar", "u_cit1", 2,
      ["u_cit3"], "", [], [],
      "The municipal garbage container has not been emptied for a week. Waste is spilling onto the road and the smell is very bad for shopkeepers."),
    seedReport(3, "Cracked road surface on Saddar main road", "Roads & Potholes", "Rawalpindi", "Bank Road, Saddar", "cracked-road-saddar", "u_cit1", 20,
      ["u_cit2"], "u_off1",
      [["Assigned", A, "Assigned to Ahmed Khan (Roads & Infrastructure)", 1], ["In Progress", "u_off1", "Accepted. Resurfacing scheduled.", 2], ["Resolved", "u_off1", "Road section resurfaced and lane markings repainted.", 8]],
      [["u_off1", "Resurfacing of the damaged 50 m section is complete.", 8], ["u_cit1", "Looks great now, thank you for the quick work.", 9]],
      "Long cracks along the middle of the road are getting wider every week and breaking into small holes.", "after-road-resurfaced"),
    seedReport(4, "Tangled electric wires on pole in Satellite Town", "Electricity", "Rawalpindi", "Satellite Town, Block D, Street 7", "tangled-wires-satellite-town", "u_cit3", 4,
      ["u_cit1"], "", [], [],
      "Many loose wires are hanging from this pole, some are very low. Sparks were seen during the last rain. Children pass here on the way to school."),
    seedReport(5, "Broken footpath tiles near Liaquat Bagh", "Roads & Potholes", "Rawalpindi", "Liaquat Bagh, Murree Road side", "broken-footpath-liaquat-bagh", "u_cit5", 1,
      [], "u_off1", [["Assigned", A, "Assigned to Ahmed Khan (Roads & Infrastructure)", 0.5]], [],
      "The footpath tiles are broken and uneven for about 30 metres. Elderly people are tripping and have to walk on the road."),

    // ---------------- Islamabad ----------------
    seedReport(6, "Water pipeline leaking on main road in G-9 Markaz", "Water Supply", "Islamabad", "G-9 Markaz, near Karachi Company", "pipe-leak-g9", "u_cit3", 1,
      ["u_cit1"], "u_off2", [["Assigned", A, "Assigned to Sara Malik (Water & Sanitation)", 0.4]], [],
      "Clean water is gushing out of a broken pipe joint onto the road day and night. A lot of water is being wasted and the road is getting damaged."),
    seedReport(7, "Storm drain blocked with leaves in F-7", "Drainage", "Islamabad", "F-7/2, Street 18", "clogged-drain-f7", "u_cit3", 6,
      ["u_cit5"], "u_off2",
      [["Assigned", A, "Assigned to Sara Malik (Water & Sanitation)", 1], ["In Progress", "u_off2", "Accepted. Cleaning team informed.", 2]],
      [["u_off2", "The sanitation team will clear this drain tomorrow morning.", 3]],
      "The storm drain is fully blocked with leaves and mud. After every rain the water stands on the road for hours."),
    seedReport(8, "Street light broken on 7th Avenue", "Street Lights", "Islamabad", "7th Avenue, near F-6 turn", "broken-street-light-7th-avenue", "u_cit3", 12,
      [], "",
      [["Rejected", A, "This light is on a private housing society road. Please contact the society maintenance office.", 2]], [],
      "The street light cover is broken and the light has not worked for two weeks. The road is completely dark at night."),
    seedReport(9, "Garbage sacks dumped behind Sitara Market", "Sanitation & Garbage", "Islamabad", "G-7 Markaz, Sitara Market back lane", "garbage-sitara-market", "u_cit3", 16,
      ["u_cit1", "u_cit4"], "u_off2",
      [["Assigned", A, "Assigned to Sara Malik (Water & Sanitation)", 1], ["In Progress", "u_off2", "Accepted.", 1.5], ["Resolved", "u_off2", "Lane cleared and shopkeepers warned about dumping.", 4]],
      [["u_off2", "All sacks have been lifted. A daily pickup has been added for this lane.", 4]],
      "Shopkeepers are dumping sacks of waste in the back lane. It is blocking the way and attracting stray dogs.", "after-street-cleaned"),

    // ---------------- Lahore ----------------
    seedReport(10, "Huge garbage heap on Ferozepur Road service lane", "Sanitation & Garbage", "Lahore", "Ferozepur Road, near Kalma Chowk", "garbage-heap-ferozepur-road", "u_cit2", 5,
      ["u_cit4", "u_cit5", "u_cit1", "u_cit3"], "u_off3",
      [["Assigned", A, "Assigned to Bilal Hussain (Water & Sanitation)", 1], ["In Progress", "u_off3", "Accepted. Loader requested.", 2]],
      [["u_off3", "A loader and two trucks are booked for Saturday to lift this heap.", 2.5]],
      "A big heap of mixed waste has piled up on the service lane. Cars have to go around it and it is spreading to the main road."),
    seedReport(11, "Sewer water flooding the street in Model Town", "Drainage", "Lahore", "Model Town, Block C", "flooded-street-model-town", "u_cit2", 1,
      ["u_cit4"], "u_off3", [["Assigned", A, "Assigned to Bilal Hussain (Water & Sanitation)", 0.3]], [],
      "The sewer line is choked and dirty water has flooded the whole street. Cars are getting stuck and the water is entering houses."),
    seedReport(12, "Leaking water main in Gulberg", "Water Supply", "Lahore", "Gulberg III, Main Boulevard", "water-leak-gulberg", "u_cit2", 18,
      ["u_cit5"], "u_off3",
      [["Assigned", A, "Assigned to Bilal Hussain (Water & Sanitation)", 1], ["In Progress", "u_off3", "Accepted.", 2], ["Resolved", "u_off3", "Pipe joint replaced and tested.", 5]],
      [["u_off3", "The damaged joint is replaced. Water pressure is normal again.", 5]],
      "Water is leaking from the pipe outlet near the footpath and the area is always wet and slippery."),
    seedReport(13, "Loose wires hanging from pole in Anarkali", "Electricity", "Lahore", "Anarkali Bazaar, near Neela Gumbad", "loose-wires-anarkali", "u_cit2", 3,
      ["u_cit3"], "", [], [],
      "A bundle of loose wires is hanging very low over the bazaar. It is dangerous for people carrying goods on their heads."),

    // ---------------- Karachi ----------------
    seedReport(14, "Street light not working in Clifton Block 5", "Street Lights", "Karachi", "Clifton Block 5, near the park", "street-light-clifton", "u_cit4", 7,
      ["u_cit2"], "u_off4",
      [["Assigned", A, "Assigned to Usman Ali (Electricity & Lighting)", 1], ["In Progress", "u_off4", "Accepted. Replacement bulb ordered.", 2]],
      [["u_off4", "The lamp unit is faulty. A new LED unit will be fitted.", 3]],
      "The street light pole near the park has been off for many nights. Families avoid the park after sunset."),
    seedReport(15, "Messy wire bundle on pole in Saddar", "Electricity", "Karachi", "Saddar, Zaibunnisa Street", "wire-bundle-saddar-karachi", "u_cit4", 25,
      ["u_cit2", "u_cit3"], "u_off4",
      [["Assigned", A, "Assigned to Usman Ali (Electricity & Lighting)", 1], ["In Progress", "u_off4", "Accepted.", 2], ["Resolved", "u_off4", "Dead cables removed and live lines tied up safely.", 6]],
      [["u_off4", "The unused cables are removed and the pole is safe now.", 6]],
      "Dozens of old cables are coiled around the pole. Some have fallen and are touching the shop shades."),
    seedReport(16, "Rainwater not draining near Shahrah-e-Faisal", "Drainage", "Karachi", "Shahrah-e-Faisal, near Nursery", "blocked-drain-shahrah-e-faisal", "u_cit4", 3,
      ["u_cit5"], "", [], [],
      "The road drain grating is blocked and rainwater stands on the road for days, causing traffic jams."),
    seedReport(17, "Garbage dumped on empty plot in Gulshan-e-Iqbal", "Sanitation & Garbage", "Karachi", "Gulshan-e-Iqbal, Block 13-D", "garbage-plot-gulshan", "u_cit4", 2,
      [], "", [], [],
      "People are dumping household waste on the empty plot. It is being burned in the evening and the smoke is entering homes."),

    // ---------------- Peshawar ----------------
    seedReport(18, "Broken road surface after rains on GT Road", "Roads & Potholes", "Peshawar", "GT Road, near Firdous Cinema", "damaged-road-gt-road", "u_cit5", 8,
      ["u_cit1", "u_cit2"], "u_off5",
      [["Assigned", A, "Assigned to Hina Shah (Roads & Infrastructure)", 1], ["In Progress", "u_off5", "Accepted. Survey done.", 3]],
      [["u_off5", "Survey complete. Patch work will be done section by section to keep traffic moving.", 3]],
      "After the rains the road surface has broken into cracks and small holes over a long stretch."),
    seedReport(19, "Water pipe burst in Hayatabad Phase 3", "Water Supply", "Peshawar", "Hayatabad Phase 3, Sector K-1", "pipe-burst-hayatabad", "u_cit5", 1,
      [], "", [], [],
      "The main water pipe has burst and water is flowing out continuously. Houses in the street have low water pressure."),
    seedReport(20, "Drain outlet overflowing in University Town", "Drainage", "Peshawar", "University Town, Rahat Abad", "drain-overflow-university-town", "u_cit5", 10,
      [], "",
      [["Rejected", A, "Already reported and being handled under CL-1018 work order.", 1]], [],
      "The drain outlet near the field is overflowing and the water is spreading into the street."),
    seedReport(21, "Signal lights broken at Khyber Road", "Street Lights", "Peshawar", "Khyber Road, near Governor House", "broken-signal-khyber-road", "u_cit5", 4,
      ["u_cit3"], "", [], [],
      "The signal light covers are broken and the lights are not working. Traffic is confused at this crossing."),

    // ---------------- More demo reports (every city, every status) ----------------
    seedReport(22, "Water-filled pothole near Commercial Market", "Roads & Potholes", "Rawalpindi", "Satellite Town, Commercial Market road", "pothole-water-commercial-market", "u_cit6", 3,
      ["u_cit1", "u_cit3"], "u_off16",
      [["Assigned", A, "Assigned to Tariq Mahmood (Roads & Infrastructure)", 0.5], ["In Progress", "u_off16", "Accepted - work started", 1]],
      [["u_off16", "The pothole will be drained and filled with premix tomorrow morning.", 1.5]],
      "Rain water stays in this pothole for days. Cars splash pedestrians and nobody can see how deep it is."),
    seedReport(23, "Road flooded after rain on Saddar Road", "Drainage", "Rawalpindi", "Saddar Road, near Kashmir Road crossing", "flooded-road-saddar-rawalpindi", "u_cit1", 2,
      ["u_cit6", "u_cit5", "u_cit2"], "u_off6", [["Assigned", A, "Assigned to Kamran Javed (Water & Sanitation)", 0.5]], [],
      "Every time it rains the road floods knee-deep because the side drains are choked. Motorbikes are breaking down in the water."),
    seedReport(24, "Overloaded electricity pole in G-11 Markaz", "Electricity", "Islamabad", "G-11 Markaz, near the bank", "overloaded-pole-g11", "u_cit7", 5,
      ["u_cit3"], "u_off9",
      [["Assigned", A, "Assigned to Rabia Tariq (Electricity & Lighting)", 1], ["In Progress", "u_off9", "Accepted - work started", 2]],
      [["u_off9", "Illegal connections have been identified. Our line staff will remove them on Thursday.", 3]],
      "Too many cables and illegal connections on one pole. It sparks at night and the transformer trips often."),
    seedReport(25, "Traffic cone left over open road cut in Blue Area", "Roads & Potholes", "Islamabad", "Blue Area, Jinnah Avenue service road", "road-hazard-blue-area", "u_cit7", 1,
      [], "", [], [],
      "A road cut was left open after cable laying. Only one traffic cone is marking it and cars hit it at night."),
    seedReport(26, "Exposed wiring at Faizabad bus stop", "Electricity", "Islamabad", "Faizabad interchange bus stop", "exposed-wiring-bus-stop", "u_cit3", 11,
      ["u_cit7", "u_cit1"], "u_off9",
      [["Assigned", A, "Assigned to Rabia Tariq (Electricity & Lighting)", 1], ["In Progress", "u_off9", "Accepted - work started", 1.5], ["Resolved", "u_off9", "Socket box replaced and wiring covered.", 4]],
      [["u_off9", "The damaged socket box is replaced and the wires are now inside a sealed cover.", 4]],
      "The socket box at the bus stop is broken and live wires are hanging out where people wait."),
    seedReport(27, "Broken manhole cover in Johar Town", "Roads & Potholes", "Lahore", "Johar Town, Block G-1, main road", "damaged-manhole-johar-town", "u_cit2", 2,
      ["u_cit6"], "u_off10", [["Assigned", A, "Assigned to Asad Mehmood (Roads & Infrastructure)", 0.6]], [],
      "The manhole cover is cracked and sinking. One wheel of a rickshaw already got stuck in it."),
    seedReport(28, "Leaking valve wasting water in Ichhra", "Water Supply", "Lahore", "Ichhra, Ferozepur Road side street", "leaking-valve-ichhra", "u_cit2", 6,
      [], "u_off18",
      [["Assigned", A, "Assigned to Hassan Raza (Water & Sanitation)", 1], ["In Progress", "u_off18", "Accepted - work started", 2]],
      [["u_off18", "A new valve is ordered. Water will be shut for one hour during the change.", 3]],
      "The main valve drips day and night and the street stays wet. Water pressure in our houses is low."),
    seedReport(29, "Garbage bags piled on Liberty Market footpath", "Sanitation & Garbage", "Lahore", "Liberty Market, Gulberg III", "garbage-bags-liberty", "u_cit2", 14,
      ["u_cit4", "u_cit6"], "u_off3",
      [["Assigned", A, "Assigned to Bilal Hussain (Water & Sanitation)", 1], ["In Progress", "u_off3", "Accepted - work started", 1.5], ["Resolved", "u_off3", "Bags lifted and evening pickup added for the market.", 3]],
      [["u_off3", "All bags are lifted. Shops will now get a second pickup after 9 pm.", 3]],
      "Shops leave dozens of garbage bags on the footpath every night. Shoppers have to walk on the road.", "after-street-cleaned"),
    seedReport(30, "Street flooded in Gulshan-e-Iqbal Block 7", "Drainage", "Karachi", "Gulshan-e-Iqbal, Block 7, near the masjid", "flooded-street-gulshan", "u_cit8", 2,
      ["u_cit4"], "u_off13", [["Assigned", A, "Assigned to Mehwish Baig (Water & Sanitation)", 0.5]], [],
      "Rainwater has been standing in the whole street for two days. People are walking through dirty water to reach the mosque."),
    seedReport(31, "Sewage foam overflowing in Korangi", "Sanitation & Garbage", "Karachi", "Korangi Industrial Area, Sector 15", "sewage-foam-korangi", "u_cit8", 4,
      ["u_cit4", "u_cit7"], "u_off19",
      [["Assigned", A, "Assigned to Kashif Ansari (Water & Sanitation)", 1], ["In Progress", "u_off19", "Accepted - work started", 2]],
      [["u_off19", "Suction machine is on site. The choked line will be cleared today.", 2.5]],
      "Dirty foamy water is overflowing from the sewer line onto the road. The smell is unbearable."),
    seedReport(32, "Blocked drain grate in DHA Phase 6", "Drainage", "Karachi", "DHA Phase 6, Khayaban-e-Ittehad", "blocked-grate-dha", "u_cit4", 9,
      ["u_cit8"], "u_off13",
      [["Assigned", A, "Assigned to Mehwish Baig (Water & Sanitation)", 1], ["In Progress", "u_off13", "Accepted - work started", 2], ["Resolved", "u_off13", "Grate cleaned and silt removed from the drain.", 4]],
      [["u_off13", "Drain cleaned. Please report again if water stands after the next rain.", 4]],
      "The road drain grate is full of mud so water cannot go down."),
    seedReport(33, "Illegal dumping site on Ring Road", "Sanitation & Garbage", "Peshawar", "Ring Road, near Hayatabad toll plaza", "dumping-site-ring-road", "u_cit5", 6,
      ["u_cit3", "u_cit1"], "u_off14",
      [["Assigned", A, "Assigned to Junaid Khattak (Water & Sanitation)", 1], ["In Progress", "u_off14", "Accepted - work started", 2]],
      [["u_off14", "Loaders have started lifting the waste. Signboards will be put up to stop dumping.", 3]],
      "An empty plot on Ring Road has become a dumping site. Trucks unload waste here at night."),
    seedReport(34, "Trash piled in Kissa Khwani alley", "Sanitation & Garbage", "Peshawar", "Kissa Khwani Bazaar, side alley", "trash-alley-kissa-khwani", "u_cit5", 2,
      ["u_cit3"], "", [], [],
      "The narrow alley behind the shops is full of trash. Shopkeepers cannot open their back doors.")
  ];

  // A short demo conversation between admin and officer1.
  const messages = [
    { id: "m_seed_1", officerId: "u_off1", from: "u_admin", fromName: "City Admin", fromRole: "admin", text: "Ahmed, please give priority to the Murree Road pothole. Many citizens are supporting it.", createdAt: daysAgo(6), read: true },
    { id: "m_seed_2", officerId: "u_off1", from: "u_off1", fromName: "Ahmed Khan", fromRole: "officer", text: "Noted. Warning cones are placed and patch work starts this week.", createdAt: daysAgo(5), read: true },
    { id: "m_seed_3", officerId: "u_off2", from: "u_off2", fromName: "Sara Malik", fromRole: "officer", text: "We need one more cleaning crew for the F-7 drains during the rain season.", createdAt: daysAgo(1), read: false },
    { id: "m_seed_4", officerId: "u_off6", from: "u_admin", fromName: "City Admin", fromRole: "admin", text: "Kamran, the Saddar Road flooding has many supporters. Please accept it today.", createdAt: daysAgo(1, 4), read: false },
    { id: "m_seed_5", officerId: "u_off9", from: "u_off9", fromName: "Rabia Tariq", fromRole: "officer", text: "G-11 pole: we need police support to remove the illegal connections.", createdAt: daysAgo(2), read: true },
    { id: "m_seed_6", officerId: "u_off9", from: "u_admin", fromName: "City Admin", fromRole: "admin", text: "Done. Police will join your team on Thursday morning.", createdAt: daysAgo(1, 20), read: true },
    { id: "m_seed_7", officerId: "u_off13", from: "u_off13", fromName: "Mehwish Baig", fromRole: "officer", text: "Gulshan Block 7 needs a dewatering pump. Can you approve one?", createdAt: daysAgo(0, 6), read: false }
  ];

  saveUsers(users);
  saveCities(cities);
  saveCategories(categories);
  saveReports(reports.sort(newestFirst));
  saveMessages(messages);
  saveNotifications([]);
  localStorage.setItem(KEYS.counter, String(1000 + reports.length));
  localStorage.setItem(KEYS.seeded, SEED_VERSION);
}

// Seed on the very first visit (or when SEED_VERSION changes).
function ensureSeeded() {
  // Clean up data saved by the old project name (CityFix), if any.
  Object.keys(localStorage).forEach(function (k) { if (k.indexOf("cityfix_") === 0) localStorage.removeItem(k); });
  if (localStorage.getItem(KEYS.seeded) !== SEED_VERSION) seedDatabase();
}

// Wipe everything and load fresh demo data (used by "Reset demo data").
function resetDemoData() {
  Object.keys(KEYS).forEach(function (k) { localStorage.removeItem(KEYS[k]); });
  sessionStorage.clear();
  seedDatabase();
}

ensureSeeded();
