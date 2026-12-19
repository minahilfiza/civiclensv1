/* =====================================================================
   CivicLens - admin.js
   Admin portal: Dashboard | All Reports | Users | Officers |
                 Categories & Cities | Messages | Reports Export
   ===================================================================== */

// Stop here (and leave the page) if this is not a logged-in admin.
const currentUser = requireRole("admin");

let portal = null;
let activeThread = "";            // officer id of the open message thread

/* ---------------------------------------------------------------------
   Shared helpers
   --------------------------------------------------------------------- */

// One stat card.
function statCard(kind, iconName, value, label) {
  return '<div class="stat ' + kind + '"><span class="stat-icon">' + icon(iconName, 20) + "</span><div><strong>" + value + "</strong><span>" + label + "</span></div></div>";
}

// Count reports by a field, e.g. countBy(reports, "city", cityList).
function countBy(reports, field, names) {
  return names.map(function (name) {
    return { label: name, value: reports.filter(function (r) { return r[field] === name; }).length };
  }).sort(function (a, b) { return b.value - a.value; });
}

// Re-draw the page that is open right now (after any change).
function refreshCurrentView() {
  if (!portal) return;
  views[portal.current()]();
  portal.refreshBadges();
}

/* ---------------------------------------------------------------------
   Dashboard
   --------------------------------------------------------------------- */

// Draw summary cards, the two bar charts, pending list and recent activity.
function renderDashboard() {
  const reports = getReports();
  const count = function (s) { return reports.filter(function (r) { return r.status === s; }).length; };

  $("adminStats").innerHTML =
    statCard("total", "list", reports.length, "Total reports") +
    statCard("pending", "clock", count("Pending"), "Pending") +
    statCard("assigned", "badge", count("Assigned"), "Assigned") +
    statCard("in-progress", "play", count("In Progress"), "In progress") +
    statCard("resolved", "check", count("Resolved"), "Resolved") +
    statCard("rejected", "x", count("Rejected"), "Rejected");

  barChart($("chartCity"), countBy(reports, "city", getCities()));
  barChart($("chartCategory"), countBy(reports, "category", getCategoryNames()));

  const pending = reports.filter(function (r) { return r.status === "Pending"; }).sort(newestFirst);
  $("pendingList").innerHTML = pending.length ? pending.slice(0, 6).map(reportRow).join("") : emptyState("All caught up", "Every report has been assigned.");
  bindOpenButtons($("pendingList"), openAdminReport);

  // Latest history entries from every report.
  const activity = [];
  reports.forEach(function (r) { r.history.forEach(function (h) { activity.push({ report: r, entry: h }); }); });
  activity.sort(function (a, b) { return new Date(b.entry.at) - new Date(a.entry.at); });
  $("activityList").innerHTML = activity.slice(0, 8).map(function (a) {
    return '<li class="tl-' + statusSlug(a.entry.status) + '"><span class="tl-dot"></span><div><strong>' + escapeHTML(a.report.id) + "</strong> " +
      escapeHTML(a.entry.status) + (a.entry.note ? " &mdash; " + escapeHTML(a.entry.note) : "") +
      '<div class="muted small">' + escapeHTML(a.entry.byName) + " · " + timeAgo(a.entry.at) + "</div></div></li>";
  }).join("");
}

/* ---------------------------------------------------------------------
   All Reports
   --------------------------------------------------------------------- */

// Fill the filter dropdowns (keeps what was already selected).
function fillReportFilters() {
  fillSelect($("fCity"), getCities(), "All cities", $("fCity").value);
  fillSelect($("fCategory"), getCategoryNames(), "All categories", $("fCategory").value);
  fillSelect($("fStatus"), STATUSES, "All statuses", $("fStatus").value);
  const officers = getUsersByRole("officer").map(function (o) { return { value: o.id, label: o.name + " (" + o.city + ")" }; });
  fillSelect($("fOfficer"), [{ value: "none", label: "Not assigned" }].concat(officers), "All officers", $("fOfficer").value);
}

// Reports that match the current filters.
function getFilteredReports() {
  const search = $("fSearch").value.trim().toLowerCase();
  const city = $("fCity").value, category = $("fCategory").value, status = $("fStatus").value, officer = $("fOfficer").value;
  return getReports().filter(function (r) {
    if (city && r.city !== city) return false;
    if (category && r.category !== category) return false;
    if (status && r.status !== status) return false;
    if (officer === "none" && r.assignedOfficer) return false;
    if (officer && officer !== "none" && r.assignedOfficer !== officer) return false;
    if (search) {
      const text = (r.id + " " + r.title + " " + r.area + " " + userName(r.reportedBy)).toLowerCase();
      if (text.indexOf(search) === -1) return false;
    }
    return true;
  }).sort(newestFirst);
}

