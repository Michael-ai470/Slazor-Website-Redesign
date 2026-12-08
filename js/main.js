import { projects } from "./projects.js";

const $ = (s, el = document) => el.querySelector(s);
const pad = (n) => String(n).padStart(2, "0");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const body = document.body;

/* ---------- Visual (loaded lazily so the UI never waits on WebGL) ---------- */
let visual = null;
const pending = [];
const V = (fn) => (visual ? fn(visual) : pending.push(fn));
import("./visual.js")
  .then(({ createVisual }) => {
    visual = createVisual($("#scene"));
    if (!visual) throw new Error("no webgl");
    pending.splice(0).forEach((fn) => fn(visual));
  })
  .catch(() => body.classList.add("no-webgl"));

/* ---------- Entry gate: hold to enter ---------- */
const gate = $("#gate");
const mark = $("#gate-mark");
const dots = [];
(function buildMark() {
  // A dot-matrix hexagon with the S picked out a little brighter.
  const R = 56, step = 6.4;
  // The official mark's two strokes, centred and scaled into the hexagon.
  const MK = [[[45.08, 24.19], [38.58, 15.69], [22.78, 15.69], [14.32, 26.69], [22.78, 37.69], [34.38, 37.69]],
      [[16.28, 40.99], [22.78, 49.49], [38.58, 49.49], [47.04, 38.49], [38.58, 27.49], [26.98, 27.49]]]
    .map((line) => line.map(([x, y]) => [(x - 30.68) * 2.35, (y - 32.59) * 2.35]));
  const nearS = (x, y) => {
    for (const S of MK) for (let i = 0; i < S.length - 1; i++) {
      const [ax, ay] = S[i], [bx, by] = S[i + 1], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < 5.4) return true;
    }
    return false;
  };
  let html = "";
  for (let y = -R; y <= R; y += step * 0.866) {
    const row = Math.round((y + R) / (step * 0.866));
    for (let x = -R; x <= R; x += step) {
      const xx = x + (row % 2 ? step / 2 : 0);
      // inside a pointy-top hexagon of radius R
      if (Math.abs(xx) > R * 0.866 || Math.abs(xx) * 0.5 + Math.abs(y) * 0.866 > R * 0.866) continue;
      const s = nearS(xx, y);
      dots.push({ h: (R - y) / (2 * R), s });
      html += `<circle cx="${xx.toFixed(1)}" cy="${y.toFixed(1)}" r="${s ? 1.35 : 0.9}" fill="${s ? "rgba(233,238,240,.55)" : "rgba(233,238,240,.16)"}" />`;
    }
  }
  mark.innerHTML = html;
})();
const circles = [...mark.querySelectorAll("circle")];

let holding = false, progress = 0, entered = false, lastT = 0;
function paintGate() {
  circles.forEach((c, i) => {
    const d = dots[i], lit = d.h <= progress;
    c.setAttribute("fill", lit ? (d.s ? "#7ff5e8" : "rgba(31,181,168,.85)") : d.s ? "rgba(233,238,240,.55)" : "rgba(233,238,240,.16)");
  });
}
function gateLoop(t) {
  if (entered) return;
  const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
  lastT = t;
  progress = holding ? Math.min(1, progress + dt / 1.25) : Math.max(0, progress - dt * 1.8);
  paintGate();
  if (progress >= 1) { enterStudio(); return; }
  requestAnimationFrame(gateLoop);
}
function enterStudio() {
  if (entered) return;
  entered = true;
  gate.classList.add("is-done");
  body.classList.add("is-entering");
  body.classList.remove("is-gated");
  try { sessionStorage.setItem("slazor-entered", "1"); } catch {}
  V((v) => v.enter());
  setTimeout(() => body.classList.remove("is-entering"), 2600);
  setTimeout(() => gate.remove(), 1200);
}
const startHold = (e) => { if (!entered) { e?.preventDefault?.(); holding = true; } };
const endHold = () => { holding = false; };
gate.addEventListener("pointerdown", startHold);
addEventListener("pointerup", endHold);
addEventListener("pointercancel", endHold);
addEventListener("keydown", (e) => { if (!entered && (e.code === "Space" || e.key === "Enter")) { e.preventDefault(); holding = true; } });
addEventListener("keyup", (e) => { if (e.code === "Space" || e.key === "Enter") holding = false; });

let seen = false;
try { seen = sessionStorage.getItem("slazor-entered") === "1"; } catch {}
if (seen) enterStudio();
else requestAnimationFrame(gateLoop);

