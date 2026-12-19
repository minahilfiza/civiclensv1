/* =====================================================================
   CivicLens - citizen.js
   Citizen portal: Dashboard | Report an Issue | My Reports | Community | Profile
   ===================================================================== */

// Stop here (and leave the page) if this is not a logged-in citizen.
let currentUser = requireRole("citizen");

// Page state.
let pendingImage = null;          // { image, imageHash } of the photo chosen in the form
let myStatusFilter = "";          // My Reports filter
let communityCity = currentUser ? currentUser.city : "";
let portal = null;

/* ---------------------------------------------------------------------
   Helpers
   --------------------------------------------------------------------- */

// Reports created by the logged-in citizen, newest first.
function getMyReports() {
  return getReports().filter(function (r) { return r.reportedBy === currentUser.id; }).sort(newestFirst);
}

// Open a report in the detail modal (citizen view).
function openCitizenReport(reportId) {
  const report = getReportById(reportId);
  if (!report) return;
  const isMine = report.reportedBy === currentUser.id;
  openReportDetail(reportId, {
    viewer: currentUser,
    showCitizen: false,
    allowComment: isMine,                       // the reporter can reply to officer updates
    actionsHTML: function (r) { return supportButtonHTML(r, false); },
    bind: function (r, body, rerender) {
      const btn = body.querySelector("[data-support]");
      if (btn) btn.addEventListener("click", function () { supportReport(r.id); rerender(); });
    },
    onChange: refreshCurrentView
  });
}

// The "Support this issue" button (or a disabled state explaining why not).
function supportButtonHTML(report, small) {
  const size = small ? " btn-sm" : "";
  if (report.reportedBy === currentUser.id) return '<button class="btn btn-ghost' + size + '" disabled>' + icon("user", 16) + "Your report</button>";
  if (report.supporters.indexOf(currentUser.id) !== -1) return '<button class="btn btn-ghost' + size + '" disabled>' + icon("check", 16) + "Supported</button>";
  if (report.status === "Resolved" || report.status === "Rejected") return '<button class="btn btn-ghost' + size + '" disabled>' + report.status + "</button>";
  return '<button class="btn btn-primary' + size + '" data-support="' + escapeHTML(report.id) + '">' + icon("heart", 16) + "Support this issue</button>";
}

// Add the current citizen as a supporter.
function supportReport(reportId) {
  try {
    if (addSupporter(reportId, currentUser)) toast("Thanks! Your support was added.", "success");
    else toast("You have already supported this issue.", "info");
  } catch (err) { toast(err.message, "error"); }
}

// Re-draw whichever page is open (after a change).
function refreshCurrentView() {
  if (!portal) return;
  const name = portal.current();
  if (name !== "report" && name !== "profile") views[name]();
  portal.refreshBadges();
}

/* ---------------------------------------------------------------------
   Dashboard
   --------------------------------------------------------------------- */

// Draw the citizen dashboard: counts + recent reports + active issues in their city.
function renderDashboard() {
  const mine = getMyReports();
  const count = function (statuses) { return mine.filter(function (r) { return statuses.indexOf(r.status) !== -1; }).length; };

  $("welcomeTitle").textContent = "Welcome, " + currentUser.name.split(" ")[0] + "!";
  $("citizenStats").innerHTML =
    statCard("total", "list", mine.length, "Total reports") +
    statCard("pending", "clock", count(["Pending", "Assigned"]), "Pending / assigned") +
    statCard("in-progress", "play", count(["In Progress"]), "In progress") +
    statCard("resolved", "check", count(["Resolved"]), "Resolved");

  $("recentReports").innerHTML = mine.length ? mine.slice(0, 5).map(reportRow).join("") :
    emptyState("No reports yet", "Your reports will appear here after you submit one.");

  const active = getReports().filter(function (r) {
    return r.city === currentUser.city && r.status !== "Resolved" && r.status !== "Rejected";
  }).sort(function (a, b) { return b.supporterCount - a.supporterCount; }).slice(0, 5);
  $("nearbyTitle").textContent = "Most supported in " + currentUser.city;
  $("cityReports").innerHTML = active.length ? active.map(reportRow).join("") : emptyState("No open issues", "Nothing open in " + currentUser.city + " right now.");

  bindOpenButtons($("view-dashboard"), openCitizenReport);
}

// One stat card.
function statCard(kind, iconName, value, label) {
  return '<div class="stat ' + kind + '"><span class="stat-icon">' + icon(iconName, 20) + "</span><div><strong>" + value + "</strong><span>" + label + "</span></div></div>";
}

