/* =====================================================================
   CivicLens - ui.js
   Shared interface helpers used by all three portals:
     - icons, toasts, modals, confirm dialog
     - status badges, report cards, the report detail panel
     - the portal "shell": sidebar menu, page switching, notification bell
       and live refresh when another tab changes the data.
   ===================================================================== */

/* ---------------------------------------------------------------------
   ICONS (small inline SVGs, no icon library needed)
   --------------------------------------------------------------------- */
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>',
  badge: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3v-6z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4V8z"/><circle cx="12" cy="13" r="3.5"/>',
  send: '<path d="M4 12l16-8-6 16-3-6-7-2z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  alert: '<path d="M12 3l9.5 17h-19L12 3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5v-7z"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>'
};

// Return an inline SVG icon by name.
function icon(name, size) {
  size = size || 18;
  return '<svg class="icon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
}

// Replace every <i data-icon="name"></i> placeholder in the page with its SVG.
function renderIcons(root) {
  (root || document).querySelectorAll("[data-icon]").forEach(function (el) {
    el.outerHTML = icon(el.getAttribute("data-icon"), el.getAttribute("data-size"));
  });
}

/* ---------------------------------------------------------------------
   SMALL HELPERS
   --------------------------------------------------------------------- */

// Shortcut for document.getElementById.
function $(id) { return document.getElementById(id); }

// Fill a <select> with options. placeholder adds a first "All ..." style option.
function fillSelect(select, values, placeholder, selected) {
  let html = placeholder ? '<option value="">' + escapeHTML(placeholder) + "</option>" : "";
  values.forEach(function (v) {
    const value = typeof v === "object" ? v.value : v;
    const label = typeof v === "object" ? v.label : v;
    html += '<option value="' + escapeHTML(value) + '"' + (value === selected ? " selected" : "") + ">" + escapeHTML(label) + "</option>";
  });
  select.innerHTML = html;
}

// CSS-friendly name for a status, e.g. "In Progress" -> "in-progress".
function statusSlug(status) {
  return String(status).toLowerCase().replace(/\s+/g, "-");
}

// Coloured pill showing a status (dot + text, so it never relies on colour alone).
function statusBadge(status) {
  return '<span class="badge badge-' + statusSlug(status) + '"><span class="badge-dot"></span>' + escapeHTML(status) + "</span>";
}

// Small "12 supporters" chip.
function supportersChip(report) {
  const n = report.supporterCount || 0;
  return '<span class="chip chip-support" title="Citizens supporting this issue">' + icon("heart", 14) + n + (n === 1 ? " supporter" : " supporters") + "</span>";
}

// Friendly empty state box.
function emptyState(title, text) {
  return '<div class="empty">' + icon("inbox", 32) + "<strong>" + escapeHTML(title) + "</strong>" + (text ? "<p>" + escapeHTML(text) + "</p>" : "") + "</div>";
}

// Show a short message at the bottom of the screen. type: success | error | info
function toast(message, type) {
  let box = $("toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    box.className = "toasts";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const item = document.createElement("div");
  item.className = "toast toast-" + (type || "info");
  item.innerHTML = icon(type === "error" ? "alert" : "check", 18) + "<span>" + escapeHTML(message) + "</span>";
  box.appendChild(item);
  setTimeout(function () { item.classList.add("hide"); }, 3800);
  setTimeout(function () { item.remove(); }, 4300);
}

// Show an inline message inside a form (e.g. <div class="form-msg" id="x">).
function showFormMessage(element, message, type) {
  element.className = "form-msg " + (type || "error");
  element.innerHTML = message ? icon(type === "success" ? "check" : "alert", 16) + "<span>" + escapeHTML(message) + "</span>" : "";
  element.hidden = !message;
}

/* ---------------------------------------------------------------------
   MODAL + CONFIRM DIALOG
   --------------------------------------------------------------------- */

// Open the shared modal. Returns the modal body element so callers can bind events.
function openModal(title, bodyHTML, size) {
  let overlay = $("modal");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "modal";
    overlay.className = "modal-overlay";
    overlay.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
      '<div class="modal-head"><h2 id="modalTitle"></h2><button class="icon-btn" id="modalClose" aria-label="Close">' + icon("close") + "</button></div>" +
      '<div class="modal-body" id="modalBody"></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeModal(); });
    $("modalClose").addEventListener("click", closeModal);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && overlay.classList.contains("open")) closeModal(); });
  }
  overlay.querySelector(".modal").className = "modal " + (size ? "modal-" + size : "");
  $("modalTitle").textContent = title;
  $("modalBody").innerHTML = bodyHTML;
  $("modalBody").scrollTop = 0;
  overlay.classList.add("open");
  document.body.classList.add("modal-open");
  return $("modalBody");
}