/* ---------- Index + ticks ---------- */
const indexList = $("#index-list");
const ticks = $("#ticks");
projects.forEach((p, i) => {
  const li = document.createElement("li");
  li.innerHTML = `<a href="#/work/${p.slug}" data-i="${i}">${p.name}</a>`;
  indexList.append(li);
  const t = document.createElement("button");
  t.type = "button";
  t.setAttribute("aria-label", `Show ${p.name}`);
  t.dataset.i = i;
  ticks.append(t);
});

indexList.addEventListener("pointerenter", (e) => {
  const a = e.target.closest?.("a");
  if (a && view === "work") showWork(+a.dataset.i);
}, true);
ticks.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) showWork(+b.dataset.i);
});

function syncRailHeight() {
  const r = $(".rail").getBoundingClientRect();
  document.documentElement.style.setProperty("--rail-h", `${Math.round(r.height)}px`);
}
addEventListener("resize", syncRailHeight);
document.fonts?.ready.then(syncRailHeight);
syncRailHeight();

/* ---------- State ---------- */
let view = "work";
let current = 0;

function setActive(i) {
  indexList.querySelectorAll("a").forEach((a) => a.classList.toggle("is-active", +a.dataset.i === i && view !== "about"));
  ticks.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", +b.dataset.i === i));
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("is-active", a.dataset.nav === (view === "about" ? "about" : "work")));
}

function setView(next) {
  view = next;
  body.dataset.view = next;
  $("#view-work").hidden = next !== "work";
  $("#view-about").hidden = next !== "about";
  $("#view-case").hidden = next !== "case";
  V((v) => v.setMode(next));
}

/* ---------- Work ---------- */
const label = $("#work-label");
const nameEl = $("#w-name");
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+";

function scramble(el, text) {
  if (reduce) { el.textContent = text; return; }
  const start = performance.now(), dur = 520;
  const tick = (now) => {
    const k = Math.min(1, (now - start) / dur), shown = Math.floor(k * text.length);
    let html = "";
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (i < shown || c === " ") html += c;
      else html += `<span class="scramble">${GLYPHS[(Math.random() * GLYPHS.length) | 0]}</span>`;
    }
    el.innerHTML = html;
    if (k < 1) requestAnimationFrame(tick);
    else el.textContent = text;
  };
  requestAnimationFrame(tick);
}

function showWork(i, first = false) {
  i = (i + projects.length) % projects.length;
  const changed = i !== current || first;
  current = i;
  const p = projects[i];
  setActive(i);
  $("#w-view").href = `#/work/${p.slug}`;
  V((v) => { v.setForm(p.shape); v.setColor(p.color); });
  if (!changed) return;

  const apply = () => {
    $("#w-cat").textContent = p.category;
    $("#w-year").textContent = p.year;
    label.classList.remove("is-leaving", "is-entering");
    void label.offsetWidth;
    label.classList.add("is-entering");
    scramble(nameEl, p.name);
  };
  if (first || reduce) apply();
  else { label.classList.add("is-leaving"); setTimeout(apply, 220); }
}

const step = (d) => showWork(current + d);
const blocked = () => !entered || body.classList.contains("modal-open");

let wheelAcc = 0, wheelLock = 0;
addEventListener("wheel", (e) => {
  if (view !== "work" || blocked()) return;
  const now = performance.now();
  if (now < wheelLock) return;
  wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) > 40) {
    step(wheelAcc > 0 ? 1 : -1);
    wheelAcc = 0;
    wheelLock = now + 900;
  }
}, { passive: true });

let touchY = null, touchX = null;
addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; touchX = e.touches[0].clientX; }, { passive: true });
addEventListener("touchend", (e) => {
  if (view !== "work" || touchY === null || blocked()) return;
  const dy = touchY - e.changedTouches[0].clientY, dx = touchX - e.changedTouches[0].clientX;
  const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
  if (Math.abs(d) > 45) step(d > 0 ? 1 : -1);
  touchY = null;
}, { passive: true });

addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeSheets(); return; }
  if (view !== "work" || blocked()) return;
  if (["ArrowDown", "ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); step(1); }
  if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
});

const viewLink = $("#w-view");
viewLink.addEventListener("pointerenter", () => { label.classList.add("is-hover"); V((v) => v.setHover(true)); });
viewLink.addEventListener("pointerleave", () => { label.classList.remove("is-hover"); V((v) => v.setHover(false)); });