// Draw the All Reports table.
function renderReports() {
  fillReportFilters();
  const list = getFilteredReports();
  $("reportsCount").textContent = "Showing " + list.length + " of " + getReports().length + " reports";
  $("reportsBody").innerHTML = list.length ? list.map(function (r) {
    return "<tr>" +
      '<td><img class="thumb" src="' + escapeHTML(r.image) + '" alt="" loading="lazy"></td>' +
      '<td><span class="cell-title">' + escapeHTML(r.title) + '</span><span class="muted small">' + escapeHTML(r.id) + " · by " + escapeHTML(userName(r.reportedBy)) + "</span></td>" +
      "<td>" + escapeHTML(r.city) + "</td>" +
      "<td>" + escapeHTML(r.category) + "</td>" +
      "<td>" + statusBadge(r.status) + "</td>" +
      '<td class="num">' + (r.supporterCount || 0) + "</td>" +
      "<td>" + (r.assignedOfficer ? escapeHTML(userName(r.assignedOfficer)) : '<span class="muted">-</span>') + "</td>" +
      '<td class="muted small">' + formatDate(r.createdAt) + "</td>" +
      '<td><button class="btn btn-ghost btn-sm" data-open="' + escapeHTML(r.id) + '">View</button></td></tr>';
  }).join("") : '<tr><td colspan="9">' + emptyState("No reports match", "Try clearing some filters.") + "</td></tr>";
  bindOpenButtons($("reportsBody"), openAdminReport);
}

// Open one report with all admin actions.
function openAdminReport(reportId) {
  openReportDetail(reportId, {
    viewer: currentUser,
    showCitizen: true,
    allowComment: true,
    actionsHTML: adminActionsHTML,
    bind: bindAdminActions,
    onChange: refreshCurrentView
  });
}

// The "Manage report" box inside the detail panel.
function adminActionsHTML(report) {
  if (!report) return "";
  const matching = getMatchingOfficers(report);
  const department = departmentForCategory(report.category) || "the right department";
  let html = "<h4>Manage report</h4>";

  // Assign / reassign: every active officer, best matches first.
  const others = getUsersByRole("officer").filter(function (o) { return o.active !== false && matching.indexOf(o) === -1 && !matching.some(function (m) { return m.id === o.id; }); });
  const sameCity = others.filter(function (o) { return o.city === report.city; });
  const otherCity = others.filter(function (o) { return o.city !== report.city; });
  const option = function (o, showWhere) {
    const w = getOfficerWorkload(o.id);
    return '<option value="' + o.id + '"' + (o.id === report.assignedOfficer ? " selected" : "") + ">" + escapeHTML(o.name) +
      (showWhere ? " (" + escapeHTML(o.department + ", " + o.city) + ")" : "") + " · " + (w.assigned + w.inProgress) + " active</option>";
  };
  const group = function (label, list, showWhere) {
    return list.length ? '<optgroup label="' + escapeHTML(label) + '">' + list.map(function (o) { return option(o, showWhere); }).join("") + "</optgroup>" : "";
  };
  if (matching.length + others.length) {
    html += '<p class="muted small" style="margin-bottom:8px">' + (matching.length
      ? matching.length + " officer" + (matching.length === 1 ? "" : "s") + " from " + escapeHTML(department) + " in " + escapeHTML(report.city) + " (best match, listed first)."
      : "No officer from " + escapeHTML(department) + " in " + escapeHTML(report.city) + " yet. You can pick another officer or add one in Officers.") + "</p>" +
      '<div class="action-row"><select id="assignSelect" aria-label="Choose officer">' +
      group("Best match: " + department + ", " + report.city, matching, false) +
      group("Same city, other department", sameCity, true) +
      group("Other cities", otherCity, true) + "</select>" +
      '<button class="btn btn-dark btn-sm" id="assignBtn">' + (report.assignedOfficer ? "Reassign officer" : "Assign officer") + "</button></div>";
  } else {
    html += '<div class="form-msg info">' + icon("alert", 16) + '<span>There are no officers yet. Add one in <a href="#officers">Officers</a>.</span></div>';
  }

  // Change status
  html += '<div class="action-row"><select id="statusSelect" aria-label="New status">' +
    ["Pending", "Assigned", "In Progress", "Resolved"].map(function (s) { return '<option' + (s === report.status ? " selected" : "") + ">" + s + "</option>"; }).join("") +
    '</select><button class="btn btn-ghost btn-sm" id="statusBtn">Update status</button></div>';

  html += '<hr class="action-divider"><div class="action-row">' +
    (report.status !== "Rejected" ? '<button class="btn btn-danger-ghost btn-sm" id="rejectBtn">' + icon("x", 16) + "Reject with reason</button>" : "") +
    '<button class="btn btn-danger-ghost btn-sm" id="deleteBtn">' + icon("trash", 16) + "Delete report</button></div>";
  return html;
}