// Close the shared modal.
function closeModal() {
  const overlay = $("modal");
  if (!overlay) return;
  overlay.classList.remove("open");
  document.body.classList.remove("modal-open");
  if (typeof overlay.onclose === "function") { const fn = overlay.onclose; overlay.onclose = null; fn(); }
}

// Is the modal currently open?
function isModalOpen() {
  return !!($("modal") && $("modal").classList.contains("open"));
}

// A friendly yes/no dialog (instead of the browser's confirm()). Returns a Promise<boolean>.
function confirmDialog(title, message, okLabel, danger) {
  return new Promise(function (resolve) {
    const body = openModal(title, '<p class="confirm-text">' + escapeHTML(message) + "</p>" +
      '<div class="form-actions"><button class="btn btn-ghost" id="confirmNo">Cancel</button>' +
      '<button class="btn ' + (danger ? "btn-danger" : "btn-primary") + '" id="confirmYes">' + escapeHTML(okLabel || "Confirm") + "</button></div>", "sm");
    let answered = false;
    $("modal").onclose = function () { if (!answered) resolve(false); };
    body.querySelector("#confirmNo").addEventListener("click", function () { closeModal(); });
    body.querySelector("#confirmYes").addEventListener("click", function () { answered = true; $("modal").onclose = null; closeModal(); resolve(true); });
  });
}

// Ask for a reason (used for "Reject with reason"). Returns Promise<string|null>.
function askReason(title, label, okLabel) {
  return new Promise(function (resolve) {
    const body = openModal(title,
      '<form id="reasonForm" novalidate><label class="field"><span>' + escapeHTML(label) + '</span>' +
      '<textarea id="reasonText" rows="4" maxlength="300" placeholder="Explain briefly so the citizen understands" required></textarea></label>' +
      '<div class="form-msg" id="reasonMsg" hidden></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-ghost" id="reasonCancel">Cancel</button>' +
      '<button type="submit" class="btn btn-danger">' + escapeHTML(okLabel || "Reject") + "</button></div></form>", "sm");
    let answered = false;
    $("modal").onclose = function () { if (!answered) resolve(null); };
    body.querySelector("#reasonText").focus();
    body.querySelector("#reasonCancel").addEventListener("click", closeModal);
    body.querySelector("#reasonForm").addEventListener("submit", function (e) {
      e.preventDefault();
      const text = body.querySelector("#reasonText").value.trim();
      if (text.length < 5) { showFormMessage(body.querySelector("#reasonMsg"), "Please write a reason (at least 5 characters)."); return; }
      answered = true; $("modal").onclose = null; closeModal(); resolve(text);
    });
  });
}

/* ---------------------------------------------------------------------
   REPORT CARDS + DETAIL PANEL
   --------------------------------------------------------------------- */

// Photo card used in Community and the officer portal.
// options.footer = extra HTML (buttons) placed at the bottom of the card.
function reportCard(report, options) {
  options = options || {};
  return '<article class="report-card" data-report="' + escapeHTML(report.id) + '">' +
    '<button class="report-card-img" data-open="' + escapeHTML(report.id) + '" aria-label="View details of ' + escapeHTML(report.title) + '">' +
    '<img src="' + escapeHTML(report.image) + '" alt="Photo: ' + escapeHTML(report.title) + '" loading="lazy">' +
    statusBadge(report.status) + "</button>" +
    '<div class="report-card-body">' +
    '<div class="report-card-meta"><span class="chip">' + escapeHTML(report.category) + '</span><span class="muted small">' + escapeHTML(report.id) + "</span></div>" +
    '<h3><button class="link-title" data-open="' + escapeHTML(report.id) + '">' + escapeHTML(report.title) + "</button></h3>" +
    '<p class="muted small with-icon">' + icon("pin", 14) + escapeHTML(report.area + ", " + report.city) + "</p>" +
    '<div class="report-card-foot">' + supportersChip(report) + '<span class="muted small">' + timeAgo(report.createdAt) + "</span></div>" +
    (options.footer ? '<div class="report-card-actions">' + options.footer + "</div>" : "") +
    "</div></article>";
}