/* ---------------------------------------------------------------------
   Report an Issue
   --------------------------------------------------------------------- */

// Prepare the report form (dropdowns + defaults). Called each time the page opens.
function renderReportForm() {
  const category = $("rCategory").value;
  fillSelect($("rCategory"), getCategoryNames(), "Choose category", category);
  fillSelect($("rCity"), getCities(), "Choose city", $("rCity").value || currentUser.city);
}

// When a photo is chosen: check it, hash it, compress it and show a preview.
async function handlePhotoChosen() {
  const file = $("rImage").files[0];
  if (!file) return;
  try {
    $("uploadHint").innerHTML = "<strong>Processing photo...</strong>";
    pendingImage = await prepareUploadedImage(file);
    $("previewImg").src = pendingImage.image;
    $("uploadPreview").hidden = false;
    $("uploadHint").hidden = true;
    $("rImage").hidden = true;
  } catch (err) {
    clearPhoto();
    showFormMessage($("reportMsg"), err.message);
  }
}

// Remove the chosen photo from the form.
function clearPhoto() {
  pendingImage = null;
  $("rImage").value = "";
  $("rImage").hidden = false;
  $("uploadPreview").hidden = true;
  $("uploadHint").hidden = false;
  $("uploadHint").innerHTML = icon("camera", 30) + "<strong>Click or drag a photo here</strong><span>JPG, PNG or WEBP, up to 10 MB</span>";
}

// Check the form fields. Returns an error message or "".
function validateReportForm() {
  if ($("rTitle").value.trim().length < 5) return "Please write a title (at least 5 characters).";
  if (!$("rCategory").value) return "Please choose a category.";
  if (!$("rCity").value) return "Please choose a city.";
  if ($("rArea").value.trim().length < 3) return "Please enter the area or address.";
  if ($("rDesc").value.trim().length < 10) return "Please describe the problem (at least 10 characters).";
  if (!pendingImage) return "Please add a photo of the issue.";
  return "";
}

// Submit the report (or add support when it is a duplicate).
function handleReportSubmit(event) {
  event.preventDefault();
  const msg = $("reportMsg");
  const problem = validateReportForm();
  if (problem) { showFormMessage(msg, problem); msg.scrollIntoView({ behavior: "smooth", block: "center" }); return; }

  let result;
  try {
    result = submitReport({
      title: $("rTitle").value, category: $("rCategory").value, city: $("rCity").value,
      area: $("rArea").value, description: $("rDesc").value,
      image: pendingImage.image, imageHash: pendingImage.imageHash
    }, currentUser);
  } catch (err) {
    showFormMessage(msg, err.message);
    return;
  }

  if (result.type === "created") {
    showFormMessage(msg, "Report " + result.report.id + " submitted! You can track it in My Reports.", "success");
    toast("Report submitted successfully.", "success");
    resetReportForm();
  } else if (result.type === "supported") {
    showFormMessage(msg, "This issue was already reported. Your report has been added as support.", "info");
    toast("Added as support to " + result.report.id + ".", "success");
    resetReportForm();
  } else {
    showFormMessage(msg, "You have already reported or supported this issue (" + result.report.id + ").", "info");
  }
  msg.scrollIntoView({ behavior: "smooth", block: "center" });
  portal.refreshBadges();
}

// Clear the form after a successful submit (keeps the message visible).
function resetReportForm() {
  $("rTitle").value = "";
  $("rArea").value = "";
  $("rDesc").value = "";
  $("rCategory").value = "";
  $("descCount").textContent = "0";
  clearPhoto();
}

/* ---------------------------------------------------------------------
   My Reports
   --------------------------------------------------------------------- */