/* Cursor readout, bottom edge */
const coords = $("#coords");
addEventListener("pointermove", (e) => {
  coords.textContent = `X ${(e.clientX / innerWidth).toFixed(3)} · Y ${(e.clientY / innerHeight).toFixed(3)}`;
}, { passive: true });

/* ---------- Case study ---------- */
const caseEl = $("#view-case");
let frameObserver;

function frameHTML(f, n, eager) {
  const cap = `<figcaption class="label"><span>${f.label}</span><span>${pad(n)}</span></figcaption>`;
  if (f.panel) {
    return `<figure class="frame is-in"><div class="frame-media frame-panel"><h3>${f.panel.title}</h3><ul>${f.panel.items.map((x) => `<li>${x}</li>`).join("")}</ul></div>${cap}</figure>`;
  }
  const cap1x = f.contain ? "" : ` style="max-width:${f.w}px"`;
  if (f.video) {
    return `<figure class="frame"${cap1x}><div class="frame-media"><video src="${f.video}" poster="${f.poster}" width="${f.w}" height="${f.h}" muted loop playsinline preload="metadata" aria-label="${f.label}"></video></div>${cap}</figure>`;
  }
  return `<figure class="frame"${cap1x}><div class="frame-media${f.contain ? " contain" : ""}"><img src="${f.src}" width="${f.w}" height="${f.h}" alt="${f.label}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /></div>${cap}</figure>`;
}

function showCase(p) {
  const i = projects.indexOf(p);
  current = i;
  setView("case");
  setActive(i);
  V((v) => { v.setForm(p.shape); v.setColor(p.color); v.setHover(false); });
  document.title = `${p.name} — Slazor`;

  const next = projects[(i + 1) % projects.length];
  const thumb = next.frames.find((f) => f.src && !f.contain) || next.frames.find((f) => f.poster) || next.frames.find((f) => f.src);
  const thumbSrc = thumb && (thumb.src || thumb.poster);

  caseEl.innerHTML = `
    <article class="case">
      <div class="case-info">
        <a class="back label" href="#/">← To index</a>
        <h1 class="case-title">${p.headline}</h1>
        <p class="case-body">${p.body}</p>
        ${p.stat ? `<p class="case-stat"><b>${p.stat[0]}</b><span>${p.stat[1]}</span></p>` : ""}
        <dl class="case-meta">
          <dt class="label">Client:</dt><dd>${p.client}</dd>
          <dt class="label">Role:</dt><dd>${p.role}</dd>
          ${p.lead ? `<dt class="label">Led by:</dt><dd>${p.lead}</dd>` : ""}
          <dt class="label">Year:</dt><dd>${p.year}</dd>
        </dl>
        <div class="case-tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
        ${p.link ? `<a class="case-link label" href="${p.link}" target="_blank" rel="noopener">Visit live ↗</a>` : ""}
      </div>
      <div class="case-frames${p.grid ? " is-grid" : ""}">
        ${p.frames.map((f, n) => frameHTML(f, n + 1, n === 0)).join("")}
        <div class="case-cta">
          <h2>Got a project like this in mind?</h2>
          <button type="button" class="tag" data-open="start">Start a project →</button>
        </div>
        <a class="next" href="#/work/${next.slug}">
          <p class="label">Next project</p>
          <h2>${next.name}</h2>
          ${thumbSrc ? `<div class="next-thumb" style="max-width:${Math.round(thumb.w / 2)}px"><img src="${thumbSrc}" width="${thumb.w}" height="${thumb.h}" alt="" loading="lazy" decoding="async" /></div>` : ""}
        </a>
      </div>
    </article>`;
  caseEl.scrollTop = 0;

  frameObserver?.disconnect();
  frameObserver = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const v = en.target.querySelector("video");
      if (en.isIntersecting) {
        en.target.classList.add("is-in");
        if (v && !reduce) v.play().catch(() => {});
      } else if (v) v.pause();
    });
  }, { root: caseEl, rootMargin: "0px 0px -8% 0px" });
  caseEl.querySelectorAll(".frame").forEach((f) => frameObserver.observe(f));
}