// Compact row used in lists (dashboards, My Reports).
function reportRow(report) {
  return '<button class="report-row" data-open="' + escapeHTML(report.id) + '">' +
    '<img src="' + escapeHTML(report.image) + '" alt="" loading="lazy">' +
    '<span class="report-row-main"><strong>' + escapeHTML(report.title) + "</strong>" +
    '<span class="muted small">' + escapeHTML(report.id + " · " + report.category + " · " + report.city) + " · " + timeAgo(report.createdAt) + "</span></span>" +
    '<span class="report-row-side">' + statusBadge(report.status) + supportersChip(report) + "</span></button>";
}

// The 4-step progress bar: Pending -> Assigned -> In Progress -> Resolved.
function statusStepper(report) {
  if (report.status === "Rejected") {
    return '<div class="reject-box">' + icon("x", 20) + "<div><strong>Rejected</strong><p>" + escapeHTML(report.rejectReason || "No reason given.") + "</p></div></div>";
  }
  const steps = ["Pending", "Assigned", "In Progress", "Resolved"];
  const current = steps.indexOf(report.status);
  const finished = report.status === "Resolved";       // every step is done once resolved
  return '<ol class="stepper">' + steps.map(function (s, i) {
    const done = i < current || finished;
    const state = done ? "done" : i === current ? "current" : "";
    return '<li class="' + state + '"><span class="step-dot">' + (done ? "&#10003;" : i + 1) + "</span><span>" + s + "</span></li>";
  }).join("") + "</ol>";
}

// History timeline (who, what, when).
function historyTimeline(report) {
  return '<ul class="timeline">' + report.history.slice().reverse().map(function (h) {
    return '<li class="tl-' + statusSlug(h.status) + '"><span class="tl-dot"></span><div>' +
      "<strong>" + escapeHTML(h.status) + "</strong>" + (h.note ? " &mdash; " + escapeHTML(h.note) : "") +
      '<div class="muted small">' + escapeHTML(h.byName) + " (" + escapeHTML(h.byRole) + ") · " + formatDateTime(h.at) + "</div></div></li>";
  }).join("") + "</ul>";
}

// Comment thread between citizen, officer and admin.
function commentList(report) {
  if (!report.comments.length) return '<p class="muted small">No comments yet.</p>';
  return '<ul class="comments">' + report.comments.map(function (c) {
    return '<li class="comment comment-' + escapeHTML(c.role) + '"><div class="comment-head"><strong>' + escapeHTML(c.name) + '</strong><span class="role-tag role-' + escapeHTML(c.role) + '">' + escapeHTML(c.role) + "</span>" +
      '<span class="muted small">' + timeAgo(c.createdAt) + "</span></div><p>" + escapeHTML(c.text) + "</p></li>";
  }).join("") + "</ul>";
}

