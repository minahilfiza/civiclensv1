/* =====================================================================
   CivicLens - officer.js
   Officer portal (kept minimal on purpose):
   Dashboard | New Requests | In Progress | Resolved | Message Admin
   ===================================================================== */

// Stop here (and leave the page) if this is not a logged-in officer.
const currentUser = requireRole("officer");

let portal = null;

/* ---------------------------------------------------------------------
   Helpers
   --------------------------------------------------------------------- */

// Reports the admin assigned to this officer (normally from their own city + department).
// Nothing else is shown: officers never see other officers' work.
function getMyWork(status) {
  return getReports().filter(function (r) {
    return r.assignedOfficer === currentUser.id && (!status || r.status === status);
  }).sort(newestFirst);
}

// One stat card.
function statCard(kind, iconName, value, label) {
  return '<div class="stat ' + kind + '"><span class="stat-icon">' + icon(iconName, 20) + "</span><div><strong>" + value + "</strong><span>" + label + "</span></div></div>";
}

// Re-draw the open page after a change.
function refreshCurrentView() {
  if (!portal) return;
  views[portal.current()]();
  portal.refreshBadges();
}

// Open a report in the detail modal with the right officer buttons.
function openOfficerReport(reportId) {
  const report = getReportById(reportId);
  if (!report || report.assignedOfficer !== currentUser.id) { toast("This report is no longer assigned to you.", "error"); return; }
  openReportDetail(reportId, {
    viewer: currentUser,
    showCitizen: true,                 // officers need the citizen's contact to visit the site
    allowComment: report.status !== "Rejected",
    actionsHTML: officerActionsHTML,
    bind: function (r, body) { bindWorkButtons(body); },
    onChange: refreshCurrentView
  });
}

// Buttons shown in the detail panel, depending on the report's current status.
function officerActionsHTML(report) {
  let actions = "";
  if (report.status === "Assigned") {
    actions = '<h4>Respond to this request</h4><div class="action-row"><button class="btn btn-success btn-sm" data-accept="' + report.id + '">' + icon("play", 16) + "Accept &amp; start work</button>" +
      '<button class="btn btn-danger-ghost btn-sm" data-reject="' + report.id + '">' + icon("x", 16) + "Reject with reason</button></div>";
  } else if (report.status === "In Progress") {
    actions = '<h4>Finish this job</h4><div class="action-row"><button class="btn btn-success btn-sm" data-resolve="' + report.id + '">' + icon("check", 16) + "Mark resolved</button>" +
      '<span class="muted small">Add the after-work photo from the In Progress page.</span></div>';
  }
  return actions;
}

// Wire up Accept / Reject / Resolve buttons inside any container.
function bindWorkButtons(container) {
  container.querySelectorAll("[data-accept]").forEach(function (b) {
    b.addEventListener("click", function () { acceptRequest(b.getAttribute("data-accept")); });
  });
  container.querySelectorAll("[data-reject]").forEach(function (b) {
    b.addEventListener("click", function () { rejectRequest(b.getAttribute("data-reject")); });
  });
  container.querySelectorAll("[data-resolve]").forEach(function (b) {
    b.addEventListener("click", function () { resolveReport(b.getAttribute("data-resolve")); });
  });
}

// Accept: Assigned -> In Progress.
function acceptRequest(reportId) {
  changeReportStatus(reportId, "In Progress", currentUser, "Accepted by officer - work started");
  closeModal();
  toast("Request accepted. You can find it under In Progress.", "success");
  refreshCurrentView();
}

// Reject with a reason the citizen and admin will see.
function rejectRequest(reportId) {
  askReason("Reject " + reportId, "Why can this request not be done?", "Reject request").then(function (reason) {
    if (!reason) return;
    changeReportStatus(reportId, "Rejected", currentUser, reason);
    toast("Request rejected. The admin and citizen have been informed.", "success");
    refreshCurrentView();
  });
}

// Mark resolved, with an optional closing note.
function resolveReport(reportId) {
  const report = getReportById(reportId);
  const body = openModal("Mark " + reportId + " as resolved",
    (report.afterImage ? "" : '<div class="form-msg info">' + icon("camera", 16) + "<span>No after-work photo yet. Citizens trust the result more when they can see it.</span></div>") +
    '<form id="resolveForm"><label class="field"><span>Closing note (visible to the citizen)</span>' +
    '<textarea id="resolveNote" rows="3" maxlength="300" placeholder="e.g. Pothole filled and road surface levelled."></textarea></label>' +
    '<div class="form-actions"><button type="button" class="btn btn-ghost" id="resolveCancel">Cancel</button><button class="btn btn-success" type="submit">' + icon("check", 16) + "Mark resolved</button></div></form>", "sm");
  body.querySelector("#resolveCancel").addEventListener("click", closeModal);
  body.querySelector("#resolveForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const note = body.querySelector("#resolveNote").value.trim();
    changeReportStatus(reportId, "Resolved", currentUser, note || "Work completed");
    closeModal();
    toast("Great work! " + reportId + " is resolved.", "success");
    refreshCurrentView();
  });
}