// Wire up the admin action buttons in the detail panel.
function bindAdminActions(report, body, rerender) {
  const assignBtn = body.querySelector("#assignBtn");
  if (assignBtn) {
    assignBtn.addEventListener("click", function () {
      const officerId = body.querySelector("#assignSelect").value;
      if (officerId === report.assignedOfficer && report.status === "Assigned") { toast("This officer is already assigned.", "info"); return; }
      assignOfficer(report.id, officerId, currentUser);
      toast("Assigned to " + userName(officerId) + ".", "success");
      rerender();
    });
  }

  body.querySelector("#statusBtn").addEventListener("click", function () {
    const status = body.querySelector("#statusSelect").value;
    if (status === report.status) { toast("The report already has this status.", "info"); return; }
    if ((status === "Assigned" || status === "In Progress") && !report.assignedOfficer) {
      toast("Assign an officer first.", "error"); return;
    }
    changeReportStatus(report.id, status, currentUser, "Status changed by admin");
    toast("Status changed to " + status + ".", "success");
    rerender();
  });

  const rejectBtn = body.querySelector("#rejectBtn");
  if (rejectBtn) {
    rejectBtn.addEventListener("click", function () {
      askReason("Reject " + report.id, "Reason for rejecting (the citizen will see this)", "Reject report").then(function (reason) {
        if (reason) { changeReportStatus(report.id, "Rejected", currentUser, reason); toast("Report rejected.", "success"); refreshCurrentView(); }
        openAdminReport(report.id);
      });
    });
  }

  body.querySelector("#deleteBtn").addEventListener("click", function () {
    confirmDialog("Delete " + report.id + "?", "\"" + report.title + "\" and its history, comments and supporters will be removed for everyone. This cannot be undone.", "Delete report", true)
      .then(function (yes) {
        if (!yes) { openAdminReport(report.id); return; }
        deleteReport(report.id);
        toast("Report deleted.", "success");
        refreshCurrentView();
      });
  });
}

/* ---------------------------------------------------------------------
   Users (citizens)
   --------------------------------------------------------------------- */

// Draw the citizens table.
function renderUsers() {
  fillSelect($("uCity"), getCities(), "All cities", $("uCity").value);
  const search = $("uSearch").value.trim().toLowerCase();
  const city = $("uCity").value;
  const reports = getReports();
  const citizens = getUsersByRole("citizen").filter(function (u) {
    return (!city || u.city === city) && (!search || (u.name + " " + u.username + " " + (u.phone || "")).toLowerCase().indexOf(search) !== -1);
  }).sort(function (a, b) { return new Date(b.joinedAt) - new Date(a.joinedAt); });

  $("usersCount").textContent = citizens.length + " citizens";
  $("usersBody").innerHTML = citizens.length ? citizens.map(function (u) {
    const n = reports.filter(function (r) { return r.reportedBy === u.id; }).length;
    const active = u.active !== false;
    return "<tr><td><strong>" + escapeHTML(u.name) + '</strong><br><span class="muted small">@' + escapeHTML(u.username) + (u.email ? " · " + escapeHTML(u.email) : "") + "</span></td>" +
      "<td>" + escapeHTML(u.city) + "</td><td>" + escapeHTML(u.phone || "-") + '</td><td class="num">' + n + "</td>" +
      '<td class="muted small">' + formatDate(u.joinedAt) + "</td>" +
      '<td><span class="badge badge-' + (active ? "active" : "inactive") + '"><span class="badge-dot"></span>' + (active ? "Active" : "Inactive") + "</span></td>" +
      '<td><div class="row-actions"><button class="btn btn-ghost btn-sm" data-user-reports="' + u.id + '">Reports</button>' +
      '<button class="btn btn-sm ' + (active ? "btn-danger-ghost" : "btn-success") + '" data-toggle-user="' + u.id + '">' + (active ? "Deactivate" : "Activate") + "</button></div></td></tr>";
  }).join("") : '<tr><td colspan="7">' + emptyState("No citizens found") + "</td></tr>";

  $("usersBody").querySelectorAll("[data-user-reports]").forEach(function (b) {
    b.addEventListener("click", function () { showUserReports(b.getAttribute("data-user-reports")); });
  });
  $("usersBody").querySelectorAll("[data-toggle-user]").forEach(function (b) {
    b.addEventListener("click", function () { toggleUserActive(b.getAttribute("data-toggle-user")); });
  });
}