// Build the full detail view of a report.
// options: { viewer, showCitizen, allowComment, actionsHTML: function(report) -> html }
function reportDetailHTML(report, options) {
  const reporter = getUserById(report.reportedBy);
  const officer = report.assignedOfficer ? getUserById(report.assignedOfficer) : null;
  const supporters = report.supporters.map(function (id) { return userName(id); });

  let html = '<div class="detail">';
  html += '<div class="detail-photos' + (report.afterImage ? " two" : "") + '">' +
    '<figure><img src="' + escapeHTML(report.image) + '" alt="Reported photo"><figcaption>Reported photo</figcaption></figure>' +
    (report.afterImage ? '<figure><img src="' + escapeHTML(report.afterImage) + '" alt="After work photo"><figcaption>After work</figcaption></figure>' : "") + "</div>";

  html += '<div class="detail-head">' + statusBadge(report.status) + '<span class="chip">' + escapeHTML(report.category) + "</span>" + supportersChip(report) + '<span class="muted small">' + escapeHTML(report.id) + "</span></div>";
  html += statusStepper(report);

  html += '<dl class="info-grid">' +
    "<div><dt>Location</dt><dd>" + escapeHTML(report.area) + ", " + escapeHTML(report.city) + "</dd></div>" +
    "<div><dt>Reported</dt><dd>" + formatDateTime(report.createdAt) + "</dd></div>" +
    "<div><dt>Assigned officer</dt><dd>" + (officer ? escapeHTML(officer.name) + ' <span class="muted small">(' + escapeHTML(officer.department) + ")</span>" : '<span class="muted">Not assigned yet</span>') + "</dd></div>" +
    "<div><dt>Last update</dt><dd>" + timeAgo(report.updatedAt) + "</dd></div>";
  if (options.showCitizen && reporter) {
    html += "<div><dt>Reported by</dt><dd>" + escapeHTML(reporter.name) + ' <span class="muted small">@' + escapeHTML(reporter.username) + "</span></dd></div>" +
      "<div><dt>Citizen contact</dt><dd>" + escapeHTML(reporter.phone || "-") + "<br><span class=\"muted small\">" + escapeHTML(reporter.email || "") + "</span></dd></div>";
  } else if (reporter) {
    html += "<div><dt>Reported by</dt><dd>" + escapeHTML(reporter.name) + "</dd></div>";
  }
  html += "</dl>";

  html += '<h3 class="detail-title">Description</h3><p class="detail-text">' + escapeHTML(report.description) + "</p>";

  if (options.showCitizen) {
    html += '<h3 class="detail-title">Supporters (' + supporters.length + ")</h3>" +
      (supporters.length ? '<p class="detail-text">' + supporters.map(escapeHTML).join(", ") + "</p>" : '<p class="muted small">No supporters yet.</p>');
  }

  // actionsHTML is a function so the buttons always match the report's latest status.
  const actions = typeof options.actionsHTML === "function" ? options.actionsHTML(report) : options.actionsHTML;
  if (actions) html += '<div class="detail-actions">' + actions + "</div>";

  html += '<div class="detail-columns"><section><h3 class="detail-title">Status history</h3>' + historyTimeline(report) + "</section>" +
    '<section><h3 class="detail-title">Comments &amp; updates</h3>' + commentList(report);
  if (options.allowComment) {
    html += '<form class="comment-form" id="commentForm" novalidate><label class="sr-only" for="commentText">Write a comment</label>' +
      '<textarea id="commentText" rows="2" maxlength="500" placeholder="Write a public comment or update..."></textarea>' +
      '<button class="btn btn-primary btn-sm" type="submit">' + icon("send", 16) + "Post</button></form>";
  }
  html += "</section></div></div>";
  return html;
}

// Open a report in the modal. Re-renders itself after a comment or an action.
// options.bind(report, body, rerender) lets each portal wire up its own action buttons.
function openReportDetail(reportId, options) {
  const report = getReportById(reportId);
  if (!report) { toast("This report no longer exists.", "error"); return; }
  const body = openModal(report.title, reportDetailHTML(report, options), "lg");

  // Redraw after a change but keep the same scroll position inside the modal.
  const rerender = function () {
    const scroll = $("modalBody").scrollTop;
    openReportDetail(reportId, options);
    $("modalBody").scrollTop = scroll;
    if (options.onChange) options.onChange();
  };

  const form = body.querySelector("#commentForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const text = body.querySelector("#commentText").value.trim();
      if (!text) { toast("Please write a comment first.", "error"); return; }
      try { addComment(reportId, options.viewer, text); } catch (err) { toast(err.message, "error"); return; }
      toast("Comment posted.", "success");
      rerender();
    });
  }
  if (options.bind) options.bind(report, body, rerender);
}