/* ---------------------------------------------------------------------
   Dashboard
   --------------------------------------------------------------------- */

// Counts for this officer's work + a short list of what needs attention.
function renderDashboard() {
  const all = getMyWork();
  const count = function (s) { return all.filter(function (r) { return r.status === s; }).length; };
  $("officerWelcome").textContent = "Welcome, " + currentUser.name.split(" ")[0] + "!";
  $("officerScope").textContent = currentUser.department + " · " + currentUser.city + ". You only see reports assigned to you.";
  $("officerStats").innerHTML =
    statCard("assigned", "inbox", count("Assigned"), "New requests") +
    statCard("in-progress", "play", count("In Progress"), "In progress") +
    statCard("resolved", "check", count("Resolved"), "Resolved") +
    statCard("total", "list", all.length, "Total assigned to me");
  const open = all.filter(function (r) { return r.status === "Assigned" || r.status === "In Progress"; });
  $("attentionList").innerHTML = open.length ? open.slice(0, 6).map(reportRow).join("") : emptyState("Nothing waiting", "New requests from the admin will show up here.");
  bindOpenButtons($("attentionList"), openOfficerReport);
}

/* ---------------------------------------------------------------------
   New Requests (grouped by category, newest first)
   --------------------------------------------------------------------- */

// Draw the new requests, one group per category.
function renderNewRequests() {
  const list = getMyWork("Assigned");
  if (!list.length) { $("newList").innerHTML = '<div class="card">' + emptyState("No new requests", "When the admin assigns you a report it will appear here.") + "</div>"; return; }

  const groups = {};
  list.forEach(function (r) { (groups[r.category] = groups[r.category] || []).push(r); });
  $("newList").innerHTML = Object.keys(groups).sort().map(function (category) {
    return '<h3 class="group-title">' + escapeHTML(category) + ' <span class="chip">' + groups[category].length + "</span></h3>" +
      '<div class="report-grid">' + groups[category].map(function (r) {
        return reportCard(r, {
          footer: '<button class="btn btn-success btn-sm" data-accept="' + r.id + '">' + icon("play", 15) + "Accept</button>" +
            '<button class="btn btn-danger-ghost btn-sm" data-reject="' + r.id + '">' + icon("x", 15) + "Reject</button>"
        });
      }).join("") + "</div>";
  }).join("");
  bindOpenButtons($("newList"), openOfficerReport);
  bindWorkButtons($("newList"));
}

/* ---------------------------------------------------------------------
   In Progress
   --------------------------------------------------------------------- */

// Draw jobs in progress, each with an update box, photo upload and Resolve button.
function renderInProgress() {
  const list = getMyWork("In Progress");
  if (!list.length) { $("progressList").innerHTML = '<div class="card">' + emptyState("Nothing in progress", "Accept a new request to start working on it.") + "</div>"; return; }

  $("progressList").innerHTML = list.map(function (r) {
    const citizen = getUserById(r.reportedBy);
    const last = r.comments.slice(-1)[0];
    return '<article class="my-report">' +
      '<img src="' + escapeHTML(r.afterImage || r.image) + '" alt="Photo: ' + escapeHTML(r.title) + '" loading="lazy">' +
      '<div class="my-report-body">' +
      '<div class="my-report-top"><div><h3><button class="link-title" data-open="' + r.id + '">' + escapeHTML(r.title) + "</button></h3>" +
      '<p class="muted small">' + escapeHTML(r.id + " · " + r.category + " · " + r.area) + "</p>" +
      '<p class="muted small">Citizen: ' + escapeHTML(citizen ? citizen.name + " · " + (citizen.phone || "") : "-") + "</p></div>" + statusBadge(r.status) + "</div>" +
      (last ? '<div class="latest-update"><strong>Last comment · ' + escapeHTML(last.name) + " · " + timeAgo(last.createdAt) + "</strong>" + escapeHTML(last.text) + "</div>" : "") +
      '<form class="comment-form" data-update="' + r.id + '"><label class="sr-only" for="upd-' + r.id + '">Public update</label>' +
      '<textarea id="upd-' + r.id + '" rows="2" maxlength="500" placeholder="Post a public update for the citizen and admin..."></textarea>' +
      '<button class="btn btn-dark btn-sm" type="submit">' + icon("send", 15) + "Post</button></form>" +
      '<div class="action-row">' +
      '<label class="btn btn-ghost btn-sm" style="position:relative">' + icon("camera", 15) + (r.afterImage ? "Replace after photo" : "Upload after-work photo") +
      '<input type="file" accept="image/*" data-after="' + r.id + '" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>' +
      (r.afterImage ? '<span class="chip chip-support">' + icon("check", 14) + "After photo added</span>" : "") +
      '<button class="btn btn-success btn-sm" data-resolve="' + r.id + '" style="margin-left:auto">' + icon("check", 15) + "Mark resolved</button>" +
      "</div></div></article>";
  }).join("");

  bindOpenButtons($("progressList"), openOfficerReport);
  bindWorkButtons($("progressList"));

  // Post a public update.
  $("progressList").querySelectorAll("[data-update]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const text = form.querySelector("textarea").value.trim();
      if (!text) { toast("Please write an update first.", "error"); return; }
      addComment(form.getAttribute("data-update"), currentUser, text);
      toast("Update posted. The citizen has been notified.", "success");
      renderInProgress();
    });
  });

  // Upload the after-work photo (compressed before saving).
  $("progressList").querySelectorAll("[data-after]").forEach(function (input) {
    input.addEventListener("change", async function () {
      if (!input.files[0]) return;
      try {
        const prepared = await prepareUploadedImage(input.files[0]);
        setAfterImage(input.getAttribute("data-after"), prepared.image, currentUser);
        toast("After-work photo saved.", "success");
      } catch (err) { toast(err.message, "error"); }
      renderInProgress();
    });
  });
}