// Show one citizen's reports in a modal.
function showUserReports(userId) {
  const user = getUserById(userId);
  const list = getReports().filter(function (r) { return r.reportedBy === userId; }).sort(newestFirst);
  const supported = getReports().filter(function (r) { return r.supporters.indexOf(userId) !== -1; }).length;
  const body = openModal(user.name + "'s reports",
    '<p class="muted small" style="margin-bottom:12px">' + escapeHTML(user.city) + " · " + escapeHTML(user.phone || "") + " · supports " + supported + " other issues</p>" +
    (list.length ? '<div class="report-list">' + list.map(reportRow).join("") + "</div>" : emptyState("No reports yet")));
  bindOpenButtons(body, openAdminReport);
}

// Activate or deactivate a citizen account.
function toggleUserActive(userId) {
  const user = getUserById(userId);
  const deactivate = user.active !== false;
  const go = function () {
    updateUser(userId, { active: !deactivate });
    toast(user.name + (deactivate ? " can no longer log in." : " can log in again."), "success");
    renderUsers();
  };
  if (!deactivate) { go(); return; }
  confirmDialog("Deactivate " + user.name + "?", "They will be logged out and cannot log in until you activate the account again. Their reports stay visible.", "Deactivate", true)
    .then(function (yes) { if (yes) go(); });
}

/* ---------------------------------------------------------------------
   Officers
   --------------------------------------------------------------------- */

// Draw the officers table with workload.
function renderOfficers() {
  const officers = getUsersByRole("officer").sort(function (a, b) { return a.city.localeCompare(b.city) || a.name.localeCompare(b.name); });
  $("officersBody").innerHTML = officers.length ? officers.map(function (o) {
    const w = getOfficerWorkload(o.id);
    return "<tr><td><strong>" + escapeHTML(o.name) + '</strong><br><span class="muted small">@' + escapeHTML(o.username) + "</span></td>" +
      "<td>" + escapeHTML(o.department) + "</td><td>" + escapeHTML(o.city) + "</td>" +
      '<td><div class="workload">' + statusBadge("Assigned").replace("Assigned<", w.assigned + " assigned<") +
      statusBadge("In Progress").replace("In Progress<", w.inProgress + " in progress<") +
      statusBadge("Resolved").replace("Resolved<", w.resolved + " resolved<") + "</div></td>" +
      '<td class="small">' + escapeHTML(o.phone || "-") + '<br><span class="muted">' + escapeHTML(o.email || "") + "</span></td>" +
      '<td><div class="row-actions"><button class="btn btn-ghost btn-sm" data-edit-officer="' + o.id + '">' + icon("edit", 15) + "Edit</button>" +
      '<button class="btn btn-danger-ghost btn-sm" data-remove-officer="' + o.id + '">' + icon("trash", 15) + "Remove</button></div></td></tr>";
  }).join("") : '<tr><td colspan="6">' + emptyState("No officers yet", "Add your first officer.") + "</td></tr>";

  $("officersBody").querySelectorAll("[data-edit-officer]").forEach(function (b) {
    b.addEventListener("click", function () { openOfficerForm(b.getAttribute("data-edit-officer")); });
  });
  $("officersBody").querySelectorAll("[data-remove-officer]").forEach(function (b) {
    b.addEventListener("click", function () { removeOfficer(b.getAttribute("data-remove-officer")); });
  });
}