// Make every [data-open] element inside a container open the report detail.
function bindOpenButtons(container, opener) {
  container.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function () { opener(el.getAttribute("data-open")); });
  });
}

/* ---------------------------------------------------------------------
   PORTAL SHELL: menu, page switching, bell, live refresh
   --------------------------------------------------------------------- */

// Set up a portal page.
// config = { user, views: { name: renderFunction }, defaultView, badges: function, onNotification: function }
function setupPortal(config) {
  const user = config.user;
  renderIcons();
  fillUserLabels(user);

  // Logout buttons.
  document.querySelectorAll("[data-logout]").forEach(function (btn) { btn.addEventListener("click", logout); });
  return startPortal(config);
}

// Put the user's name, initials and role line everywhere they are shown.
function fillUserLabels(user) {
  document.querySelectorAll("[data-user-name]").forEach(function (el) { el.textContent = user.name; });
  document.querySelectorAll("[data-user-sub]").forEach(function (el) {
    el.textContent = user.role === "officer" ? user.department + " · " + user.city : user.role === "admin" ? "Administrator" : "Citizen · " + user.city;
  });
  document.querySelectorAll("[data-user-initials]").forEach(function (el) {
    el.textContent = user.name.trim().split(/\s+/).map(function (p) { return p[0]; }).join("").slice(0, 2).toUpperCase();
  });
}

// Menu, page switching, badges, bell and live refresh (called by setupPortal).
function startPortal(config) {
  const user = config.user;

  // Mobile menu open/close.
  const sidebar = $("sidebar");
  $("menuBtn").addEventListener("click", function () { document.body.classList.toggle("nav-open"); });
  $("navBackdrop").addEventListener("click", function () { document.body.classList.remove("nav-open"); });

  // Page switching using the URL hash (#dashboard, #reports ...), so refresh keeps the page.
  function currentView() {
    const name = window.location.hash.replace("#", "");
    return config.views[name] ? name : config.defaultView;
  }
  function show(name) {
    document.querySelectorAll(".view").forEach(function (v) { v.hidden = v.id !== "view-" + name; });
    sidebar.querySelectorAll("[data-view]").forEach(function (a) {
      const active = a.getAttribute("data-view") === name;
      a.classList.toggle("active", active);
      if (active) { a.setAttribute("aria-current", "page"); $("pageTitle").textContent = a.querySelector(".nav-label").textContent; }
      else a.removeAttribute("aria-current");
    });
    document.body.classList.remove("nav-open");
    config.views[name]();
    updateBadges();
    // Replay the entrance animation and count the stat numbers up.
    const view = $("view-" + name);
    view.classList.remove("view-enter"); void view.offsetWidth; view.classList.add("view-enter");
    view.querySelectorAll(".stat strong").forEach(function (el) { countUp(el, parseInt(el.textContent, 10) || 0); });
  }
  window.addEventListener("hashchange", function () { show(currentView()); window.scrollTo(0, 0); });

  // Small count badges on menu items + the bell.
  function updateBadges() {
    const counts = config.badges ? config.badges() : {};
    sidebar.querySelectorAll("[data-badge]").forEach(function (el) {
      const n = counts[el.getAttribute("data-badge")] || 0;
      el.textContent = n > 99 ? "99+" : n;
      el.hidden = n === 0;
    });
    const unread = getUserNotifications(user.id).filter(function (n) { return !n.read; }).length;
    $("bellCount").textContent = unread > 99 ? "99+" : unread;
    $("bellCount").hidden = unread === 0;
  }

  // Notification bell dropdown.
  const bellBtn = $("bellBtn");
  const bellMenu = $("bellMenu");
  function renderBell() {
    const list = getUserNotifications(user.id).slice(0, 20);
    bellMenu.innerHTML = '<div class="bell-head"><strong>Notifications</strong>' + (list.length ? '<button class="link-btn" id="bellClear">Mark all read</button>' : "") + "</div>" +
      (list.length ? '<ul class="bell-list">' + list.map(function (n) {
        return '<li><button class="bell-item' + (n.read ? "" : " unread") + '" data-n="' + n.id + '"><span>' + escapeHTML(n.text) + '</span><span class="muted small">' + timeAgo(n.createdAt) + "</span></button></li>";
      }).join("") + "</ul>" : '<p class="muted small bell-empty">You are all caught up.</p>');
    const clear = $("bellClear");
    if (clear) clear.addEventListener("click", function () { markNotificationsRead(user.id); renderBell(); updateBadges(); });
    bellMenu.querySelectorAll("[data-n]").forEach(function (b) {
      b.addEventListener("click", function () {
        const n = list.find(function (x) { return x.id === b.getAttribute("data-n"); });
        markNotificationsRead(user.id);
        bellMenu.hidden = true;
        bellBtn.setAttribute("aria-expanded", "false");
        updateBadges();
        if (config.onNotification) config.onNotification(n);
      });
    });
  }
  bellBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    const opening = bellMenu.hidden;
    if (opening) renderBell();
    bellMenu.hidden = !opening;
    bellBtn.setAttribute("aria-expanded", String(opening));
  });
  document.addEventListener("click", function (e) {
    if (!bellMenu.hidden && !bellMenu.contains(e.target)) { bellMenu.hidden = true; bellBtn.setAttribute("aria-expanded", "false"); }
  });

  // Live refresh: when ANOTHER tab changes the data, update this page too.
  window.addEventListener("storage", function (e) {
    if (e.key && e.key.indexOf("civiclens_") !== 0) return;
    const me = getUserById(user.id);
    if (!me || me.active === false) { logout(); return; }
    updateBadges();
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const formView = document.querySelector(".view:not([hidden])[data-form-view]");
    if (!typing && !isModalOpen() && !formView) config.views[currentView()]();
  });

  // A user who opened another role's page was sent here: tell them why.
  if (window.location.hash === "#denied") {
    history.replaceState(null, "", window.location.pathname);
    setTimeout(function () { toast("You do not have access to that portal.", "error"); }, 200);
  }

  show(currentView());
  return { show: function (name) { if (window.location.hash === "#" + name) show(name); else window.location.hash = name; }, refreshBadges: updateBadges, current: currentView };
}