// Draw "My Reports": every report with status, timeline and the latest officer reply.
function renderMyReports() {
  // Remember which reports have unread updates, then mark them as seen.
  const unreadIds = {};
  getUserNotifications(currentUser.id).forEach(function (n) { if (!n.read && n.reportId) unreadIds[n.reportId] = true; });
  markNotificationsRead(currentUser.id);

  const list = getMyReports().filter(function (r) { return !myStatusFilter || r.status === myStatusFilter; });
  if (!list.length) {
    $("myReportsList").innerHTML = '<div class="card">' + emptyState(myStatusFilter ? "No " + myStatusFilter.toLowerCase() + " reports" : "You have not reported anything yet",
      myStatusFilter ? "Choose \"All\" to see every report." : "Use \"Report an Issue\" to send your first report.") + "</div>";
    return;
  }

  $("myReportsList").innerHTML = list.map(function (r) {
    const officer = r.assignedOfficer ? getUserById(r.assignedOfficer) : null;
    const reply = r.comments.filter(function (c) { return c.role !== "citizen"; }).slice(-1)[0];
    const lastStep = r.history[r.history.length - 1];
    // Show whichever is newer: the last officer/admin comment or the last status change.
    const replyIsNewer = reply && new Date(reply.createdAt) >= new Date(lastStep.at);
    const update = replyIsNewer ? "<strong>Latest reply · " + escapeHTML(reply.name) + " (" + reply.role + ") · " + timeAgo(reply.createdAt) + "</strong>" + escapeHTML(reply.text)
      : "<strong>Latest update · " + timeAgo(lastStep.at) + "</strong>" + escapeHTML(lastStep.note || lastStep.status);
    return '<article class="my-report">' +
      '<img src="' + escapeHTML(r.image) + '" alt="Photo: ' + escapeHTML(r.title) + '" loading="lazy">' +
      '<div class="my-report-body">' +
      '<div class="my-report-top"><div><h3>' + escapeHTML(r.title) + "</h3>" +
      '<p class="muted small">' + escapeHTML(r.id + " · " + r.category + " · " + r.area + ", " + r.city) + " · " + formatDate(r.createdAt) + "</p></div>" +
      '<div class="detail-head" style="margin:0">' + (unreadIds[r.id] ? '<span class="chip chip-support">New update</span>' : "") + statusBadge(r.status) + "</div></div>" +
      (r.status === "Rejected" ? statusStepper(r) : statusStepper(r).replace('class="stepper"', 'class="stepper compact"')) +
      '<div class="latest-update">' + update + "</div>" +
      '<div class="report-card-foot">' + supportersChip(r) +
      '<span class="muted small">' + (officer ? "Officer: " + escapeHTML(officer.name) : "Waiting for an officer") + " · " + r.comments.length + " comments</span>" +
      '<button class="btn btn-dark btn-sm" data-open="' + escapeHTML(r.id) + '">' + icon("chat", 16) + "Timeline &amp; reply</button></div>" +
      "</div></article>";
  }).join("");
  bindOpenButtons($("myReportsList"), openCitizenReport);
}

/* ---------------------------------------------------------------------
   Community
   --------------------------------------------------------------------- */

// Draw the Community page: only the selected city's issues, with filters.
function renderCommunity() {
  if (getCities().indexOf(communityCity) === -1) communityCity = getCities()[0] || "";   // city was removed by the admin
  fillSelect($("communityCity"), getCities(), "", communityCity);
  if (!$("communityCategory").options.length) {
    fillSelect($("communityCategory"), getCategoryNames(), "All categories");
    fillSelect($("communityStatus"), STATUSES, "All statuses");
  }

  const cityReports = getReports().filter(function (r) { return r.city === communityCity; });
  const open = cityReports.filter(function (r) { return r.status !== "Resolved" && r.status !== "Rejected"; }).length;
  const resolved = cityReports.filter(function (r) { return r.status === "Resolved"; }).length;
  $("citySummary").innerHTML = "<span><strong>" + cityReports.length + "</strong>issues</span><span><strong>" + open + "</strong>open</span><span><strong>" + resolved + "</strong>resolved</span>";

  const search = $("communitySearch").value.trim().toLowerCase();
  const category = $("communityCategory").value;
  const status = $("communityStatus").value;
  let list = cityReports.filter(function (r) {
    return (!category || r.category === category) && (!status || r.status === status) &&
      (!search || (r.title + " " + r.area).toLowerCase().indexOf(search) !== -1);
  });
  list.sort($("communitySort").value === "support" ? function (a, b) { return b.supporterCount - a.supporterCount; } : newestFirst);

  $("communityCount").textContent = "Showing " + list.length + " of " + cityReports.length + " issues in " + communityCity;
  $("communityGrid").innerHTML = list.length ? list.map(function (r) {
    return reportCard(r, { footer: supportButtonHTML(r, true) });
  }).join("") : '<div class="card" style="grid-column:1/-1">' + emptyState("No issues found", "Try another city or clear the filters.") + "</div>";

  bindOpenButtons($("communityGrid"), openCitizenReport);
  $("communityGrid").querySelectorAll("[data-support]").forEach(function (btn) {
    btn.addEventListener("click", function () { supportReport(btn.getAttribute("data-support")); renderCommunity(); });
  });
}

/* ---------------------------------------------------------------------
   Profile
   --------------------------------------------------------------------- */