// Open the add/edit officer form. Pass an id to edit, nothing to add.
function openOfficerForm(officerId) {
  const o = officerId ? getUserById(officerId) : null;
  const body = openModal(o ? "Edit officer" : "Add officer",
    '<form id="officerForm" novalidate><div class="form-msg" id="officerMsg" hidden></div><div class="form-grid">' +
    '<label class="field full"><span>Full name <em>*</em></span><input id="oName" maxlength="50" value="' + escapeHTML(o ? o.name : "") + '"></label>' +
    '<label class="field"><span>Username <em>*</em></span><input id="oUser" maxlength="20" value="' + escapeHTML(o ? o.username : "") + '"' + (o ? " readonly" : "") + "></label>" +
    '<label class="field"><span>Password ' + (o ? "" : "<em>*</em>") + '</span><input id="oPass" type="text" placeholder="' + (o ? "Leave empty to keep" : "e.g. Officer@123") + '"></label>' +
    '<label class="field"><span>Department <em>*</em></span><select id="oDept"></select></label>' +
    '<label class="field"><span>City <em>*</em></span><select id="oCity"></select></label>' +
    '<label class="field"><span>Phone</span><input id="oPhone" type="tel" maxlength="15" value="' + escapeHTML(o ? o.phone || "" : "") + '"></label>' +
    '<label class="field"><span>Email</span><input id="oEmail" type="email" value="' + escapeHTML(o ? o.email || "" : "") + '"></label>' +
    '</div><div class="form-actions"><button type="button" class="btn btn-ghost" id="oCancel">Cancel</button><button class="btn btn-primary" type="submit">' + (o ? "Save changes" : "Add officer") + "</button></div></form>");

  fillSelect(body.querySelector("#oDept"), DEPARTMENTS, "Choose department", o ? o.department : "");
  fillSelect(body.querySelector("#oCity"), getCities(), "Choose city", o ? o.city : "");
  body.querySelector("#oCancel").addEventListener("click", closeModal);
  body.querySelector("#officerForm").addEventListener("submit", function (e) {
    e.preventDefault();
    saveOfficer(o, body);
  });
}

// Validate and save the officer form.
function saveOfficer(existing, body) {
  const msg = body.querySelector("#officerMsg");
  const data = {
    name: body.querySelector("#oName").value.trim(),
    username: body.querySelector("#oUser").value.trim(),
    password: body.querySelector("#oPass").value,
    department: body.querySelector("#oDept").value,
    city: body.querySelector("#oCity").value,
    phone: body.querySelector("#oPhone").value.trim(),
    email: body.querySelector("#oEmail").value.trim()
  };
  if (data.name.length < 3) return showFormMessage(msg, "Please enter the officer's full name.");
  if (!existing) {
    if (!/^[a-zA-Z0-9_.]{3,20}$/.test(data.username)) return showFormMessage(msg, "Username must be 3-20 letters, numbers, dots or underscores.");
    if (getUserByUsername(data.username)) return showFormMessage(msg, "This username is already taken.");
  }
  if (!existing || data.password) {
    const problem = checkPasswordStrength(data.password);
    if (problem) return showFormMessage(msg, problem);
  }
  if (!data.department) return showFormMessage(msg, "Please choose a department.");
  if (!data.city) return showFormMessage(msg, "Please choose a city.");

  if (existing) {
    const changes = { name: data.name, department: data.department, city: data.city, phone: data.phone, email: data.email };
    if (data.password) changes.password = data.password;
    updateUser(existing.id, changes);
    // Moved to another city/department? Their open jobs no longer match, so send them back for reassignment.
    if (data.city !== existing.city || data.department !== existing.department) {
      getReports().filter(function (r) { return r.assignedOfficer === existing.id && (r.status === "Assigned" || r.status === "In Progress"); })
        .forEach(function (r) { changeReportStatus(r.id, "Pending", currentUser, data.name + " moved to " + data.department + ", " + data.city + " - waiting for reassignment"); });
    }
    toast("Officer updated.", "success");
  } else {
    const users = getUsers();
    users.push({ id: generateId("u"), username: data.username, password: data.password, role: "officer", name: data.name,
      email: data.email, phone: data.phone, city: data.city, department: data.department, joinedAt: nowISO(), active: true });
    saveUsers(users);
    toast("Officer " + data.name + " added. Login: " + data.username, "success");
  }
  closeModal();
  renderOfficers();
}