// Draw a simple horizontal bar chart (no library). data = [{ label, value }]
function barChart(container, data, unit) {
  const max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([1]));
  if (!data.length) { container.innerHTML = emptyState("No data yet"); return; }
  container.innerHTML = '<ul class="bars">' + data.map(function (d) {
    const pct = Math.round((d.value / max) * 100);
    const tip = d.label + ": " + d.value + " " + (unit || "reports");
    return '<li title="' + escapeHTML(tip) + '"><span class="bar-label">' + escapeHTML(d.label) + '</span>' +
      '<span class="bar-track"><span class="bar-fill" style="width:' + Math.max(pct, d.value ? 2 : 0) + '%"></span></span>' +
      '<span class="bar-value">' + d.value + "</span></li>";
  }).join("") + "</ul>";
}

/* ---------------------------------------------------------------------
   MOTION HELPERS (count-up numbers + reveal on scroll)
   --------------------------------------------------------------------- */

// True when the user asked the system for less motion.
function prefersLessMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Count a number up from 0 to target (eased), e.g. 0 -> 22. Starts when the number is on screen.
function countUp(el, target, duration) {
  duration = duration || 1200;
  if (prefersLessMotion() || !target) { el.textContent = target; return; }
  el.textContent = "0";
  const run = function () {
    const start = performance.now();
    const step = function (now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);                 // ease-out cubic: fast start, soft finish
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!("IntersectionObserver" in window)) { run(); return; }
  const watcher = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) { watcher.disconnect(); run(); }
  }, { threshold: 0.4 });
  watcher.observe(el);
}

// Fade + slide in every .reveal element the first time it scrolls into view.
function initReveal(root) {
  const items = (root || document).querySelectorAll(".reveal:not(.in)");
  if (prefersLessMotion() || !("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("in"); }); return; }
  const watcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) { entry.target.classList.add("in"); watcher.unobserve(entry.target); }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  items.forEach(function (el) { watcher.observe(el); });
}