// Fill the profile form with the saved values.
function renderProfile() {
  currentUser = getUserById(currentUser.id);
  $("pUser").value = currentUser.username;
  $("pName").value = currentUser.name;
  $("pPhone").value = currentUser.phone || "";
  $("pEmail").value = currentUser.email || "";
  fillSelect($("pCity"), getCities(), "", currentUser.city);
  $("profileJoined").textContent = "Member since " + formatDate(currentUser.joinedAt);
  showFormMessage($("profileMsg"), "");
  showFormMessage($("passwordMsg"), "");
}

// Save name, phone, city and email.
function handleProfileSave(event) {
  event.preventDefault();
  const msg = $("profileMsg");
  const name = $("pName").value.trim();
  const phone = $("pPhone").value.trim();
  const email = $("pEmail").value.trim();
  if (name.length < 3) return showFormMessage(msg, "Please enter your full name.");
  if (!/^[0-9+\-\s]{10,15}$/.test(phone)) return showFormMessage(msg, "Please enter a valid phone number, e.g. 0300-1234567.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showFormMessage(msg, "Please enter a valid email or leave it empty.");
  currentUser = updateUser(currentUser.id, { name: name, phone: phone, email: email, city: $("pCity").value });
  fillUserLabels(currentUser);
  communityCity = currentUser.city;
  showFormMessage(msg, "Your profile has been saved.", "success");
}

// Change password after checking the current one.
function handlePasswordChange(event) {
  event.preventDefault();
  const msg = $("passwordMsg");
  const user = getUserById(currentUser.id);
  if ($("pwOld").value !== user.password) return showFormMessage(msg, "Your current password is not correct.");
  const problem = checkPasswordStrength($("pwNew").value);
  if (problem) return showFormMessage(msg, problem);
  if ($("pwNew").value !== $("pwNew2").value) return showFormMessage(msg, "The new passwords do not match.");
  updateUser(user.id, { password: $("pwNew").value });
  event.target.reset();
  showFormMessage(msg, "Password updated.", "success");
}

/* ---------------------------------------------------------------------
   Start the portal
   --------------------------------------------------------------------- */

// The pages of this portal and the function that draws each one.
const views = {
  "dashboard": renderDashboard,
  "report": renderReportForm,
  "my-reports": renderMyReports,
  "community": renderCommunity,
  "profile": renderProfile
};

// Connect all buttons and inputs that only need to be set up once.
function bindCitizenEvents() {
  $("reportForm").addEventListener("submit", handleReportSubmit);
  $("reportForm").addEventListener("reset", function () { setTimeout(function () { clearPhoto(); $("descCount").textContent = "0"; showFormMessage($("reportMsg"), ""); fillSelect($("rCity"), getCities(), "Choose city", currentUser.city); }, 0); });
  $("rImage").addEventListener("change", handlePhotoChosen);
  $("removePhoto").addEventListener("click", clearPhoto);
  $("rDesc").addEventListener("input", function () { $("descCount").textContent = $("rDesc").value.length; });
  ["dragenter", "dragover"].forEach(function (t) { $("uploadBox").addEventListener(t, function () { $("uploadBox").classList.add("drag"); }); });
  ["dragleave", "drop"].forEach(function (t) { $("uploadBox").addEventListener(t, function () { $("uploadBox").classList.remove("drag"); }); });

  $("myFilter").querySelectorAll("button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $("myFilter").querySelectorAll("button").forEach(function (b) { b.classList.toggle("active", b === btn); });
      myStatusFilter = btn.getAttribute("data-status");
      renderMyReports();
    });
  });

  $("communityCity").addEventListener("change", function () { communityCity = $("communityCity").value; renderCommunity(); });
  ["communityCategory", "communityStatus", "communitySort"].forEach(function (id) { $(id).addEventListener("change", renderCommunity); });
  $("communitySearch").addEventListener("input", renderCommunity);

  $("profileForm").addEventListener("submit", handleProfileSave);
  $("passwordForm").addEventListener("submit", handlePasswordChange);
}

if (currentUser) {
  bindCitizenEvents();
  portal = setupPortal({
    user: currentUser,
    views: views,
    defaultView: "dashboard",
    badges: function () {
      return { "my-reports": getUserNotifications(currentUser.id).filter(function (n) { return !n.read; }).length };
    },
    onNotification: function (n) {
      if (n.reportId && getReportById(n.reportId)) openCitizenReport(n.reportId);
      else portal.show("my-reports");
    }
  });
}