/* ---------------------------------------------------------------------
   Resolved
   --------------------------------------------------------------------- */

// Finished jobs for reference (newest finished first).
function renderResolved() {
  const list = getMyWork("Resolved").sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); });
  $("resolvedList").innerHTML = list.length ? list.map(function (r) { return reportCard(Object.assign({}, r, { image: r.afterImage || r.image })); }).join("")
    : '<div class="card" style="grid-column:1/-1">' + emptyState("No resolved jobs yet") + "</div>";
  bindOpenButtons($("resolvedList"), openOfficerReport);
}

/* ---------------------------------------------------------------------
   Message Admin
   --------------------------------------------------------------------- */

// Simple message thread with the admin.
function renderMessages() {
  markThreadRead(currentUser.id, "officer");
  const thread = getThread(currentUser.id);
  $("officerChat").innerHTML = '<div class="chat-head"><strong>City Admin</strong><span class="muted small">Ask for help, report problems or share progress</span></div>' +
    '<div class="chat-messages" id="chatMessages">' + (thread.length ? thread.map(function (m) {
      return '<div class="bubble' + (m.fromRole === "officer" ? " mine" : "") + '">' + escapeHTML(m.text) + '<span class="meta">' + escapeHTML(m.fromName) + " · " + formatDateTime(m.createdAt) + "</span></div>";
    }).join("") : emptyState("No messages yet", "Send your first message to the admin.")) + "</div>" +
    '<form class="chat-form" id="chatForm"><label class="sr-only" for="chatText">Message</label><textarea id="chatText" rows="2" maxlength="1000" placeholder="Write a message... (Enter to send, Shift+Enter for new line)"></textarea>' +
    '<button class="btn btn-primary" type="submit">' + icon("send", 16) + "Send</button></form>";
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;

  const send = function () {
    const text = $("chatText").value.trim();
    if (!text) return;
    try { sendMessage(currentUser.id, currentUser, text); } catch (err) { toast(err.message, "error"); return; }
    renderMessages();
    $("chatText").focus();
  };
  $("chatForm").addEventListener("submit", function (e) { e.preventDefault(); send(); });
  $("chatText").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
  if (portal) portal.refreshBadges();
}

/* ---------------------------------------------------------------------
   Start the portal
   --------------------------------------------------------------------- */

const views = {
  "dashboard": renderDashboard,
  "new": renderNewRequests,
  "progress": renderInProgress,
  "resolved": renderResolved,
  "messages": renderMessages
};

if (currentUser) {
  portal = setupPortal({
    user: currentUser,
    views: views,
    defaultView: "dashboard",
    badges: function () {
      return {
        new: getMyWork("Assigned").length,
        progress: getMyWork("In Progress").length,
        messages: countUnreadMessages("officer", currentUser.id)
      };
    },
    onNotification: function (n) {
      if (n.view === "messages") portal.show("messages");
      else if (n.reportId) {
        const r = getReportById(n.reportId);
        if (r && r.assignedOfficer === currentUser.id) openOfficerReport(n.reportId);
        else portal.show("dashboard");
      }
    }
  });
}