// Remove an officer. Their open reports go back to Pending for reassignment.
function removeOfficer(officerId) {
  const o = getUserById(officerId);
  const open = getReports().filter(function (r) { return r.assignedOfficer === officerId && (r.status === "Assigned" || r.status === "In Progress"); });
  confirmDialog("Remove " + o.name + "?", open.length
    ? "This officer has " + open.length + " open report(s). They will go back to Pending so you can reassign them."
    : "The officer will no longer be able to log in.", "Remove officer", true).then(function (yes) {
    if (!yes) return;
    open.forEach(function (r) { changeReportStatus(r.id, "Pending", currentUser, "Officer " + o.name + " removed - waiting for reassignment"); });
    saveUsers(getUsers().filter(function (u) { return u.id !== officerId; }));
    toast(o.name + " removed.", "success");
    renderOfficers();
    portal.refreshBadges();
  });
}

/* ---------------------------------------------------------------------
   Categories & Cities
   --------------------------------------------------------------------- */

// Draw both lists with remove buttons.
function renderSetup() {
  const reports = getReports();
  $("categoryList").innerHTML = getCategories().map(function (c) {
    const n = reports.filter(function (r) { return r.category === c.name; }).length;
    return "<li><span>" + escapeHTML(c.name) + ' <span class="muted small">· ' + escapeHTML(c.department) + " · " + n + ' reports</span></span><button class="icon-btn" data-remove-category="' + escapeHTML(c.name) + '" aria-label="Remove ' + escapeHTML(c.name) + '">' + icon("trash", 16) + "</button></li>";
  }).join("");
  $("cityList").innerHTML = getCities().map(function (city) {
    const n = reports.filter(function (r) { return r.city === city; }).length;
    return "<li><span>" + escapeHTML(city) + ' <span class="muted small">· ' + n + ' reports</span></span><button class="icon-btn" data-remove-city="' + escapeHTML(city) + '" aria-label="Remove ' + escapeHTML(city) + '">' + icon("trash", 16) + "</button></li>";
  }).join("");
  if (!$("newCategoryDept").options.length) fillSelect($("newCategoryDept"), DEPARTMENTS, "Department");

  $("categoryList").querySelectorAll("[data-remove-category]").forEach(function (b) {
    b.addEventListener("click", function () { removeListItem("category", b.getAttribute("data-remove-category")); });
  });
  $("cityList").querySelectorAll("[data-remove-city]").forEach(function (b) {
    b.addEventListener("click", function () { removeListItem("city", b.getAttribute("data-remove-city")); });
  });
}

// Remove a category or a city (existing reports keep their old value).
function removeListItem(type, name) {
  const isCity = type === "city";
  const count = isCity ? getCities().length : getCategories().length;
  if (count <= 1) { toast("You need at least one " + type + ".", "error"); return; }
  confirmDialog("Remove \"" + name + "\"?", "It will no longer appear in the forms. Existing reports keep this " + type + ".", "Remove", true).then(function (yes) {
    if (!yes) return;
    if (isCity) saveCities(getCities().filter(function (c) { return c !== name; }));
    else saveCategories(getCategories().filter(function (c) { return c.name !== name; }));
    toast("\"" + name + "\" removed.", "success");
    renderSetup();
  });
}

// Add a new category.
function addCategory(event) {
  event.preventDefault();
  const name = $("newCategory").value.trim();
  const department = $("newCategoryDept").value;
  if (name.length < 3) { toast("Please type a category name.", "error"); return; }
  if (!department) { toast("Please choose which department handles it.", "error"); return; }
  if (getCategories().some(function (c) { return c.name.toLowerCase() === name.toLowerCase(); })) { toast("This category already exists.", "error"); return; }
  const list = getCategories();
  list.push({ name: name, department: department });
  saveCategories(list);
  $("newCategory").value = "";
  toast("Category added.", "success");
  renderSetup();
}

// Add a new city.
function addCity(event) {
  event.preventDefault();
  const name = $("newCity").value.trim();
  if (name.length < 3) { toast("Please type a city name.", "error"); return; }
  if (getCities().some(function (c) { return c.toLowerCase() === name.toLowerCase(); })) { toast("This city already exists.", "error"); return; }
  const list = getCities();
  list.push(name.charAt(0).toUpperCase() + name.slice(1));
  saveCities(list);
  $("newCity").value = "";
  toast("City added.", "success");
  renderSetup();
}

/* ---------------------------------------------------------------------
   Messages
   --------------------------------------------------------------------- */

