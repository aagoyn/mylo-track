import { DASHBOARD_CSS, escapeHtml, navHeader, faviconLink, svgIcon, svgIconLabel, bottomNavHtml } from "../../shared/dashboard-layout.js";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const CLOCK_OUT_AFTER_MS = 9 * 60 * 60 * 1000;

// CSS khusus halaman /hub/clocked (badge pill status, tombol Clock In/Out di-center, Duration
// nggak wrap 2 baris) - dipisah dari DASHBOARD_CSS karena cuma relevan di halaman ini.
const CLOCKED_PAGE_CSS = `
  .clocked-reminder-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .clocked-reminder-banner .card-label { display: flex; align-items: center; gap: 8px; }
  .clocked-action-row { margin: 12px auto 0; display: flex; justify-content: center; width: min(240px, 100%); }
  .clocked-action-row button { width: 100%; }
  .mode-pill {
    display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
    font-size: 12px; font-weight: 600; background: var(--accent-light); color: var(--accent-deep);
    white-space: nowrap;
  }
  .mode-pill .svg-icon { width: 13px; height: 13px; margin: 0; }
  .mode-pill.mode-wfh { background: var(--success-bg); color: var(--success-text); }
  .mode-pill.mode-off { background: var(--surface-hover); color: var(--text-muted); }
  .clocked-main-card { padding-top: 18px; padding-bottom: 18px; }
  .duration-cell { white-space: nowrap; font-size: 12.5px; font-variant-numeric: tabular-nums; }
`;

const MODE_ICON = { WFO: "building", WFH: "home", OFF: "umbrella" };
const MODE_LABEL = { WFO: "WFO", WFH: "WFH", OFF: "Off" };
const MODE_DESCRIPTION = { WFO: "Work from office", WFH: "Work from home", OFF: "Day off" };

// variasi wording buat countdown - biar nggak monoton, dipilih sekali per page load (server-side),
// sama pola-nya kayak GREETINGS di hub/router.js / budgetFlavorText di spending
const COUNTDOWN_PHRASES = [
  "You can go home in",
  "Freedom in",
  "Hang tight —",
  "Counting down:",
  "Almost there,",
  "Clocking out in",
];

function pickCountdownPhrase() {
  return COUNTDOWN_PHRASES[Math.floor(Math.random() * COUNTDOWN_PHRASES.length)];
}

// rotating wording buat ajakan clock-in/mark WFH/off, sama pola-nya kayak COUNTDOWN_PHRASES
const MODE_PHRASES = {
  WFO: ["Scheduled WFO today", "Ready to clock in?", "Off to the office?", "Time to punch in", "Let's get to work"],
  WFH: ["Working from home today?", "Comfy clothes, let's go", "WFH mode: on", "Home office, engage"],
  OFF: ["Enjoy your day off!", "No work today?", "Take it easy today", "Well-deserved break?"],
};

function pickModePhrase(mode) {
  const options = MODE_PHRASES[mode] || [];
  return options[Math.floor(Math.random() * options.length)] || "";
}

function todayDefaultMode() {
  const day = dayOfWeekWib();
  if ([1, 2, 4].includes(day)) return "WFO";
  if (day === 6 || day === 7) return "OFF";
  return "WFH";
}

const MODE_ACTION = { WFO: "/hub/clocked/clock-in", WFH: "/hub/clocked/mark-day", OFF: "/hub/clocked/mark-day" };
const MODE_BUTTON_LABEL = { WFO: "Clock In", WFH: "Mark WFH", OFF: "Mark Day Off" };

// Tombol besar utama, dipakai bareng di kartu Hub & halaman /hub/clocked (state "belum ada log").
function bigActionButtonHtml(mode, { stopPropagation = false } = {}) {
  const hidden = mode !== "WFO" ? `<input type="hidden" name="mode" value="${mode}">` : "";
  return `<form method="POST" action="${MODE_ACTION[mode]}" class="clocked-action-row" ${stopPropagation ? `onclick="event.stopPropagation()"` : ""}>
    ${hidden}
    <button type="submit" class="btn-primary btn-wide-short">${svgIconLabel(MODE_ICON[mode], MODE_BUTTON_LABEL[mode])}</button>
  </form>`;
}

function toWibTime(isoString) {
  const wib = new Date(new Date(isoString).getTime() + WIB_OFFSET_MS);
  return wib.toISOString().slice(11, 16);
}