/* ---------- Router ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  closeSheets(false);
  if (h === "about") {
    setView("about");
    setActive(current);
    V((v) => { v.setForm("globe"); v.setColor("#1fb5a8"); v.setHover(false); });
    document.title = "About — Slazor";
    return;
  }
  const m = h.match(/^work\/([\w-]+)/);
  const p = m && projects.find((x) => x.slug === m[1]);
  if (p) { showCase(p); return; }
  const wasWork = view === "work";
  setView("work");
  document.title = "Slazor — Tech, design and speed";
  showWork(current, !wasWork || !nameEl.textContent);
}
addEventListener("hashchange", route);
route();

/* ---------- Sheets: Info + Start a project ---------- */
const infoBtn = $("#info-toggle");
const startBtn = $("#start-toggle");
const sheets = { info: $("#info-overlay"), start: $("#start-overlay") };
let lastFocus = null;

function openSheet(name) {
  Object.entries(sheets).forEach(([k, el]) => (el.hidden = k !== name));
  const el = sheets[name];
  el.scrollTop = 0;
  const inner = el.querySelector(".info-scroll");
  if (inner) inner.scrollTop = 0;
  body.classList.add("modal-open");
  body.classList.toggle("modal-light", name === "info");
  infoBtn.textContent = "Close";
  infoBtn.setAttribute("aria-expanded", String(name === "info"));
  startBtn.setAttribute("aria-expanded", String(name === "start"));
  if (name === "start") booking.reset();
  lastFocus = document.activeElement;
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

function closeSheets(restore = true) {
  if (!body.classList.contains("modal-open")) return;
  Object.values(sheets).forEach((el) => (el.hidden = true));
  body.classList.remove("modal-open", "modal-light");
  infoBtn.textContent = "Info";
  infoBtn.setAttribute("aria-expanded", "false");
  startBtn.setAttribute("aria-expanded", "false");
  if (restore) lastFocus?.focus?.({ preventScroll: true });
}

infoBtn.addEventListener("click", () => (body.classList.contains("modal-open") ? closeSheets() : openSheet("info")));
startBtn.addEventListener("click", () => (sheets.start.hidden ? openSheet("start") : closeSheets()));
document.addEventListener("click", (e) => {
  if (e.target.closest?.('[data-open="start"]')) openSheet("start");
  if (e.target.closest?.("[data-close]")) closeSheets();
});
// Clicking the dimmed area around the booking card closes it.
sheets.start.addEventListener("click", (e) => { if (e.target === sheets.start) closeSheets(); });

/* ---------- Booking: pick a day and time, then details ---------- */
const booking = (() => {
  const root = $("#booking");
  const tzSel = $("#bk-tz");
  const OPEN_UTC = { from: 9, to: 16 }; // 10:00–17:00 in Nigeria (WAT, UTC+1)
  const SLOT_MIN = 30, LEAD_HOURS = 3, DAYS_AHEAD = 28;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos";
  const zones = [...new Set([here, "Africa/Lagos", "Europe/London", "Europe/Berlin", "America/New_York", "America/Toronto", "Asia/Dubai"])];
  tzSel.innerHTML = zones.map((z) => `<option value="${z}">${z.replace(/_/g, " ")}</option>`).join("");
  let tz = here, fmt24 = true, slots = new Map(), viewY, viewM, picked = null, slot = null;

  const parts = (d, opts) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).formatToParts(d).map((p) => [p.type, p.value]));
  const keyOf = (d) => { const p = parts(d, { year: "numeric", month: "2-digit", day: "2-digit" }); return `${p.year}-${p.month}-${p.day}`; };
  const timeOf = (d) => new Intl.DateTimeFormat(fmt24 ? "en-GB" : "en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: !fmt24 }).format(d);

  function buildSlots() {
    slots = new Map();
    const now = Date.now(), earliest = now + LEAD_HOURS * 36e5;
    const start = new Date(); start.setUTCHours(0, 0, 0, 0);
    for (let d = 0; d <= DAYS_AHEAD; d++) {
      const day = new Date(start.getTime() + d * 864e5);
      const watDay = new Date(day.getTime() + 36e5).getUTCDay();
      if (watDay === 0 || watDay === 6) continue;
      for (let m = OPEN_UTC.from * 60; m < OPEN_UTC.to * 60; m += SLOT_MIN) {
        const t = new Date(day.getTime() + m * 6e4);
        if (t.getTime() < earliest) continue;
        const k = keyOf(t);
        if (!slots.has(k)) slots.set(k, []);
        slots.get(k).push(t);
      }
    }
  }

  function renderMonth() {
    const first = new Date(Date.UTC(viewY, viewM, 1));
    const days = new Date(Date.UTC(viewY, viewM + 1, 0)).getUTCDate();
    $("#bk-month").innerHTML = `${first.toLocaleString("en-US", { month: "long", timeZone: "UTC" })} <span>${viewY}</span>`;
    const todayKey = keyOf(new Date());
    let html = "";
    for (let i = 0; i < first.getUTCDay(); i++) html += `<span></span>`;
    for (let d = 1; d <= days; d++) {
      const k = `${viewY}-${pad(viewM + 1)}-${pad(d)}`, open = slots.has(k);
      html += `<button type="button" class="bk-day${open ? " is-open" : ""}${k === picked ? " is-picked" : ""}${k === todayKey ? " is-today" : ""}" data-k="${k}" ${open ? "" : "disabled"} aria-label="${k}${open ? "" : " unavailable"}">${d}</button>`;
    }
    // Like Cal: carry on into next month's first days to fill the grid.
    const used = first.getUTCDay() + days, nY = viewM === 11 ? viewY + 1 : viewY, nM = (viewM + 1) % 12;
    const monAbbr = new Date(Date.UTC(nY, nM, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
    for (let d = 1; d <= (used > 35 ? 42 : 35) - used; d++) {
      const k = `${nY}-${pad(nM + 1)}-${pad(d)}`, open = slots.has(k);
      html += `<button type="button" class="bk-day${open ? " is-open" : ""}${k === picked ? " is-picked" : ""}" data-k="${k}" ${open ? "" : "disabled"} aria-label="${k}${open ? "" : " unavailable"}">${d === 1 ? `<small>${monAbbr}</small>` : ""}${d}</button>`;
    }
    $("#bk-days").innerHTML = html;
    const keys = [...slots.keys()].sort(), last = keys[keys.length - 1] || "", firstKey = keys[0] || "";
    const ym = `${viewY}-${pad(viewM + 1)}`;
    $("#bk-prev").disabled = ym <= firstKey.slice(0, 7);
    $("#bk-next").disabled = ym >= last.slice(0, 7);
  }

  function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  function renderSlots() {
    const list = $("#bk-slot-list");
    if (!picked || !slots.has(picked)) { $("#bk-day-label").textContent = ""; list.innerHTML = `<p class="bk-empty">No open times this month. Try the next one.</p>`; return; }
    const [y, m, d] = picked.split("-").map(Number);
    const wd = new Date(Date.UTC(y, m - 1, d)).toLocaleString("en-US", { weekday: "short", timeZone: "UTC" });
    $("#bk-day-label").innerHTML = `${wd} <span>${ordinal(d)}</span>`;
    list.innerHTML = slots.get(picked).map((t, i) => `<button type="button" class="bk-slot" data-i="${i}">${timeOf(t)}</button>`).join("");
  }

  function pickFirstIn(y, m) {
    const ym = `${y}-${pad(m + 1)}`;
    picked = [...slots.keys()].sort().find((k) => k.startsWith(ym)) || null;
  }

  function reset() {
    root.dataset.step = "pick";
    $("#bk-when").hidden = true;
    $("#bk-error").textContent = "";
    buildSlots();
    const firstKey = [...slots.keys()].sort()[0];
    const [y, m] = (firstKey || keyOf(new Date())).split("-").map(Number);
    viewY = y; viewM = m - 1;
    picked = firstKey || null;
    renderMonth(); renderSlots();
  }

  $("#bk-days").addEventListener("click", (e) => {
    const b = e.target.closest(".bk-day.is-open");
    if (!b) return;
    picked = b.dataset.k;
    renderMonth(); renderSlots();
  });
  $("#bk-prev").addEventListener("click", () => { viewM--; if (viewM < 0) { viewM = 11; viewY--; } pickFirstIn(viewY, viewM); renderMonth(); renderSlots(); });
  $("#bk-next").addEventListener("click", () => { viewM++; if (viewM > 11) { viewM = 0; viewY++; } pickFirstIn(viewY, viewM); renderMonth(); renderSlots(); });
  root.querySelectorAll("[data-fmt]").forEach((b) => b.addEventListener("click", () => {
    fmt24 = b.dataset.fmt === "24";
    root.querySelectorAll("[data-fmt]").forEach((x) => x.classList.toggle("is-on", x === b));
    renderSlots();
  }));
  tzSel.addEventListener("change", () => { tz = tzSel.value; reset(); });

  const whenText = (t) => {
    const end = new Date(t.getTime() + SLOT_MIN * 6e4);
    const date = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(t);
    return { date, range: `${timeOf(t)} – ${timeOf(end)}` };
  };

  $("#bk-slot-list").addEventListener("click", (e) => {
    const b = e.target.closest(".bk-slot");
    if (!b) return;
    slot = slots.get(picked)[+b.dataset.i];
    const w = whenText(slot);
    $("#bk-when-text").innerHTML = `${w.date}<br />${w.range}`;
    $("#bk-when").hidden = false;
    root.dataset.step = "form";
    $("#bk-form").elements.name.focus();
  });
  $("#bk-back").addEventListener("click", () => { root.dataset.step = "pick"; $("#bk-when").hidden = true; });
  $("#bk-add-guests").addEventListener("click", (e) => { $("#bk-guests").hidden = false; e.currentTarget.hidden = true; $("#bk-form").elements.guests.focus(); });

  const ics = (t, f) => {
    const s = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const end = new Date(t.getTime() + SLOT_MIN * 6e4);
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Slazor//Booking//EN", "BEGIN:VEVENT",
      `UID:${Date.now()}@slazor.com`, `DTSTAMP:${s(new Date())}`, `DTSTART:${s(t)}`, `DTEND:${s(end)}`,
      "SUMMARY:Slazor project intro (pending confirmation)",
      `DESCRIPTION:Intro call with Slazor about: ${f.intro.replace(/\n/g, " ").slice(0, 300)}`,
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  };

  $("#bk-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget.elements, err = $("#bk-error");
    const data = { name: f.name.value.trim(), email: f.email.value.trim(), website: f.website.value.trim(), budget: f.budget.value, intro: f.intro.value.trim(), guests: f.guests.value.trim() };
    if (!data.name) { err.textContent = "Add your name so we know who we're meeting."; f.name.focus(); return; }
    if (!/^\S+@\S+\.\S+$/.test(data.email)) { err.textContent = "That email doesn't look right. Check it and try again."; f.email.focus(); return; }
    if (!data.budget) { err.textContent = "Pick a budget range, or choose \"Not sure yet\"."; f.budget.focus(); return; }
    if (!data.intro) { err.textContent = "Tell us a little about the project."; f.intro.focus(); return; }
    err.textContent = "";
    const w = whenText(slot);
    const when = `${w.date}, ${w.range} (${tz})`;
    const lines = [`Requested time: ${when}`, `Name: ${data.name}`, `Email: ${data.email}`, data.website && `Website: ${data.website}`, `Budget: ${data.budget}`, data.guests && `Guests: ${data.guests}`, "", data.intro].filter((x) => x !== "" && x != null && x !== false);

    // A booking endpoint can be set later (e.g. a form service); until then, email.
    const endpoint = window.SLAZOR_BOOKING_ENDPOINT;
    let sent = false;
    if (endpoint) {
      try { sent = (await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, start: slot.toISOString(), tz }) })).ok; } catch {}
    }
    if (!sent) location.href = `mailto:info@slazor.com?subject=${encodeURIComponent(`Intro call request — ${w.date}, ${timeOf(slot)} — ${data.name}`)}&body=${encodeURIComponent(lines.join("\n"))}`;

    $("#bk-ics").href = URL.createObjectURL(new Blob([ics(slot, data)], { type: "text/calendar" }));
    $("#bk-done-text").textContent = sent
      ? `We have your request for ${when}. We'll confirm by email with a Google Meet link.`
      : `Your email app has opened with the request for ${when}. Send it and we'll confirm with a Google Meet link.`;
    root.dataset.step = "done";
  });

  return { reset };
})();

/* ---------- About: copy email ---------- */
$("#copy-email").addEventListener("click", async (e) => {
  const note = $("#copy-note");
  try {
    await navigator.clipboard.writeText(e.currentTarget.dataset.copy);
    note.textContent = "Copied ✓";
  } catch {
    location.href = `mailto:${e.currentTarget.dataset.copy}`;
  }
  setTimeout(() => (note.textContent = "Click to copy"), 2000);
});

/* ---------- Clock (Nigeria, WAT) ---------- */
const clock = $("#clock-time");
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const tickClock = () => {
  clock.textContent = fmt.format(new Date());
  setTimeout(tickClock, 1000 - (Date.now() % 1000));
};
tickClock();

document.querySelectorAll(".year").forEach((el) => (el.textContent = new Date().getFullYear()));