// Draw the officer list on the left and the open thread on the right.
function renderMessages() {
  const officers = getUsersByRole("officer");
  const messages = getMessages();
  const lastTime = function (id) {
    const t = messages.filter(function (m) { return m.officerId === id; }).map(function (m) { return new Date(m.createdAt).getTime(); });
    return t.length ? Math.max.apply(null, t) : 0;
  };
  officers.sort(function (a, b) { return lastTime(b.id) - lastTime(a.id) || a.name.localeCompare(b.name); });
  if (!activeThread || !getUserById(activeThread)) activeThread = officers.length ? officers[0].id : "";

  $("threadList").innerHTML = officers.map(function (o) {
    const thread = getThread(o.id);
    const last = thread[thread.length - 1];
    const unread = thread.filter(function (m) { return m.fromRole === "officer" && !m.read; }).length;
    return '<button class="' + (o.id === activeThread ? "active" : "") + '" data-thread="' + o.id + '">' +
      '<span class="avatar">' + escapeHTML(o.name.split(" ").map(function (p) { return p[0]; }).join("").slice(0, 2)) + "</span>" +
      '<span class="who"><strong>' + escapeHTML(o.name) + "</strong><span>" + (last ? escapeHTML(last.text) : escapeHTML(o.department + " · " + o.city)) + "</span></span>" +
      (unread ? '<span class="nav-badge">' + unread + "</span>" : "") + "</button>";
  }).join("") || emptyState("No officers");

  $("threadList").querySelectorAll("[data-thread]").forEach(function (b) {
    b.addEventListener("click", function () { activeThread = b.getAttribute("data-thread"); renderMessages(); });
  });
  renderChat();
}

// Draw one conversation with an officer.
function renderChat() {
  const officer = getUserById(activeThread);
  if (!officer) { $("chatPanel").innerHTML = emptyState("Choose an officer"); return; }
  markThreadRead(officer.id, "admin");
  const thread = getThread(officer.id);
  $("chatPanel").innerHTML = '<div class="chat-head"><strong>' + escapeHTML(officer.name) + '</strong><span class="muted small">' + escapeHTML(officer.department + " · " + officer.city) + "</span></div>" +
    '<div class="chat-messages" id="chatMessages">' + (thread.length ? thread.map(function (m) {
      return '<div class="bubble' + (m.fromRole === "admin" ? " mine" : "") + '">' + escapeHTML(m.text) + '<span class="meta">' + escapeHTML(m.fromName) + " · " + formatDateTime(m.createdAt) + "</span></div>";
    }).join("") : emptyState("No messages yet", "Send the first message to " + officer.name + ".")) + "</div>" +
    '<form class="chat-form" id="chatForm"><label class="sr-only" for="chatText">Message</label><textarea id="chatText" rows="2" maxlength="1000" placeholder="Write a reply... (Enter to send, Shift+Enter for new line)"></textarea>' +
    '<button class="btn btn-primary" type="submit">' + icon("send", 16) + "Send</button></form>";
  const box = $("chatMessages");
  box.scrollTop = box.scrollHeight;
  bindChatForm(function (text) { sendMessage(officer.id, currentUser, text); renderMessages(); $("chatText").focus(); });
  if (portal) portal.refreshBadges();
}

// Send on submit or on Enter (Shift+Enter makes a new line).
function bindChatForm(onSend) {
  const send = function () {
    const text = $("chatText").value.trim();
    if (!text) return;
    try { onSend(text); } catch (err) { toast(err.message, "error"); }
  };
  $("chatForm").addEventListener("submit", function (e) { e.preventDefault(); send(); });
  $("chatText").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
}

/* ---------------------------------------------------------------------
   Reports Export (CSV)
   --------------------------------------------------------------------- */

// Put one value into CSV format (quotes doubled, wrapped in quotes).
function csvCell(value) {
  return '"' + String(value == null ? "" : value).replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';
}