function toWibDateLabel(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function formatDuration(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}

// Format ringkas buat tabel HISTORY (tanpa detik) - biar kolom Duration selalu muat 1 baris,
// nggak kepotong jadi "9h 4m / 29s" kayak formatDuration() yang nyertain detik.
function formatDurationShort(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

// dayOfWeekWib: Senin=1 ... Minggu=7 (konsisten sama convention di fitur lain)
function dayOfWeekWib() {
  const wib = new Date(Date.now() + WIB_OFFSET_MS);
  return wib.getUTCDay() || 7;
}

function modeIconLabel(mode) {
  return `<span class="mode-pill mode-${String(mode).toLowerCase()}">${svgIcon(MODE_ICON[mode] || MODE_ICON.WFO, { size: 13 })}${MODE_LABEL[mode] || mode}</span>`;
}

function countdownScript(elId, btnId, targetMs) {
  return `<script>
    (function () {
      const el = document.getElementById(${JSON.stringify(elId)});
      const btn = ${btnId ? `document.getElementById(${JSON.stringify(btnId)})` : "null"};
      if (!el) return;
      const target = ${targetMs};
      function tick() {
        const diff = target - Date.now();
        if (diff <= 0) {
          el.textContent = "Ready to go home! 🎉";
          if (btn) btn.disabled = false;
          return false;
        }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        el.textContent = h + "h " + m + "m " + s + "s";
        return true;
      }
      if (tick()) {
        const interval = setInterval(function () { if (!tick()) clearInterval(interval); }, 1000);
      }
    })();
  </script>`;
}

// ---------- Hub card: ringkas & interaktif (1 tombol default sesuai hari), TAPI kartu-nya
// sendiri bukan link kayak Calories/Spending - persis behavior awal. ----------

export function clockedHubCardHtml(todayLog) {
  if (!todayLog) {
    const mode = todayDefaultMode();
    return {
      html: `<div class="card-sub">${pickModePhrase(mode)}</div>
             ${bigActionButtonHtml(mode, { stopPropagation: true })}`,
      script: "",
    };
  }

  if (todayLog.work_mode !== "WFO") {
    const mode = todayLog.work_mode;
    return {
      html: `<div class="card-value">${MODE_LABEL[mode] || mode} today</div>
             <div class="card-sub">${svgIconLabel(MODE_ICON[mode] || MODE_ICON.WFO, MODE_DESCRIPTION[mode] || "")}</div>`,
      script: "",
    };
  }

  if (todayLog.clock_out_at) {
    const durationMs = new Date(todayLog.clock_out_at) - new Date(todayLog.clock_in_at);
    return {
      html: `<div class="card-value">✅ ${formatDuration(durationMs)}</div>
             <div class="card-sub">${toWibTime(todayLog.clock_in_at)} → ${toWibTime(todayLog.clock_out_at)}</div>`,
      script: "",
    };
  }

  const targetMs = new Date(todayLog.clock_in_at).getTime() + CLOCK_OUT_AFTER_MS;
  const ready = Date.now() >= targetMs;
  return {
    html: `
      <div class="card-value" id="clocked-hub-countdown">${ready ? "Ready to go home! 🎉" : formatDuration(targetMs - Date.now())}</div>
      <div class="card-sub">In at ${toWibTime(todayLog.clock_in_at)}</div>
      <form method="POST" action="/hub/clocked/clock-out" style="margin-top:6px;" onclick="event.stopPropagation()">
        <button type="submit" class="btn-primary btn-wide-short" id="clocked-hub-out-btn" ${ready ? "" : "disabled"}>Clock Out</button>
      </form>`,
    script: countdownScript("clocked-hub-countdown", "clocked-hub-out-btn", targetMs),
  };
}

// ---------- Halaman /hub/clocked: status (dipercantik, di-center) + section override yang
// SELALU ada (Clock In/Mark WFH/Mark Day Off) biar bisa diganti kapan aja - mis. salah pencet
// WFO padahal maunya WFH, atau WFO dadakan pas defaultnya WFH/libur. ----------

function overrideButton(mode, action, label) {
  const hidden = mode !== "WFO" ? `<input type="hidden" name="mode" value="${mode}">` : "";
  return `<form method="POST" action="${action}" style="margin:0;">
    ${hidden}
    <button type="submit" class="btn-secondary btn-sm">${label}</button>
  </form>`;
}

// Cuma nampilin opsi yang BEDA dari excludeMode (mode hari ini yang lagi aktif, atau default
// hari ini kalau belum ada log sama sekali - biar nggak dobel sama tombol besar di atasnya).
// Kalau semua 3 opsi ditampilin termasuk yang lagi aktif (di-disable), user bisa nyangka
// tombolnya error/nggak ngerespon pas diklik.
function overrideSectionHtml(excludeMode, { label = "Change today to" } = {}) {
  const options = [
    { mode: "WFO", label: svgIconLabel(MODE_ICON.WFO, "WFO") },
    { mode: "WFH", label: svgIconLabel(MODE_ICON.WFH, "WFH") },
    { mode: "OFF", label: svgIconLabel(MODE_ICON.OFF, "Off") },
  ].filter((o) => o.mode !== excludeMode);

  if (!options.length) return "";

  return `
    <div class="card-sub" style="margin-top:14px; margin-bottom:6px; text-align:center;">${label}</div>
    <div class="button-row" style="justify-content:center; gap:8px;">
      ${options.map((o) => overrideButton(o.mode, MODE_ACTION[o.mode], o.label)).join("")}
    </div>`;
}

export function clockedFullCardHtml(todayLog) {
  let statusHtml;
  let script = "";

  if (!todayLog) {
    const mode = todayDefaultMode();
    statusHtml = `
      <div style="text-align:center;">
        <div class="card-sub" style="margin-bottom:2px;">${pickModePhrase(mode)}</div>
        ${bigActionButtonHtml(mode)}
      </div>`;
    return { html: statusHtml + overrideSectionHtml(mode, { label: "Or, log today as" }), script };
  } else if (todayLog.work_mode !== "WFO") {
    statusHtml = `<div class="card-value" style="text-align:center;">${modeIconLabel(todayLog.work_mode)} today</div>`;
  } else if (todayLog.clock_out_at) {
    const durationMs = new Date(todayLog.clock_out_at) - new Date(todayLog.clock_in_at);
    statusHtml = `
      <div style="text-align:center;">
        <div class="card-value">✅ ${formatDuration(durationMs)}</div>
        <div class="card-sub">${toWibTime(todayLog.clock_in_at)} → ${toWibTime(todayLog.clock_out_at)}</div>
      </div>`;
  } else {
    const targetMs = new Date(todayLog.clock_in_at).getTime() + CLOCK_OUT_AFTER_MS;
    const ready = Date.now() >= targetMs;
    statusHtml = `
      <div style="text-align:center;">
        ${ready ? "" : `<div class="card-sub" style="margin-bottom:2px;">${pickCountdownPhrase()}</div>`}
        <div class="card-value" id="clocked-countdown">${ready ? "Ready to go home! 🎉" : formatDuration(targetMs - Date.now())}</div>
        <div class="card-sub" style="margin-top:2px;">In at ${toWibTime(todayLog.clock_in_at)}</div>
        <form method="POST" action="/hub/clocked/clock-out" class="clocked-action-row">
          <button type="submit" class="btn-primary btn-wide-short" id="clocked-out-btn" ${ready ? "" : "disabled"}>Clock Out</button>
        </form>
      </div>`;
    script = countdownScript("clocked-countdown", "clocked-out-btn", targetMs);
  }

  return { html: statusHtml + overrideSectionHtml(todayLog?.work_mode), script };
}

function historyRowHtml(log) {
  const duration =
    log.clock_in_at && log.clock_out_at
      ? formatDurationShort(new Date(log.clock_out_at) - new Date(log.clock_in_at))
      : "—";
  return `<tr>
    <td class="nowrap">${toWibDateLabel(log.work_date)}</td>
    <td class="nowrap">${modeIconLabel(log.work_mode)}</td>
    <td class="nowrap">${log.clock_in_at ? toWibTime(log.clock_in_at) : "—"}</td>
    <td class="nowrap">${log.clock_out_at ? toWibTime(log.clock_out_at) : "—"}</td>
    <td class="duration-cell">${duration}</td>
  </tr>`;
}

export function renderClockedPage({ logs, flash, todayLog }) {
  const { html: cardHtml, script } = clockedFullCardHtml(todayLog);
  const historyRows = logs.length
    ? logs.map(historyRowHtml).join("")
    : `<tr><td colspan="5">No history yet.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Clocked!</title>
${faviconLink("/icons/clocked.png")}
<style>${DASHBOARD_CSS}</style>
<style>${CLOCKED_PAGE_CSS}</style>
</head>
<body>
  <div class="container">
    ${navHeader({ icon: "/icons/clocked.png", title: "Clocked!" })}

    ${flash ? `<div class="flash flash-${flash.type}">${escapeHtml(flash.text)}</div>` : ""}

    <div class="card glass-card clocked-reminder-banner" style="margin-bottom:12px;">
      <div>
        <div class="card-label">${svgIconLabel("bell", "Reminder Clock In/Out", { size: 15 })}</div>
        <div class="card-sub" id="push-status">Checking notification status...</div>
      </div>
      <button type="button" class="btn-secondary btn-sm" id="push-toggle-btn" disabled>...</button>
    </div>

    <div class="card glass-card clocked-main-card">${cardHtml}</div>

    <h2>History</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th>${svgIconLabel("calendar", "Date", { size: 13 })}</th><th>Mode</th><th>${svgIconLabel("arrowRight", "Clock In", { size: 13 })}</th><th>${svgIconLabel("arrowLeft", "Clock Out", { size: 13 })}</th><th>${svgIconLabel("clock", "Duration", { size: 13 })}</th></tr></thead>
        <tbody>${historyRows}</tbody>
      </table>
    </div>
  </div>
  ${bottomNavHtml("/hub/clocked")}
  ${script}
  ${pushToggleScript()}
</body>
</html>`;
}

// Tombol aktifin/matiin reminder push (Clock In pagi & Clock Out 9 jam). Subscription browser
// disimpan via /push/subscribe-/push/unsubscribe (lihat src/shared/push-router.js), reminder-nya
// sendiri dikirim dari server oleh src/shared/push-scheduler.js.
function pushToggleScript() {
  return `<script>
    (function () {
      function urlBase64ToUint8Array(base64String) {
        const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
        const rawData = atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
        return outputArray;
      }

      const statusEl = document.getElementById("push-status");
      const btn = document.getElementById("push-toggle-btn");

      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        statusEl.textContent = "This browser doesn't support push notifications.";
        return;
      }

      function render(subscribed) {
        statusEl.textContent = subscribed ? "Reminders are on for this device." : "Reminders are off on this device.";
        btn.textContent = subscribed ? "Turn off" : "Turn on";
      }

      navigator.serviceWorker.ready.then(function (reg) {
        let currentSub = null;
        reg.pushManager.getSubscription().then(function (sub) {
          currentSub = sub;
          render(!!sub);
          btn.disabled = false;
        });

        btn.addEventListener("click", function () {
          btn.disabled = true;
          if (currentSub) {
            const endpoint = currentSub.endpoint;
            currentSub.unsubscribe()
              .then(function () {
                return fetch("/push/unsubscribe", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ endpoint: endpoint }),
                });
              })
              .then(function () {
                currentSub = null;
                render(false);
                btn.disabled = false;
              });
            return;
          }

          if (Notification.permission === "denied") {
            statusEl.textContent = "Notifications are blocked. Tap the lock/settings icon next to the URL bar → Permissions → Notifications → Allow, then refresh.";
            btn.disabled = false;
            return;
          }

          navigator.serviceWorker.register("/sw.js")
            .then(function () {
              return Notification.requestPermission();
            })
            .then(function (permission) {
              if (permission === "denied") {
                statusEl.textContent = "Notifications are blocked. Tap the lock/settings icon next to the URL bar → Permissions → Notifications → Allow, then refresh.";
                btn.disabled = false;
                return Promise.reject(null);
              }
              if (permission !== "granted") throw new Error("Notification permission denied.");
              return fetch("/push/public-key").then(function (r) { return r.json(); });
            })
            .then(function (data) {
              // publicKey kosong berarti server belum disetel buat push (VAPID_PUBLIC_KEY/
              // VAPID_PRIVATE_KEY belum di-set di environment) - bedain dari "izin ditolak" biar
              // pesan errornya nggak nyesatin pas penyebabnya sebenarnya di server, bukan di HP.
              if (!data.publicKey) throw new Error("Server isn't configured for push notifications (missing VAPID key).");
              return reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(data.publicKey),
              });
            })
            .then(function (sub) {
              currentSub = sub;
              return fetch("/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(sub),
              });
            })
            .then(function () {
              render(true);
              btn.disabled = false;
            })
            .catch(function (err) {
              if (!err) return;
              console.error(err);
              statusEl.textContent = "Couldn't turn on reminders: " + err.message;
              btn.disabled = false;
            });
        });
      });
    })();
  </script>`;
}
