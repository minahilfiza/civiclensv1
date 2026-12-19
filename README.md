# CivicLens – Civic Issue Reporting System

A complete web app for reporting city problems (potholes, garbage, water leaks, broken street lights…) with **three linked portals**: Citizen, Admin and Officer.
Built with **plain HTML, CSS and JavaScript only**: no frameworks, no backend, no database server.

## How to open

1. Open the `cityfix` folder.
2. **Double-click `index.html`**. It opens in your browser. (Chrome or Edge recommended.)
3. Click any account in the **Demo logins** box, or type the details below.

> Optional: in VS Code you can right-click `index.html` → *Open with Live Server*.
> To put it online, upload the whole `cityfix` folder to any static host (GitHub Pages, Netlify, etc.).

## Demo logins

| Role    | Username   | Password      | Notes |
|---------|------------|---------------|-------|
| Admin   | `admin`    | `Admin@123`   | City admin |
| Officer | `officer1` | `Officer@123` | Roads & Infrastructure, Rawalpindi |
| Officer | `officer2` | `Officer@123` | Water & Sanitation, Islamabad |
| Citizen | `citizen1` | `User@123`    | Rawalpindi |
| Citizen | `citizen2` | `User@123`    | Lahore |

There are also `officer3` … `officer20` (password `Officer@123`) and `citizen3` … `citizen8` (password `User@123`). New citizens can create their own account on the login page.

### Demo data at a glance

- **34 reports** across all 5 cities (6–7 per city) in every status: Pending, Assigned, In Progress, Resolved and Rejected. Some have comments, supporters and before/after photos.
- **20 officers:** every city has one officer per department, and the busiest teams have two (Rawalpindi Roads, Islamabad Water, Lahore Water, Karachi Water, Peshawar Roads).
- **8 citizens** and several admin ↔ officer message threads, with unread messages for the admin.

### How assigning works

In a report's detail panel, the admin's officer list shows **every active officer**, in three groups:
1. **Best match:** same city and the department that handles the category (for example Water & Sanitation for Drainage).
2. **Same city, other department.**
3. **Other cities.**

Each name shows the officer's current number of open jobs, so the admin can balance the workload. Officers only ever see the reports assigned to them.

## How the portals connect

All three portals read and write the **same data in the browser's `localStorage`** through one file, `js/data.js`.
1. A citizen submits a report and it immediately appears in the Admin's **All Reports** as *Pending*.
2. The admin assigns an officer from the matching department and city, so the report appears in that officer's **New Requests**.
3. The officer accepts the job (*In Progress*), posts public updates, uploads an after-work photo and marks it *Resolved*.

Every status change is saved in the report's **history** (who, what, when). Each person involved gets a **notification** (bell badge). The citizen sees the officer's replies in **My Reports** and **Community**.

The login session is stored per browser **tab**. You can open three tabs and log in as citizen, admin and officer at the same time. A change in one tab shows up in the others automatically.

## Try the full flow (about 3 minutes)