// Turn a list of reports into CSV text.
function reportsToCSV(list) {
  const header = ["ID", "Title", "Category", "City", "Area", "Status", "Supporters", "Reported By", "Citizen Phone", "Assigned Officer", "Department", "Created", "Last Updated", "Reject Reason", "Description", "Comments"];
  const rows = list.map(function (r) {
    const citizen = getUserById(r.reportedBy);
    const officer = r.assignedOfficer ? getUserById(r.assignedOfficer) : null;
    return [r.id, r.title, r.category, r.city, r.area, r.status, r.supporterCount || 0,
      citizen ? citizen.name : "", citizen ? citizen.phone : "", officer ? officer.name : "", officer ? officer.department : "",
      formatDateTime(r.createdAt), formatDateTime(r.updatedAt), r.rejectReason || "", r.description,
      r.comments.map(function (c) { return c.name + " (" + c.role + "): " + c.text; }).join(" | ")].map(csvCell).join(",");
  });
  return [header.map(csvCell).join(",")].concat(rows).join("\r\n");
}

// Download text as a .csv file (the BOM makes Excel read Urdu/special characters correctly).
function downloadCSV(filename, text) {
  const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
}

// Reports chosen on the export page.
function getExportReports() {
  const city = $("eCity").value, status = $("eStatus").value, category = $("eCategory").value, days = Number($("eRange").value);
  const since = days ? Date.now() - days * 86400000 : 0;
  return getReports().filter(function (r) {
    return (!city || r.city === city) && (!status || r.status === status) && (!category || r.category === category) && new Date(r.createdAt).getTime() >= since;
  }).sort(newestFirst);
}

// Draw the export page and show how many reports will be included.
function renderExport() {
  fillSelect($("eCity"), getCities(), "All cities", $("eCity").value);
  fillSelect($("eStatus"), STATUSES, "All statuses", $("eStatus").value);
  fillSelect($("eCategory"), getCategoryNames(), "All categories", $("eCategory").value);
  updateExportInfo();
}

// Update the "N reports will be exported" line.
function updateExportInfo() {
  const n = getExportReports().length;
  showFormMessage($("exportInfo"), n + (n === 1 ? " report" : " reports") + " will be included in the file.", "info");
  $("exportBtn").disabled = n === 0;
}

// Build a file name like civiclens-reports-2026-12-19.csv
function exportFileName(suffix) {
  return "civiclens-reports" + (suffix ? "-" + suffix : "") + "-" + new Date().toISOString().slice(0, 10) + ".csv";
}

/* ---------------------------------------------------------------------
   Start the portal
   --------------------------------------------------------------------- */

const views = {
  "dashboard": renderDashboard,
  "reports": renderReports,
  "users": renderUsers,
  "officers": renderOfficers,
  "setup": renderSetup,
  "messages": renderMessages,
  "export": renderExport
};

// Connect buttons and inputs that only need to be set up once.
function bindAdminEvents() {
  ["fCity", "fCategory", "fStatus", "fOfficer"].forEach(function (id) { $(id).addEventListener("change", renderReports); });
  $("fSearch").addEventListener("input", renderReports);
  $("fClear").addEventListener("click", function () {
    ["fSearch", "fCity", "fCategory", "fStatus", "fOfficer"].forEach(function (id) { $(id).value = ""; });
    renderReports();
  });
  $("exportFiltered").addEventListener("click", function () {
    const list = getFilteredReports();
    if (!list.length) { toast("No reports to export.", "error"); return; }
    downloadCSV(exportFileName("filtered"), reportsToCSV(list));
    toast(list.length + " reports exported.", "success");
  });
  $("seePending").addEventListener("click", function () { fillReportFilters(); $("fStatus").value = "Pending"; });

  $("uSearch").addEventListener("input", renderUsers);
  $("uCity").addEventListener("change", renderUsers);
  $("addOfficer").addEventListener("click", function () { openOfficerForm(); });
  $("categoryForm").addEventListener("submit", addCategory);
  $("cityForm").addEventListener("submit", addCity);

  ["eCity", "eStatus", "eCategory", "eRange"].forEach(function (id) { $(id).addEventListener("change", updateExportInfo); });
  $("exportBtn").addEventListener("click", function () {
    const list = getExportReports();
    downloadCSV(exportFileName(), reportsToCSV(list));
    toast(list.length + " reports exported.", "success");
  });
}

if (currentUser) {
  bindAdminEvents();
  portal = setupPortal({
    user: currentUser,
    views: views,
    defaultView: "dashboard",
    badges: function () {
      return {
        reports: getReports().filter(function (r) { return r.status === "Pending"; }).length,
        messages: countUnreadMessages("admin")
      };
    },
    onNotification: function (n) {
      if (n.view === "messages") portal.show("messages");
      else if (n.reportId && getReportById(n.reportId)) openAdminReport(n.reportId);
    }
  });
}