1. **Tab 1:** log in as `citizen1` → *Report an Issue*. Fill the form, choose any photo, submit.
2. **Duplicate test:** in **Tab 2**, log in as `citizen2` and submit the **same photo with the same title** (capital letters don't matter). You will see: *"This issue was already reported. Your report has been added as support."* The supporter count goes up instead of a new report being created.
3. **Tab 2:** log out and log in as `admin` → *All Reports* → **View** the new report → *Assign officer*.
4. **Tab 3:** log in as the assigned officer (for a Roads report in Rawalpindi, that's `officer1`) → *New Requests* → **Accept**. Under *In Progress*, post an update, upload an after-work photo, then **Mark resolved**.
5. **Tab 1** (citizen): *My Reports* shows **Resolved**, the timeline, the officer's update and the before/after photos.

**Reset demo data** (link at the bottom of the login page) restores the original data at any time.

## Design & motion

- Custom CivicLens logo (`images/logo.svg`): a lens scanning the city skyline and spotting an issue (the orange pin), with an orange focus arc. It is also the favicon.
- Animated hero, numbers that count up when they come into view, cards that fade in on scroll, smooth scrolling for the menu links, and hover effects on buttons, cards and menus.
- All animations switch off automatically if the computer is set to "reduce motion".

## Features

- **Citizen:** dashboard counts, report form with photo preview (photos are compressed before saving), My Reports with progress bar + timeline + reply box, Community view by city with category/status filters and a one-vote *Support this issue* button, and a Profile page (edit details, change password).
- **Admin:** dashboard with summary cards and bar charts (per city / per category), All Reports with search and filters, a detail panel (assign/reassign, change status, reject with reason, delete, comment), Users (view reports, activate/deactivate), Officers (add/edit/remove with workload), Categories & Cities, Messages with officers, and CSV export.
- **Officer:** Dashboard, New Requests (grouped by category, newest first), In Progress, Resolved and Message Admin. Officers only see the reports assigned to them.
- **Statuses:** Pending → Assigned → In Progress → Resolved (or Rejected).

## File structure

```
cityfix/
  index.html      landing page + login / register
  citizen.html    citizen portal
  admin.html      admin portal
  officer.html    officer portal
  css/style.css   one shared stylesheet (responsive)
  js/data.js      localStorage helpers + seed data (the only data layer)
  js/auth.js      login, logout, register, session + role guard
  js/ui.js        shared UI helpers (modal, toast, report cards, menu, notifications)
  js/citizen.js   citizen portal logic
  js/admin.js     admin portal logic
  js/officer.js   officer portal logic
  images/         logo.svg (brand mark) + real photos used by the demo reports
```

## Notes

- Data lives only in this browser. Another browser or computer starts with fresh demo data.
- Passwords are stored as plain text because this is a classroom demo with no server. Do not reuse real passwords.
- Browser storage holds about 5 MB, enough for roughly 30–40 new photo reports.

## Photo credits

All report photos are from [Unsplash](https://unsplash.com) (free to use under the Unsplash License). `hero-city.jpg` is the project's original banner image.

| File | Photographer | Source |
|------|--------------|--------|
| pothole-murree-road.jpg | ACatInABox | https://unsplash.com/photos/g9gr38rDrlA |
| garbage-dumpster-raja-bazaar.jpg | Zoshua Colah | https://unsplash.com/photos/VBkp7dbBPc8 |
| cracked-road-saddar.jpg | Jens Aber | https://unsplash.com/photos/fClNK-MIz_E |
| tangled-wires-satellite-town.jpg | Charan S | https://unsplash.com/photos/Op-YUQxHWKE |
| broken-footpath-liaquat-bagh.jpg | Regi Munandar | https://unsplash.com/photos/LA5O8v4bJhw |
| pipe-leak-g9.jpg | Daan Mooij | https://unsplash.com/photos/91LGCVN5SAI |
| clogged-drain-f7.jpg | Matthew Larsen | https://unsplash.com/photos/zJ-PKNBSpto |
| broken-street-light-7th-avenue.jpg | sunny | https://unsplash.com/photos/HlHnnHROMyM |
| garbage-sitara-market.jpg | Isaac Berrocal | https://unsplash.com/photos/efsIn0ASmJY |
| garbage-heap-ferozepur-road.jpg | Harsh Khandelwal | https://unsplash.com/photos/MDLPAoAzadI |
| flooded-street-model-town.jpg | Aldward Castillo | https://unsplash.com/photos/DhM9aChufzU |
| water-leak-gulberg.jpg | Bino Grepolian | https://unsplash.com/photos/IlvLCz15WdM |
| loose-wires-anarkali.jpg | Bernd Dittrich | https://unsplash.com/photos/8dHGPxPKOB0 |
| street-light-clifton.jpg | Ömer Haktan Bulut | https://unsplash.com/photos/pE6RsurcKgo |
| wire-bundle-saddar-karachi.jpg | Frames For Your Heart | https://unsplash.com/photos/rWgPHUJ4L0E |
| blocked-drain-shahrah-e-faisal.jpg | Andrew Wang | https://unsplash.com/photos/HeOml9EZjA4 |
| garbage-plot-gulshan.jpg | Dhiyo Nugraha | https://unsplash.com/photos/9aHri7uKycA |
| damaged-road-gt-road.jpg | Zoshua Colah | https://unsplash.com/photos/MZgmNH6174Q |
| pipe-burst-hayatabad.jpg | Gowtham AGM | https://unsplash.com/photos/4FL8iqLdUP4 |
| drain-overflow-university-town.jpg | Ries Bosch | https://unsplash.com/photos/Q2R-rFzyoiY |
| broken-signal-khyber-road.jpg | Stepan | https://unsplash.com/photos/C0EhZt4p8x0 |
| after-road-resurfaced.jpg | Tolu Olarewaju | https://unsplash.com/photos/j1lLzoi7o1o |
| after-street-cleaned.jpg | Seri | https://unsplash.com/photos/Hj4SaKYI6dU |
| pothole-water-commercial-market.jpg | ACatInABox | https://unsplash.com/photos/mk4QsXmOoYU |
| flooded-road-saddar-rawalpindi.jpg | Aldward Castillo | https://unsplash.com/photos/Tf7ysdubEHE |
| flooded-street-gulshan.jpg | Hasan Mrad | https://unsplash.com/photos/G4Qwv8aBSzs |
| overloaded-pole-g11.jpg | Frames For Your Heart | https://unsplash.com/photos/ApihI32Wg2s |
| blocked-grate-dha.jpg | Ilya Semenov | https://unsplash.com/photos/CCjrm6A75GU |
| leaking-valve-ichhra.jpg | Malama Mushitu | https://unsplash.com/photos/5jJ4Nux6Ros |
| dumping-site-ring-road.jpg | Daniel Miksha | https://unsplash.com/photos/4pcYm_S9OlQ |
| road-hazard-blue-area.jpg | tammy higgins | https://unsplash.com/photos/ziFspZfKINs |
| damaged-manhole-johar-town.jpg | Zoshua Colah | https://unsplash.com/photos/XiJZ4r76Uik |
| garbage-bags-liberty.jpg | Maven Cost Segregation | https://unsplash.com/photos/EdhcKiep0i0 |
| trash-alley-kissa-khwani.jpg | Ricardo IV Tamayo | https://unsplash.com/photos/JIkfiJn9NV8 |
| sewage-foam-korangi.jpg | Murphy Stay | https://unsplash.com/photos/7RpZ7wkj3wo |
| exposed-wiring-bus-stop.jpg | Fabian Kleiser | https://unsplash.com/photos/CW0T7Rce2SA |
