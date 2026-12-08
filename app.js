/* Кладовая — приложение. Данные хранятся на телефоне (IndexedDB) и, если войти, синхронизируются через Supabase. */
"use strict";
(function () {

/* ---------- утилиты ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));
function today() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
function addDays(iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function diffDays(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5); }
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS1 = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const WDF = ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"];
function fmtD(iso) { const d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MONTHS[d.getMonth()]; }
function wdIdx(iso) { return (new Date(iso + "T12:00:00").getDay() + 6) % 7; }
function plural(n, a, b, c) { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) ? b : c; }
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function avgNums(s) { const m = String(s || "").match(/\d+/g); if (!m) return 0; const n = m.map(Number).filter((x) => x > 20); if (!n.length) return 0; return Math.round(n.reduce((a, b) => a + b, 0) / n.length); }
function nowHM() { const d = new Date(); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); }
function mealByTime() { const h = new Date().getHours(); return h < 11 ? "b" : h < 16 ? "l" : h < 22 ? "d" : "s"; }

const ICON = {
  clock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  more: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  spark: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
  gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  pen: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  search: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  up: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  tick: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  chat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  plusS: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6A5646" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A7A69" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  timer: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
  camera: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8A7A69" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  storage: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 5v2M9 13v3"/></svg>',
  builder: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M9 7c0-1.5 1.5-1.5 1.5-3M14 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
  recipes: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h10a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/></svg>',
  diary: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6"/></svg>',
  today: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
  cook: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M9 7c0-1.5 1.5-1.5 1.5-3M14 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
  bowl: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M9 7c0-1.5 1.5-1.5 1.5-3M14 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
  shop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2 3h3l2.6 12h11.2L21 7H6"/></svg>'
};

/* ---------- состояние ---------- */
let S = null;
let ready = false;
const ui = {
  view: "cook", place: "fridge", storageZones: {}, onlySoon: false, exp: {}, sheet: null, scrolls: {},
  b: { mode: "stock", items: [], oil: 5, open: null, allHints: false },
  r: { filter: "all", q: "", open: null },
  dy: { date: today(), open: null },
  sh: { hideOpt: false, draft: "" },
  pm: { n: 3, rhythm: (function () { try { return localStorage.getItem("kl-rhythm") || "2"; } catch (e) { return "2"; } })(), meals: (function () { try { return localStorage.getItem("kl-meals") || "ld"; } catch (e) { return "ld"; } })(), busy: false, err: "", wish: "", open: false },
  chat: { msgs: [], busy: false, err: "", draft: "" }
};
function freshState() { return { v: 1, zones: clone(DEFAULT_ZONES), prods: [], recs: clone(SEED_RECIPES), diary: [], shop: [], udict: [] }; }

/* ---------- хранилище на телефоне ---------- */
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => { const r = indexedDB.open("kladovaya", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return dbp;
}
function idbGet(k) { return db().then((d) => new Promise((res, rej) => { const q = d.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); })).catch(() => { try { return JSON.parse(localStorage.getItem("kl:" + k)); } catch (e) { return null; } }); }
function idbPut(k, v) { return db().then((d) => new Promise((res, rej) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); })).catch(() => { try { localStorage.setItem("kl:" + k, JSON.stringify(v)); } catch (e) {} }); }
function commit(noRender) { try { dedupeShop(); } catch (e) {} S.updated = Date.now(); idbPut("state", S); scheduleSync(1500); if (!noRender) render(); }

/* ---------- справочник и продукты ---------- */
const STL = { fresh: "Свежее", soon: "2–3 дня", urgent: "Сегодня-завтра", unknown: "Срок не указан", no: "Нет дома" };
const zonesOf = (place) => S.zones.filter((z) => z.place === place).sort((a, b) => a.o - b.o);
const zoneById = (id) => S.zones.find((z) => z.id === id) || S.zones[0];
function zoneLabel(z) { if (!z) return ""; if (z.place === "pantry") return z.title; const pl = PLACES.find((p) => p.id === z.place); return pl.name + " · " + z.title.toLowerCase(); }
const prodById = (id) => S.prods.find((p) => p.id === id);
function pStatus(p) { if (!p.exp) return "unknown"; const d = diffDays(today(), p.exp); return d <= 1 ? "urgent" : d <= 3 ? "soon" : "fresh"; }
function expLabel(p) {
  if (!p.exp) return "не указан";
  const d = diffDays(today(), p.exp);
  if (d < 0) return "просрочено на " + -d + " " + plural(-d, "день", "дня", "дней");
  if (d === 0) return "сегодня"; if (d === 1) return "завтра";
  return "до " + fmtD(p.exp) + " · " + d + " " + plural(d, "день", "дня", "дней");
}
function isEmptyP(p) { return p.t === "count" ? (p.have || 0) <= 0 : p.t !== "can" && (p.l || 0) <= 0.02; }
function fmtQ(v, u) { v = Math.max(0, v || 0); if (v >= 1000 && (u === "г" || u === "мл")) return String(Math.round(v / 100) / 10).replace(".", ",") + (u === "г" ? " кг" : " л"); return Math.round(v) + " " + (u || "г"); }
function leftText(p) {
  const n = p.packs || 1;
  if (p.t === "count") return (p.have || 0) + " из " + (p.max || 0);
  if (p.t === "can") return n > 1 ? n + " " + plural(n, "банка", "банки", "банок") : "есть";
  let s = p.pk ? "≈ " + fmtQ((p.l || 0) * p.pk, p.u) + " из " + fmtQ(p.pk, p.u) : "≈ " + Math.round((p.l || 0) * 100) + "%";
  if (n > 1) s += " · ещё " + (n - 1) + " уп.";
  return s;
}
function isLow(p) { return p.t === "count" ? p.max > 1 && p.have / p.max <= 0.34 : p.t !== "can" && p.l <= 0.35; }
function matchesDict(p, id) { return p.d === id || (DICT[p.d] && DICT[p.d].ref === id); }
const STOPW = { "консе": 1, "свежи": 1, "замор": 1, "варен": 1, "очище": 1, "порци": 1, "готов": 1, "домаш": 1, "плотн": 1, "больш": 1, "мелки": 1, "крупн": 1, "сушен": 1, "кусоч": 1, "упако": 1, "пачка": 1, "банка": 1 };
function stems(s) { return String(s || "").toLowerCase().replace(/ё/g, "е").split(/[^a-zа-я0-9]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)).filter((w) => !STOPW[w]); }
function nameMatch(a, b) { const A = stems(a), B = stems(b); return A.length > 0 && A.some((x) => B.indexOf(x) >= 0); }
function hasProd(p, id) { const d = DICT[id]; return matchesDict(p, id) || (!p.d && d && nameMatch(p.name, d.n + " " + (d.syn || ""))); }
function ingStatus(i) {
  if (i.d && DICT[i.d]) { if (STAPLES[i.d]) return null; const st = stockOf(i.d); if (st !== "no") return st; }
  const p = S.prods.find((x) => !isEmptyP(x) && nameMatch(x.name, i.n));
  if (p) return pStatus(p) === "unknown" ? "yes" : pStatus(p);
  return i.d && DICT[i.d] && !i.opt ? "no" : null;
}
function stockOf(id) {
  const d = DICT[id]; if (!d) return "no";
  if (d.virtual) return d.needs.every((n) => stockOf(n) !== "no") ? "yes" : "no";
  const ps = S.prods.filter((p) => hasProd(p, id) && !isEmptyP(p));
  if (!ps.length) return "no";
  if (ps.some((p) => pStatus(p) === "urgent")) return "urgent";
  if (ps.some((p) => pStatus(p) === "soon")) return "soon";
  return "yes";
}
function prodFor(id) { return S.prods.filter((p) => hasProd(p, id) && !isEmptyP(p)).sort((a, b) => (a.exp || "9999") < (b.exp || "9999") ? -1 : 1)[0]; }
function learned(key) { return S.udict.find((u) => u.id === key); }
function dictDefaults(d) {
  const u = learned("ud:" + d.id) || {};
  return { t: u.t || d.t, z: u.z || d.z || "f1", c: d.c, cell: d.cell, n0: d.n0 || 1, s: d.s };
}
function makeProd(o) {
  try { remember(o.name, o.cat || (DICT[o.d] && DICT[o.d].cat)); } catch (e) {}
  const p = { id: uid(), name: o.name, d: o.d || null, t: o.t, c: o.c || "#C9B79A", cell: o.cell || "round", zone: o.zone, l: o.l == null ? 1 : o.l, have: o.have, max: o.max, exp: o.exp || null, added: today(), packs: Math.max(1, Math.round(o.packs || 1)), pk: o.pk || null, u: o.u || "г" };
  if (p.t === "count") { p.have = o.have == null ? 1 : o.have; p.max = Math.max(p.have, o.max || p.have); }
  return p;
}

/* ---------- рисунки тары ---------- */
const LN = "#4A4038";
function viz(t, c, l, have, max, cell, px) {
  if (t === "count") return countViz(c, have, max, cell, px > 60);
  l = l == null ? 0.5 : Math.max(0, Math.min(1, l));
  const R = { jar: [14, 51], bottle: [15, 51], carton: [19, 51], pot: [21, 48], tub: [19, 49], bag: [24, 47] };
  const r = R[t] || [14, 51], fh = Math.round((r[1] - r[0]) * l), fy = r[1] - fh, bw = Math.max(4, Math.round(46 * l));
  const s = 'stroke="' + LN + '" stroke-width="1.6"';
  const o = '<svg width="' + px + '" height="' + px + '" viewBox="0 0 56 56" aria-hidden="true">';
  switch (t) {
    case "bottle": return o + '<rect x="14" y="14" width="28" height="38" rx="8" fill="#fff" fill-opacity=".85"/><rect x="15" y="' + fy + '" width="26" height="' + fh + '" rx="6" fill="' + c + '"/><rect x="14" y="14" width="28" height="38" rx="8" fill="none" ' + s + '/><rect x="22" y="6" width="12" height="9" fill="#fff" ' + s + '/><rect x="21" y="2" width="14" height="6" rx="2" fill="#E99A6A" ' + s + '/><path d="M19 20v12" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/></svg>';
    case "carton": return o + '<path d="M14 18 L28 7 L42 18 Z" fill="#F3D58A" ' + s + ' stroke-linejoin="round"/><rect x="14" y="18" width="28" height="34" rx="2" fill="#fff"/><rect x="15" y="' + fy + '" width="26" height="' + fh + '" fill="' + c + '"/><rect x="14" y="18" width="28" height="34" rx="2" fill="none" ' + s + '/><rect x="30" y="8" width="7" height="5" rx="1" fill="#E99A6A" stroke="' + LN + '" stroke-width="1.3"/></svg>';
    case "pot": return o + '<rect x="2" y="25" width="8" height="6" rx="2" fill="#B9C3C8" ' + s + '/><rect x="46" y="25" width="8" height="6" rx="2" fill="#B9C3C8" ' + s + '/><rect x="8" y="20" width="40" height="29" rx="7" fill="#DDE5E8"/><rect x="9" y="' + fy + '" width="38" height="' + fh + '" rx="5" fill="' + c + '"/><rect x="8" y="20" width="40" height="29" rx="7" fill="none" ' + s + '/><path d="M6 17h44" stroke="' + LN + '" stroke-width="2" stroke-linecap="round"/><rect x="25" y="10" width="6" height="6" rx="2" fill="#B9C3C8" ' + s + '/></svg>';
    case "tub": return o + '<rect x="7" y="18" width="42" height="32" rx="10" fill="#fff" fill-opacity=".9"/><rect x="8" y="' + fy + '" width="40" height="' + fh + '" rx="8" fill="' + c + '"/><rect x="7" y="18" width="42" height="32" rx="10" fill="none" ' + s + '/><rect x="5" y="12" width="46" height="7" rx="3" fill="#A9D3E6" ' + s + '/></svg>';
    case "bag": return o + '<path d="M11 17 H45 L47 52 H9 Z" fill="#E9D2A8" ' + s + ' stroke-linejoin="round"/><rect x="12" y="9" width="32" height="9" rx="1.5" fill="#D6B67F" ' + s + '/><path d="M18 10v7M23 10v7M28 10v7M33 10v7M38 10v7" stroke="' + LN + '" stroke-width="1" opacity=".35"/><rect x="17" y="24" width="22" height="23" rx="4" fill="#fff"/><rect x="17" y="' + fy + '" width="22" height="' + fh + '" rx="3" fill="' + c + '"/><rect x="17" y="24" width="22" height="23" rx="4" fill="none" stroke="' + LN + '" stroke-width="1.3"/></svg>';
    case "block": return o + '<rect x="5" y="20" width="46" height="22" rx="4" fill="none" stroke="' + LN + '" stroke-width="1.3" stroke-dasharray="3 3" opacity=".45"/><rect x="5" y="20" width="' + bw + '" height="22" rx="4" fill="' + c + '" ' + s + '/><path d="M10 26h8" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/></svg>';
    case "can": return o + '<rect x="13" y="11" width="30" height="40" rx="4" fill="' + c + '" ' + s + '/><rect x="14" y="23" width="28" height="15" fill="#fff" fill-opacity=".75"/><path d="M13 23h30M13 38h30" stroke="' + LN + '" stroke-width="1.3"/><path d="M13 16h30" stroke="' + LN + '" stroke-width="1.3" opacity=".6"/></svg>';
    default: return o + '<rect x="12" y="13" width="32" height="39" rx="6" fill="#fff" fill-opacity=".85"/><rect x="13" y="' + fy + '" width="30" height="' + fh + '" rx="4" fill="' + c + '"/><rect x="12" y="13" width="32" height="39" rx="6" fill="none" ' + s + '/><rect x="14" y="6" width="28" height="8" rx="2.5" fill="#C9A372" ' + s + '/><path d="M17 19v12" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/></svg>';
  }
}
function countViz(c, have, max, cell, big) {
  const shapes = { egg: "width:11px;height:14px;border-radius:50% 50% 46% 46%/60% 60% 40% 40%", round: "width:14px;height:14px;border-radius:50%", stick: "width:9px;height:26px;border-radius:5px", tub: "width:15px;height:14px;border-radius:4px" };
  const sh = shapes[cell] || shapes.round;
  max = Math.max(1, Math.min(max || 1, 12)); have = Math.max(0, Math.min(have == null ? max : have, max));
  let h = '<span style="width:52px;height:52px;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:3px' + (big ? ";zoom:2" : "") + '">';
  for (let i = 0; i < max; i++) { const on = i < have; h += '<span style="' + sh + ";box-sizing:border-box;border:1.5px " + (on ? "solid" : "dashed") + " " + LN + ";background:" + (on ? c : "transparent") + ";opacity:" + (on ? 1 : 0.4) + '"></span>'; }
  return h + "</span>";
}
function pViz(p, px) { return viz(p.t, p.c, p.l, p.have, p.max, p.cell, px); }
function tileHTML(p, o) {
  o = o || {};
  const st = pStatus(p);
  return '<button class="tile' + (o.dim ? " dim" : "") + (o.sel ? " sel" : "") + '" data-a="' + (o.act || "prod") + '" data-id="' + esc(o.id || p.id) + '" aria-label="' + esc(p.name + ", " + (o.aria || STL[st])) + '">' +
    '<span style="width:52px;height:52px;display:flex;align-items:center;justify-content:center">' + pViz(p, 52) + "</span>" +
    '<span class="nm">' + esc(p.name) + "</span>" + ((p.packs || 1) > 1 && p.t !== "count" ? '<span class="pkb">×' + p.packs + "</span>" : "") + (o.noDot ? "" : '<span class="tdot st-' + st + '"></span>') + "</button>";
}

/* «тарелка» блюда: белая тарелка с 1–3 значками главных продуктов (вместо круговой диаграммы) */
function dishEmos(ings) {
  const out = [];
  (ings || []).forEach((i) => {
    if (out.length >= 3) return;
    const d = DICT[i.d]; if (i.d && STAPLES[i.d]) return;
    const e = foodEmo(i.n || (d && d.n) || "", d && d.cat);
    if (e === "🧂" || e === "🫗" || e === "🍽️" || out.indexOf(e) >= 0) return;
    out.push(e);
  });
  return out.length ? out : ["🍽️"];
}
function dishArt(ings, size, extra) {
  const em = dishEmos(ings), f = Math.round(size * (em.length === 1 ? 0.46 : em.length === 2 ? 0.34 : 0.3));
  const pos = em.length === 1 ? [[50, 50]] : em.length === 2 ? [[33, 52], [67, 48]] : [[50, 31], [30, 64], [70, 64]];
  return '<span aria-hidden="true" style="flex:none;position:relative;display:block;width:' + size + "px;height:" + size + 'px;border-radius:50%;background:radial-gradient(circle at 50% 45%,#fff 0 55%,#FBF6EE 56% 64%,#fff 65%);box-shadow:0 0 0 ' + Math.max(3, Math.round(size / 22)) + 'px #F3E8D8,0 3px 10px rgba(80,55,25,.14)">' +
    em.map((e, k) => '<span style="position:absolute;left:' + pos[k][0] + "%;top:" + pos[k][1] + "%;transform:translate(-50%,-50%);font-size:" + f + 'px;line-height:1">' + e + "</span>").join("") + (extra || "") + "</span>";
}
function plateBG(cols, size) {
  cols = cols.length ? cols : ["#F1E8DC"];
  const step = 360 / cols.length;
  const inner = Math.round(size * 0.22);
  return "width:" + size + "px;height:" + size + "px;background:radial-gradient(circle,#fff 0 " + inner + "px,transparent " + (inner + 1) + "px),conic-gradient(" + cols.map((c, k) => c + " " + Math.round(k * step) + "deg " + Math.round((k + 1) * step) + "deg").join(",") + ")";
}

/* ---------- общий вид ---------- */
const PILLS = ["#F6E3B0", "#D6EAF3", "#F5DCE3", "#DDEDD3", "#F6DFC8", "#E5DFF3", "#F4E8C4"];
const pill = (i, t) => '<span class="pill" style="background:' + PILLS[i % PILLS.length] + '">' + esc(t) + "</span>";
function cloudBtn() {
  if (!syncConfigured()) return "";
  const cls = syncState === "ok" ? " ok" : syncState === "error" ? " err" : "";
  const t = !SYN.uid ? "Вход" : syncState === "busy" ? "…" : syncState === "ok" ? "✓" : syncState === "offline" ? "офлайн" : syncState === "error" ? "!" : "";
  return '<button class="cloud' + cls + '" data-a="go" data-v="settings" aria-label="Синхронизация и настройки">☁︎ ' + t + "</button>";
}
function hdr(sub, title, right) { return '<div class="hdr"><div><p class="sub">' + sub + "</p><h1>" + title + '</h1></div><div class="hbtns">' + (right || "") + "</div></div>"; }
function navHTML() {
  const items = [["cook", "Меню", ICON.cal], ["chat", "Шеф", ICON.chat], ["home", "Дома", ICON.home], ["shop", "Покупки", ICON.shop]];
  const cur = ["chat", "home", "shop"].indexOf(ui.view) >= 0 ? ui.view : ui.view === "settings" ? "" : "cook";
  const nShop = S.shop.filter((x) => !x.done).length;
  return '<nav class="nav nav3" aria-label="Разделы">' + items.map((i) => '<button class="' + (cur === i[0] ? "on" : "") + '" data-a="go" data-v="' + i[0] + '"' + (cur === i[0] ? ' aria-current="page"' : "") + ">" + i[2] + "<span>" + i[1] + (i[0] === "shop" && nShop ? " · " + nShop : "") + "</span></button>").join("") + "</nav>";
}
function toast(msg) { const t = $("#toast"); t.innerHTML = '<div class="toast" role="status">' + esc(msg) + "</div>"; clearTimeout(toast.t); toast.t = setTimeout(() => { t.innerHTML = ""; }, 3800); }

/* ==================== ХРАНЕНИЕ ==================== */
function vStorage() {
  const place = ui.place;
  let h = hdr(cap(WDF[wdIdx(today())]) + ", " + fmtD(today()), "Хранение", '<button class="ibtn acc" data-a="add" aria-label="Добавить продукт">' + ICON.plus + "</button>");
  h += '<nav class="seg" aria-label="Места хранения">' + PLACES.map((p) => '<button class="' + (p.id === place ? "on" : "") + '" data-a="place" data-v="' + p.id + '" aria-pressed="' + (p.id === place) + '">' + p.name + "</button>").join("") + "</nav>";
  if (!S.prods.length) {
    h += '<div class="empty"><h3>Кладовая пока пустая</h3><p class="p">Нажми оранжевый «+», чтобы положить первый продукт: начни печатать название, а тара, полка и срок подставятся сами.</p><button class="btn" data-a="sample">Загрузить пример, чтобы посмотреть</button></div>';
  }
  const fridgeDoor = S.prods.filter((p) => { const z = zoneById(p.zone); return z && (z.place === "fridge" || z.place === "door"); });
  const soon = fridgeDoor.filter((p) => pStatus(p) === "soon" || pStatus(p) === "urgent");
  let dimOn = false;
  if ((place === "fridge" || place === "door") && soon.length) {
    dimOn = ui.onlySoon;
    h += '<button class="alert' + (ui.onlySoon ? " on" : "") + '" data-a="onlySoon" aria-pressed="' + ui.onlySoon + '"><span class="badge">' + soon.length + '</span><span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:800">Съесть в ближайшие дни</span><span class="ell small muted" style="display:block">' + esc(soon.map((p) => p.name).join(", ")) + '</span></span><span class="small" style="color:#B5562A;font-weight:800">' + (ui.onlySoon ? "Все" : "Показать") + "</span></button>";
  }
  if (place === "pantry") {
    const low = S.prods.filter((p) => zoneById(p.zone).place === "pantry" && isLow(p));
    if (low.length) h += '<div class="alert"><span class="badge" style="background:#E8A93A">' + low.length + '</span><span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:800">Заканчивается</span><span class="ell small muted" style="display:block">' + esc(low.map((p) => p.name).join(", ")) + "</span></span></div>";
  }
  const sel = ui.sheet && ui.sheet.type === "prod" ? ui.sheet.id : null;
  const zones = zonesOf(place);
  const savedZone = ui.storageZones[place];
  const activeZone = savedZone === "all" || zones.some((z) => z.id === savedZone) ? savedZone : (zones[0] && zones[0].id);
  h += '<div class="storage-layout"><nav class="storage-rail" aria-label="Полки и ящики"><button data-a="storageZone" data-id="all" aria-pressed="' + (activeZone === "all") + '">Все</button>';
  zones.forEach((z) => {
    const short = /^Полка\s+\d+$/i.test(z.title) ? z.title.replace(/^Полка\s+/i, "") : /^Ящик\s+\d+$/i.test(z.title) ? z.title.replace(/^Ящик\s+/i, "") : z.title === "0 °C Fresh" ? "0 °C" : z.title;
    h += '<button data-a="storageZone" data-id="' + z.id + '" aria-label="' + esc(z.title) + '" aria-pressed="' + (activeZone === z.id) + '">' + esc(short) + '</button>';
  });
  h += '</nav><div class="storage-content">';
  zones.forEach((z, i) => {
    if (activeZone !== "all" && activeZone !== z.id) return;
    const items = S.prods.filter((p) => p.zone === z.id);
    const key = z.id, exp = activeZone !== "all" || !!ui.exp[key], over = items.length > 8;
    const shown = over && !exp ? items.slice(0, 7) : items;
    h += '<section class="card" aria-label="' + esc(z.title) + '"><div class="between">' + pill(i + (place === "door" ? 2 : place === "freezer" ? 1 : place === "pantry" ? 3 : 0), z.title) +
      '<span class="row"><span class="small soft">' + (items.length ? items.length + " " + plural(items.length, "продукт", "продукта", "продуктов") : "") + '</span><button class="addbtn" data-a="add" data-z="' + z.id + '" aria-label="Добавить: ' + esc(z.title) + '">' + ICON.plusS + "</button></span></div>";
    if (items.length) {
      h += '<div class="grid4">' + shown.map((p) => tileHTML(p, { dim: dimOn && !(pStatus(p) === "soon" || pStatus(p) === "urgent"), sel: sel === p.id })).join("");
      if (over && activeZone === "all") h += '<button class="more" data-a="expZone" data-id="' + key + '" aria-expanded="' + exp + '">' + (exp ? "Свернуть" : "Ещё " + (items.length - shown.length)) + "</button>";
      h += "</div>";
    } else h += '<p class="p soft" style="margin:0">Пусто — нажми «+», чтобы положить продукт</p>';
    h += "</section>";
  });
  h += '</div></div><div class="legend">' + [["fresh", "Свежее"], ["soon", "2–3 дня"], ["urgent", "Сегодня-завтра"], ["unknown", "Срок не указан"]].map((x) => '<span><span class="ldot st-' + x[0] + '" style="' + (x[0] === "unknown" ? "border:1.5px solid #A89B8C" : "") + '"></span>' + x[1] + "</span>").join("") + "</div>";
  return h;
}

/* --- карточка продукта --- */
function shProd(sh) {
  const p = prodById(sh.id); if (!p) return "";
  const z = zoneById(p.zone), st = pStatus(p), d = DICT[p.d];
  let h = '<div class="row" style="gap:12px"><div style="flex:none;border-radius:20px;background:var(--bg);padding:4px">' + pViz(p, 104) + '</div><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px"><p class="small muted" style="margin:0;text-transform:uppercase;letter-spacing:.05em">' + esc(zoneLabel(z)) + "</p><h2>" + esc(p.name) + '</h2><span class="tag" style="background:var(--bg);display:inline-flex;align-items:center;gap:6px"><span class="ldot st-' + st + '" style="' + (st === "unknown" ? "border:1.5px solid #A89B8C" : "") + '"></span>' + STL[st] + "</span></div></div>";
  h += '<div class="kv"><div><p class="k">Осталось</p><p class="v">' + leftText(p) + '</p></div><div><p class="k">Срок</p><p class="v" style="font-size:14px">' + expLabel(p) + "</p></div></div>";
  if (p.t === "count") h += '<div class="stepper"><button data-a="pCount" data-v="-1" aria-label="Минус один">−</button><span>' + p.have + " из " + p.max + '</span><button class="plus" data-a="pCount" data-v="1" aria-label="Плюс один">+</button></div>';
  else if (p.t !== "can") h += '<div class="lv">' + [[0.1, "Почти нет"], [0.35, "Мало"], [0.6, "Половина"], [1, "Полная"]].map((o) => '<button class="' + (Math.abs((p.l || 0) - o[0]) < 0.13 ? "on" : "") + '" data-a="pLevel" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
  if (p.t !== "count") h += '<div class="row"><span style="flex:1;font-size:14px;font-weight:800">' + (p.t === "can" ? "Банок" : "Упаковок, считая открытую") + '</span><button class="chip" style="min-width:44px" data-a="pPacks" data-v="-1" aria-label="Меньше">−</button><span style="min-width:28px;text-align:center;font-size:16px;font-weight:800">' + (p.packs || 1) + '</span><button class="chip" style="min-width:44px;background:var(--yel);border-color:var(--yelb)" data-a="pPacks" data-v="1" aria-label="Больше">+</button></div>';
  h += '<label class="lbl">Годен до (нажми, чтобы выбрать дату в календаре)<input class="in" type="date" id="pExp" data-ch="pExp" value="' + (p.exp || "") + '"></label><div class="chips">' + [["3", "+3 дня"], ["7", "+неделя"], ["30", "+месяц"], ["", "Без срока"]].map((o) => '<button class="chip" data-a="pExpQuick" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
  if (p.d) {
    const recs = S.recs.filter((r) => r.ings.some((i) => i.d && (i.d === p.d || (DICT[p.d] && DICT[p.d].ref === i.d))));
    if (recs.length || (d && d.slot)) {
      h += '<div style="display:flex;flex-direction:column;gap:6px"><h3>Что приготовить</h3>' + recs.slice(0, 3).map((r) => '<button class="idea" data-a="openRec" data-id="' + r.id + '">' + esc(r.name) + ICON.chev + "</button>").join("");
      if (d && (d.slot || (d.ref && DICT[d.ref].slot))) h += '<button class="idea" style="background:#FDF3DC;border-color:#EBD49A;color:#4F4237" data-a="buildWith" data-v="' + (d.ref || d.id) + '">Собрать блюдо с этим' + ICON.chev + "</button>";
      h += "</div>";
    }
    if (d && d.note) h += '<p class="p muted" style="margin:0">' + esc(d.note) + "</p>";
  }
  if (!p.d || (p.d && !DICT[p.d])) h += '<div style="display:flex;flex-direction:column;gap:6px">' + linkHTML(p.name, null, "pLink") + "</div>";
  else if (p.d && DICT[p.d] && p.name !== DICT[p.d].n && !DICT[p.d].ref) h += '<p class="small muted" style="margin:0">Учитывается как «' + esc(DICT[p.d].n) + '» · <button class="chip" style="min-height:30px;padding:0 8px;font-size:12px" data-a="pLink" data-v="' + p.d + '">отвязать</button></p>';
  h += '<details><summary>Изменить название, место или тару ›</summary><div style="display:flex;flex-direction:column;gap:10px;padding-top:6px">';
  h += '<label class="lbl">Название<input class="in" id="pName" data-in="pName" value="' + esc(p.name) + '"></label>';
  if (p.t !== "count") h += '<div class="lbl">В одной целой упаковке</div><div class="row"><input class="in" style="width:120px" type="number" inputmode="decimal" id="pPk" data-ch="pPk" value="' + (p.pk || "") + '" placeholder="например 300">' + ["г", "мл", "шт"].map((x) => '<button class="chip' + ((p.u || "г") === x ? " on" : "") + '" data-a="pU" data-v="' + x + '">' + x + "</button>").join("") + "</div>";
  h += '<div class="lbl">Где лежит</div><div class="hscroll">' + S.zones.slice().sort((a, b) => PLACES.findIndex((x) => x.id === a.place) - PLACES.findIndex((x) => x.id === b.place) || a.o - b.o).map((zz) => '<button class="chip' + (zz.id === p.zone ? " on" : "") + '" data-a="pZone" data-v="' + zz.id + '">' + esc(zoneLabel(zz)) + "</button>").join("") + "</div>";
  h += '<div class="lbl">Тара</div><div class="hscroll">' + TARA.map((t) => '<div style="flex:none">' + tileHTML({ name: t[1], t: t[0], c: p.c, l: 0.7, have: 3, max: 4, cell: p.cell }, { act: "pTara", id: t[0], noDot: true, sel: p.t === t[0], aria: "тара" }) + "</div>").join("") + "</div></div></details>";
  const inShop = S.shop.some((x) => !x.done && (x.pid === p.id || (p.d && x.d === p.d)));
  h += '<div class="btns"><button class="btn' + (inShop ? " green" : "") + '" data-a="pShop">' + (inShop ? "В закупках ✓" : "В закупки") + '</button><button class="btn acc" data-a="pGone">Закончилось</button></div>';
  return h;
}

/* --- добавление продукта --- */
const SROK = [[3, "3 дня"], [5, "5 дней"], [7, "Неделя"], [14, "2 недели"], [30, "Месяц"], [0, "Без срока"]];
function dictSearch(q) {
  q = q.trim().toLowerCase();
  const all = DICT_LIST.filter((d) => !d.virtual);
  const custom = S.udict.filter((u) => u.id.indexOf("uc:") === 0).map((u) => ({ id: u.id, n: u.name, t: u.t, c: u.c, z: u.z, cell: u.cell, custom: true }));
  const pool = custom.concat(all);
  if (!q) return ["milk", "eggs", "tofu", "cucumber", "spinach", "chickpea", "pumpkin", "lemon"].map((id) => DICT[id]);
  return pool.filter((d) => { const n = (d.n + " " + (d.syn || "")).toLowerCase(); return n.indexOf(q) === 0 || n.indexOf(" " + q) >= 0 || (q.length >= 3 && n.indexOf(q) >= 0); }).slice(0, 7);
}
function linkGuesses(name, excl) {
  const out = [];
  stems(name).forEach((st) => DICT_LIST.forEach((d) => { if (d.virtual || out.indexOf(d.id) >= 0 || d.id === excl) return; if (stems(d.n + " " + (d.syn || "")).indexOf(st) >= 0) out.push(d.id); }));
  return out.slice(0, 6);
}
function linkHTML(name, cur, act, excl) {
  const g = linkGuesses(name, excl);
  let h = '<div class="lbl">Это то же, что… — тогда учту в рецептах, конструкторе и калориях</div><div class="chips">';
  h += g.map((id) => '<button class="chip' + (cur === id ? " on" : "") + '" data-a="' + act + '" data-v="' + id + '">' + esc(DICT[id].n) + "</button>").join("");
  if (aiOn()) h += '<button class="chip" style="background:#EEEAF6;border-color:#D8D0EC" data-a="aiProduct">' + (ui.sheet && ui.sheet.aiBusy ? "Распознаю…" : "Распознать с Шефом") + "</button>";
  if (!g.length && !aiOn()) h += '<span class="small soft">Похожих в справочнике нет — продукт сохранится как свой.</span>';
  h += "</div>";
  if (ui.sheet && ui.sheet.aiErr) h += '<p class="small" style="color:#C2452F;margin:0">' + esc(ui.sheet.aiErr) + "</p>";
  return h;
}
function addSuggHTML(sh) {
  const list = dictSearch(sh.q || "");
  let h = list.map((d) => { const df = d.custom ? d : dictDefaults(d); return '<button class="rcard" style="min-height:52px;padding:8px 12px" data-a="addPick" data-v="' + esc(d.id) + '"><span style="flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center">' + viz(df.t, d.c, 0.7, 3, 4, d.cell, 38) + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:800">' + esc(d.n) + '</span><span class="small muted">' + esc(TARA.find((t) => t[0] === df.t)[1] + " · " + zoneLabel(zoneById(df.z))) + "</span></span>" + ICON.chev + "</button>"; }).join("");
  const q = (sh.q || "").trim();
  if (q && !list.some((d) => d.n.toLowerCase() === q.toLowerCase())) h += '<button class="btn acc" style="min-height:48px" data-a="addCustom">' + ICON.plus + " Добавить «" + esc(q) + "»</button>";
  return h;
}
function shAdd(sh) {
  let h = '<div class="between"><h2>Новый продукт</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<label class="lbl">Что добавить<input class="in" id="addQ" data-in="addQ" type="text" autocomplete="off" placeholder="Начни печатать: молоко, тофу…" value="' + esc(sh.q || "") + '"></label>';
  if (!sh.pick) return h + (aiOn() ? '<label class="btn" style="background:#EEEAF6;border-color:#D8D0EC;cursor:pointer;gap:8px">' + ICON.camera + 'По фото: упаковка или целая полка<input type="file" accept="image/*" data-ch="photo" style="display:none"></label>' : "") + '<div id="addSugg" style="display:flex;flex-direction:column;gap:6px">' + addSuggHTML(sh) + "</div>";
  const d = sh.pick;
  const L = sh.link && DICT[sh.link] ? DICT[sh.link] : null;
  const prev = { name: d.n, t: sh.tara, c: d.c, l: sh.level, have: sh.have, max: sh.have, cell: d.cell || "round" };
  h += '<div class="row" style="gap:12px;padding:8px;border-radius:18px;background:var(--bg)"><div style="flex:none">' + pViz(prev, 96) + '</div><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><p style="margin:0;font-size:18px;font-weight:800">' + esc(d.n) + "</p>" + ((L || d).k ? '<p class="small muted" style="margin:0">≈ ' + (L || d).k + " ккал · " + (L || d).p + " г белка на 100 г" + ((L || d).slot === "base" ? " (готового)" : "") + "</p>" : "") + ((L || d).note ? '<p class="small muted" style="margin:0;font-weight:600">' + esc((L || d).note) + "</p>" : "") + (L ? '<p class="small" style="margin:0;color:#3E7A52">Связан с «' + esc(L.n) + '»</p>' : "") + "</div></div>";
  if (d.custom) h += linkHTML(d.n, sh.link, "addLink");
  h += '<div class="lbl">Тара — ' + (sh.tara === sh.taraDef ? "подобрана по справочнику" : "выбрана вручную, запомню") + '</div><div class="hscroll">' + TARA.map((t) => '<div style="flex:none">' + tileHTML({ name: t[1], t: t[0], c: d.c, l: 0.7, have: 3, max: 4, cell: d.cell || "round" }, { act: "addTara", id: t[0], noDot: true, sel: sh.tara === t[0], aria: "тара" }) + "</div>").join("") + "</div>";
  h += '<div class="lbl">Куда положить</div><div class="hscroll">' + S.zones.slice().sort((a, b) => PLACES.findIndex((x) => x.id === a.place) - PLACES.findIndex((x) => x.id === b.place) || a.o - b.o).map((z) => '<button class="chip' + (z.id === sh.zone ? " on" : "") + '" data-a="addZone" data-v="' + z.id + '">' + esc(zoneLabel(z)) + "</button>").join("") + "</div>";
  h += '<div class="lbl">' + (sh.tara === "count" ? "Сколько штук" : sh.tara === "can" ? "" : "Сколько в открытой (или единственной) упаковке") + "</div>";
  if (sh.tara === "count") h += '<div class="stepper"><button data-a="addCount" data-v="-1">−</button><span>' + sh.have + ' шт.</span><button class="plus" data-a="addCount" data-v="1">+</button></div>';
  else if (sh.tara !== "can") h += '<div class="lv">' + [[0.1, "Почти нет"], [0.35, "Мало"], [0.6, "Половина"], [1, "Полная"]].map((o) => '<button class="' + (Math.abs(sh.level - o[0]) < 0.13 ? "on" : "") + '" data-a="addLevel" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
  if (sh.tara !== "count") {
    h += '<div class="row"><span style="flex:1;font-size:14px;font-weight:800">' + (sh.tara === "can" ? "Сколько банок" : "Сколько упаковок") + '</span><button class="chip" style="min-width:44px" data-a="addPacks" data-v="-1" aria-label="Меньше">−</button><span style="min-width:28px;text-align:center;font-size:16px;font-weight:800">' + sh.packs + '</span><button class="chip" style="min-width:44px;background:var(--yel);border-color:var(--yelb)" data-a="addPacks" data-v="1" aria-label="Больше">+</button></div>';
    h += '<div class="lbl">В одной целой упаковке' + (sh.pkDef ? " — обычно " + fmtQ(sh.pkDef, sh.u) : "") + '</div><div class="row"><input class="in" style="width:120px" type="number" inputmode="decimal" id="addPk" data-in="addPk" value="' + (sh.pk || "") + '" placeholder="вес или объём">' + ["г", "мл", "шт"].map((x) => '<button class="chip' + (sh.u === x ? " on" : "") + '" data-a="addU" data-v="' + x + '">' + x + "</button>").join("") + "</div>";
  }
  h += '<div class="lbl">Годен до' + (sh.srokDef ? " — по справочнику хранится " + sh.srokDef + " " + plural(sh.srokDef, "день", "дня", "дней") : "") + '</div><input class="in" type="date" id="addExp" data-ch="addExp" value="' + (sh.exp || "") + '"><div class="chips">' + SROK.map((s) => '<button class="chip' + (sh.srok === s[0] ? " on" : "") + '" data-a="addSrok" data-v="' + s[0] + '">' + (s[0] ? "+" + s[1].toLowerCase() : s[1]) + "</button>").join("") + "</div>";
  h += '<button class="btn acc" data-a="addCommit">Положить · ' + esc(zoneLabel(zoneById(sh.zone)).toLowerCase()) + "</button>";
  return h;
}
function nearestSrok(s) { if (!s || s >= 999) return 0; let best = SROK[0][0]; SROK.forEach((x) => { if (x[0] && Math.abs(x[0] - s) < Math.abs(best - s)) best = x[0]; }); return s > 45 ? 30 : best; }

/* ==================== КОНСТРУКТОР ==================== */
const SLOTS = [["base", "Основа", "крупа или лапша"], ["greens", "Зелень", "свежая база"], ["protein", "Белок", "сытость"], ["veg", "Овощи", "тёплые и свежие"], ["crunch", "Хруст", "семечки и орехи"], ["sauce", "Соус", "связывает вкус"], ["accent", "Акцент", "кислинка и свежесть"]];
const STOCK_TAG = { yes: "есть", soon: "съесть за 2–3 дня", urgent: "пора доесть", no: "докупить" };
const STOCK_COL = { yes: "#6A5646", soon: "#B07A10", urgent: "#C2452F", no: "#B5562A" };
const IDEA_PRESETS = [
  { name: "Азиатский салат с собой и эдамаме", items: [["soba", 120], ["napa", 40], ["edamame", 80], ["cucumber", 80], ["carrot", 50], ["asianDr", 20], ["sesame", 5]] },
  { name: "Свёкла, чечевица, апельсин", items: [["lentilGreen", 120], ["rucola", 30], ["beet", 100], ["orange", 60], ["walnut", 15], ["mustardDr", 15]] },
  { name: "Боул с лососем и авокадо", items: [["rice", 120], ["napa", 30], ["salmon", 120], ["cucumber", 80], ["avocado", 50], ["soy", 10], ["lime", 10]] },
  { name: "Хрустящий баклажан с тофу и рисом", items: [["rice", 120], ["eggplant", 150], ["tofu", 120], ["greenonion", 5], ["soy", 10], ["sesame", 5]] }
];
function bAvail(id) { return ui.b.mode === "ideas" || stockOf(id) !== "no"; }
function bCalc() {
  const items = ui.b.items.filter((x) => DICT[x.d]);
  const has = {}; items.forEach((x) => { has[x.d] = true; });
  const tot = { k: 0, p: 0, f: 0, c: 0 }; const parts = [];
  items.forEach((x) => { const d = DICT[x.d], m = x.g / 100; const k = (d.k || 0) * m; tot.k += k; tot.p += (d.p || 0) * m; tot.f += (d.f || 0) * m; tot.c += (d.cb || 0) * m; parts.push({ d: x.d, k: k, g: x.g }); });
  tot.k += ui.b.oil * 9; tot.f += ui.b.oil;
  const T = { salt: 0, sour: 0, sweet: 0, umami: 0, fat: 0, crunch: 0 };
  items.forEach((x) => { const t = DICT[x.d].ts || {}; Object.keys(T).forEach((k) => { T[k] += t[k] || 0; }); });
  if (ui.b.oil) T.fat += 0.5;
  return { items: items, has: has, tot: tot, parts: parts, T: T };
}
function bSteps(C) {
  const nm = (id) => DICT[id].short || DICT[id].n.split(" ")[0].toLowerCase();
  const withG = (txt, x) => { const gq = x.d === "eggs" ? Math.max(1, Math.round(x.g / 50)) + " шт." : x.g + " г"; return txt.replace(/G3/g, Math.round(x.g / 3) + " г").replace(/G/g, gq); };
  const raw = [], groups = { greens: [], fresh: [], crunch: [] };
  C.items.forEach((x) => { const p = DICT[x.d].pr; if (!p) return; if (p[1]) { groups[p[1]].push(x); return; } if (p[2]) raw.push({ o: p[0], text: withG(p[2], x), device: p[3], tip: p[4], d: x.d }); });
  if (groups.greens.length) raw.push({ o: 4, text: "Промой и тщательно обсуши зелень: " + groups.greens.map((x) => nm(x.d) + " " + x.g + " г").join(", ") + ".", device: "", tip: "Мокрая зелень разбавит заправку и раскиснет — суши полотенцем." });
  if (groups.fresh.length) raw.push({ o: 4, text: "Нарежь свежие овощи: " + groups.fresh.map((x) => nm(x.d) + " " + x.g + " г").join(", ") + ".", device: "", tip: groups.fresh.some((x) => x.d === "cucumber" || x.d === "tomato") ? "Огурцы и томаты режь перед подачей — так не пустят сок." : "" });
  if (groups.crunch.length) raw.push({ o: 5, text: "Подсуши на сухой сковороде: " + groups.crunch.map((x) => nm(x.d) + " " + x.g + " г").join(", ") + ".", device: "Сковорода · 3–4 мин", tip: "Следи — семечки и орехи подгорают за секунды." });
  raw.sort((a, b) => a.o - b.o);
  const longest = raw.find((r) => r.o === 1);
  if (longest) raw.forEach((r) => { if ((r.o === 2 || r.o === 3) && !r.tip) r.tip = "Делай, пока в аэрогриле " + nm(longest.d) + "."; });
  if (C.items.length) raw.push({ o: 6, text: "Собери тарелку: зелень → основа → тёплые ингредиенты → свежие овощи → хруст" + (C.items.some((x) => DICT[x.d].slot === "sauce") ? " → соус." : "."), device: "", tip: "Тёплое клади на зелень прямо перед едой, а соус — в самом конце, чтобы ничего не размокло." });
  let mins = 10;
  raw.forEach((r) => { (r.device || "").replace(/(\d+)\s*мин/g, (m, v) => { if (+v + 8 > mins) mins = +v + 8; }); });
  if (longest) mins += 5;
  return { steps: raw, mins: Math.round(mins / 5) * 5 };
}
function bHints(C) {
  const hints = [];
  const H = (kind, title, text, opts) => hints.push({ kind: kind, title: title, text: text || "", opts: opts || [] });
  const has = C.has;
  const optOf = (ids) => ids.filter((id) => !has[id] && DICT[id] && bAvail(id)).slice(0, 3);
  FAVS.forEach((f) => { const n = f.set.filter((id) => has[id]).length; if (n >= 3) H("personal", "Похоже на твой фаворит — " + f.name, n >= 5 ? "Почти та же тарелка, что тебе очень понравилась." : "Совпадает " + n + " из " + f.set.length + " ингредиентов — такое сочетание уже работает."); });
  S.recs.filter((r) => r.rating === "love" && r.src === "конструктор").forEach((r) => { const ids = r.ings.map((i) => i.d).filter(Boolean); const n = ids.filter((id) => has[id]).length; if (ids.length && n >= Math.max(3, ids.length - 1)) H("personal", "Похоже на «" + r.name + "»", "Ты отметила его как «очень понравилось»."); });
  const urgentFree = Array.from(new Set(S.prods.filter((p) => pStatus(p) === "urgent" && !isEmptyP(p) && p.d).map((p) => (DICT[p.d] && DICT[p.d].ref) || p.d))).filter((id) => DICT[id] && DICT[id].slot && !has[id]);
  if (urgentFree.length) H("use", "Пора доесть: " + urgentFree.map((id) => DICT[id].n.toLowerCase()).join(", "), "Можно положить в эту тарелку.", urgentFree.slice(0, 3));
  if (C.items.length) {
    const pr = Math.round(C.tot.p);
    if (pr < 20) H("protein", "Белка ≈ " + pr + " г — маловато для сытного обеда", "Ориентир для основного приёма пищи — примерно 25–35 г.", optOf(["eggs", "tofu", "edamame", "lentilGreen", "chickpea", "trout", "cod", "feta"]));
    const n = (v) => Math.max(0, Math.min(1, v / 3));
    if (n(C.T.sour) < 0.34) H("balance", "Не хватает кислинки", "Кислота «будит» вкус и уравновешивает жирный соус и сладкие овощи.", optOf(["lemon", "lime", "pomegranate", "tomato", "orange"]));
    if (n(C.T.crunch) < 0.34) H("balance", "Всё мягкое — добавь хруст", "Контраст текстур делает салат «ресторанным»: мягкое + хрустящее.", optOf(["seeds", "sesame", "walnut", "cucumber", "napa"]));
    if (n(C.T.salt) < 0.2) H("balance", "Может быть пресно", "Посоли или добавь солёный соус.", optOf(["soy", "asianDr", "mustardDr", "feta"]));
    if (n(C.T.sweet) < 0.15) H("balance", "Капля сладости смягчит вкус", "Сладкие овощи балансируют горечь зелени и кислоту.", optOf(["pumpkin", "carrot", "corn", "beet"]));
    const sauceG = C.items.filter((x) => DICT[x.d].slot === "sauce").reduce((a, x) => a + x.g, 0);
    if (C.T.fat >= 4 && sauceG > 15) H("balance", "Много жирного: и соус, и семечки", "Можно оставить 10 г соуса и развести его водой с лимоном — вкус тот же, калорий меньше.");
  }
  const matched = PAIRS.filter((p) => has[p[0]] && has[p[1]]).slice(0, 3).map((p) => p[2]);
  if (matched.length) H("pair", "Удачные пары в тарелке", matched.join(". ") + ".");
  const fact = FACTS.find((f) => f[0].some((id) => has[id]) && f[1].some((id) => has[id]));
  if (fact) H("fact", "Любопытно", fact[2] + " Это интересный факт, а не строгое правило: «общие молекулы» объясняют не все удачные сочетания.");
  const prio = { personal: 0, use: 1, protein: 2, balance: 3, pair: 4, fact: 5 };
  return hints.sort((a, b) => prio[a.kind] - prio[b.kind]);
}
const HSTYLE = { personal: ["#F7E6EA", "#E9C6CF", "Твой опыт"], use: ["#FCEBDD", "#F0CDAF", "Остатки"], protein: ["#E6EFF5", "#C9DCE8", "Белок"], balance: ["#FDF3DC", "#EBD49A", "Баланс"], pair: ["#EEF5E8", "#D3E4C6", "Сочетание"], fact: ["#EEEAF6", "#D8D0EC", "Химия вкуса"] };
function stepsHTML(steps) {
  return steps.map((s, k) => '<div class="step"><span class="num">' + (k + 1) + '</span><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px"><p style="margin:0;font-size:14px;font-weight:600;line-height:1.45">' + esc(s.text) + "</p>" + (s.device ? '<span class="dev">' + ICON.timer + esc(s.device) + "</span>" : "") + (s.tip ? '<p class="tip">' + esc(s.tip) + "</p>" : "") + "</div></div>").join("");
}
function bPresets() {
  const fromRecs = S.recs.map((r) => ({ name: r.name, items: r.ings.filter((i) => i.d && i.g && DICT[i.d] && DICT[i.d].slot).map((i) => [i.d, i.g]) })).filter((p) => p.items.length >= 3);
  const all = fromRecs.concat(IDEA_PRESETS);
  return all.map((p) => ({ p: p, need: p.items.filter((x) => stockOf(x[0]) === "no").map((x) => x[0]) })).filter((x) => ui.b.mode === "stock" ? x.need.length === 0 : x.need.length > 0).slice(0, 6);
}
function vBuilder() {
  const C = bCalc();
  let h = hdr("Конструктор", "Собрать блюдо", "");
  h += '<nav class="seg" aria-label="Режим">' + [["stock", "Из того, что есть"], ["ideas", "Идеи + докупить"]].map((m) => '<button class="' + (ui.b.mode === m[0] ? "on" : "") + '" data-a="bMode" data-v="' + m[0] + '">' + m[1] + "</button>").join("") + "</nav>";
  // тарелка
  const gsum = C.parts.reduce((a, x) => a + Math.max(x.g, 12), 0); let acc = 0;
  const stops = C.parts.map((x) => { const a = acc / gsum * 360, b = (acc + Math.max(x.g, 12)) / gsum * 360; acc += Math.max(x.g, 12); return DICT[x.d].c + " " + a.toFixed(1) + "deg " + b.toFixed(1) + "deg"; });
  const top = C.parts.slice().sort((a, b) => b.k - a.k)[0];
  h += '<section class="card big" aria-label="Тарелка"><div class="row" style="gap:14px">' + dishArt(ui.b.items.map((i) => ({ d: i.d })), 124, '<span style="position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);white-space:nowrap;padding:3px 10px;border-radius:999px;background:#fff;border:1px solid var(--line);font-size:13px;font-weight:800">≈ ' + Math.round(C.tot.k / 5) * 5 + ' ккал</span>') + '' +
    '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px"><div><span style="font-size:26px;font-weight:800;color:#3E7A52">' + Math.round(C.tot.p) + '</span> <span style="font-size:13px;font-weight:800;color:#3E7A52">г белка</span></div><div class="small muted">Жиры ' + Math.round(C.tot.f) + " г · Углеводы " + Math.round(C.tot.c) + ' г</div><p class="small muted" style="margin:0;font-weight:600">' + (top ? "Больше всего калорий даёт " + esc(DICT[top.d].n.toLowerCase()) + ": ≈ " + Math.round(top.k) + " ккал" + (ui.b.oil ? ", масло — " + ui.b.oil * 9 : "") + "." : "Добавь продукты в слоты ниже.") + "</p></div></div>" +
    '<div class="row" style="flex-wrap:wrap"><span class="small">Масло для жарки</span>' + [0, 5, 10].map((v) => '<button class="chip' + (ui.b.oil === v ? " on" : "") + '" style="min-height:36px" data-a="bOil" data-v="' + v + '">' + v + " г</button>").join("") + '</div><p class="small soft" style="margin:0;font-weight:600">Цифры ориентировочные: по справочным значениям на 100 г.</p></section>';
  // подсказки
  const hints = [];
  if (hints.length) {
    const shown = ui.b.allHints ? hints : hints.slice(0, 2);
    h += '<section style="display:flex;flex-direction:column;gap:8px" aria-label="Подсказки"><h3 style="font-size:13px">Подсказки</h3>' + shown.map((x) => { const c = HSTYLE[x.kind]; return '<div class="hint" style="background:' + c[0] + ";border-color:" + c[1] + '"><span class="htag">' + c[2] + '</span><p style="margin:0;font-size:14px;font-weight:800;line-height:1.3">' + esc(x.title) + "</p>" + (x.text ? '<p class="p">' + esc(x.text) + "</p>" : "") + (x.opts.length ? '<div class="chips">' + x.opts.map((id) => '<button class="chip" style="min-height:36px;background:rgba(255,255,255,.85)" data-a="bAdd" data-v="' + id + '">+ ' + esc(DICT[id].n.split(" ")[0]) + "</button>").join("") + "</div>" : "") + "</div>"; }).join("");
    if (hints.length > 2) h += '<button class="btn ghost" style="align-self:flex-start" data-a="bHints">' + (ui.b.allHints ? "Свернуть подсказки" : "Ещё подсказки (" + (hints.length - 2) + ")") + "</button>";
    h += "</section>";
  }
  // слоты
  const order = { urgent: 0, soon: 1, yes: 2, no: 3 };
  SLOTS.forEach((s, si) => {
    const open = ui.b.open === s[0];
    const mine = C.items.filter((x) => DICT[x.d].slot === s[0]);
    h += '<section class="card" aria-label="' + s[1] + '"><div class="between"><div class="row" style="min-width:0">' + pill(si, s[1]) + '<span class="small muted ell" style="font-weight:600">' + s[2] + '</span></div><button class="chip' + (open ? " on" : "") + '" style="min-height:36px" data-a="bSlot" data-v="' + s[0] + '" aria-expanded="' + open + '">' + (open ? "Готово" : "+ Добавить") + "</button></div>";
    mine.forEach((x) => {
      const d = DICT[x.d], st = stockOf(x.d), stp = d.st || 10;
      h += '<div class="irow"><span class="sw" style="background:' + d.c + '"></span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><span class="ell" style="font-size:14px;font-weight:800">' + esc(d.n) + '</span><span class="ell small" style="color:' + STOCK_COL[st] + '">' + STOCK_TAG[st] + " · ≈ " + Math.round((d.k || 0) * x.g / 100) + " ккал · " + Math.round((d.p || 0) * x.g / 10) / 10 + ' г белка</span></span><button class="pm" data-a="bG" data-v="' + x.d + '" data-d="' + -stp + '" aria-label="Минус ' + stp + ' г">−</button><input class="g" id="g-' + x.d + '" type="number" inputmode="numeric" min="0" data-ch="bG" data-v="' + x.d + '" value="' + x.g + '" aria-label="Граммы: ' + esc(d.n) + '"><span class="small muted">г</span><button class="pm plus" data-a="bG" data-v="' + x.d + '" data-d="' + stp + '" aria-label="Плюс ' + stp + ' г">+</button><button class="x" data-a="bDel" data-v="' + x.d + '" aria-label="Убрать ' + esc(d.n) + '">' + ICON.x + "</button></div>";
    });
    if (!mine.length && !open) h += '<p class="p soft" style="margin:0">Пока пусто</p>';
    if (open) {
      const opts = DICT_LIST.filter((d) => d.slot === s[0] && !C.has[d.id] && bAvail(d.id)).sort((a, b) => order[stockOf(a.id)] - order[stockOf(b.id)]);
      h += '<div class="chips" style="padding-top:6px;border-top:1px dashed var(--line)">' + (opts.length ? opts.map((d) => { const st = stockOf(d.id); return '<button class="chip' + (st === "no" ? " dash" : "") + '" style="display:inline-flex;align-items:center;gap:6px" data-a="bAdd" data-v="' + d.id + '"><span class="ldot" style="background:' + d.c + '"></span>' + esc(d.n) + '<span class="small" style="color:' + STOCK_COL[st] + '">' + STOCK_TAG[st] + "</span></button>"; }).join("") : '<p class="p soft" style="margin:0">' + (ui.b.mode === "stock" ? "Дома больше ничего подходящего нет. Переключись на «Идеи», чтобы выбрать из всего." : "Больше вариантов нет.") + "</p>") + "</div>";
    }
    h += "</section>";
  });
  // рецепт
  const ST = bSteps(C);
  if (ST.steps.length) h += '<section style="display:flex;flex-direction:column;gap:8px" aria-label="Как приготовить"><div class="between"><h2 style="font-size:20px">Как приготовить</h2><span class="small muted">≈ ' + ST.mins + " мин</span></div>" + stepsHTML(ST.steps) + "</section>";
  const buy = C.items.filter((x) => stockOf(x.d) === "no");
  if (buy.length) {
    const allIn = buy.every((x) => S.shop.some((s) => !s.done && s.d === x.d));
    h += '<section class="card" style="background:#FCEBDD;border-color:#F0CDAF"><h3>Докупить для этого блюда</h3><p class="p">' + esc(buy.map((x) => DICT[x.d].n.toLowerCase() + " — " + x.g + " г").join(", ")) + '</p><button class="btn' + (allIn ? " green" : "") + '" data-a="bBuy">' + (allIn ? "В закупках ✓" : "Добавить в закупки") + "</button></section>";
  }
  if (C.items.length) h += '<button class="btn acc" data-a="bToMenu">Добавить в меню</button><div class="btns">' + recSaveBtn(builderToRes(), "bSave2") + '<button class="btn" data-a="bCook">Приготовила сейчас</button></div><button class="btn ghost" style="border:none" data-a="bClear">Начать заново — убрать всё из блюда</button>';
  return h;
}

/* ==================== РЕЦЕПТЫ ==================== */
const BADGE = { love: ["Очень понравилось", "#F7E6EA", "#8E2E45"], like: ["Нравится", "#EEF5E8", "#2F4A22"], meh: ["Не моё", "#EFEAE4", "#5E5249"], plan: ["В планах", "#E6EFF5", "#2F4250"], new: ["Новый", "#FDF3DC", "#6B4E12"], none: ["Ещё не оценила", "#F3EEE7", "#5E5249"] };
const badgeHTML = (r) => { const b = BADGE[r.rating || "none"] || BADGE.none; return '<span class="tag" style="background:' + b[1] + ";color:" + b[2] + '">' + b[0] + "</span>"; };
const STAPLES = { oil: 1, oliveoil: 1, sesameoil: 1, starch: 1, sugar: 1, flour: 1 };
const recMissing = (r) => r.ings.filter((i) => i.d && DICT[i.d] && !DICT[i.d].virtual && !STAPLES[i.d] && !i.opt && ingStatus(i) === "no");
const recCols = (r) => r.ings.filter((i) => i.d && DICT[i.d] && i.g).map((i) => DICT[i.d].c).slice(0, 6);
const recAir = (r) => (r.tags || []).indexOf("airfryer") >= 0 || r.steps.some((s) => /Аэрогриль/.test(s[1] || ""));
const RF = [["all", "Все"], ["fav", "Любимые"], ["light", "Лёгкий ужин"], ["protein", "Много белка"], ["airfryer", "Аэрогриль"], ["now", "Можно сейчас"]];
const RTEST = { all: () => true, fav: (r) => r.rating === "love" || r.rating === "like", light: (r) => (r.kmax || 999) <= 450, protein: (r) => (r.p || 0) >= 20, airfryer: recAir, now: (r) => recMissing(r).length === 0 };
function recListHTML() {
  const q = ui.r.q.trim().toLowerCase();
  const list = S.recs.filter((r) => RTEST[ui.r.filter](r) && (!q || (r.name + " " + r.ings.map((i) => i.n).join(" ")).toLowerCase().indexOf(q) >= 0));
  if (!list.length) return '<p class="p soft">Ничего не нашлось. Попробуй другой фильтр.</p>';
  return list.map((r) => { const m = recMissing(r); return '<button class="rcard" data-a="openRec" data-id="' + r.id + '">' + dishArt(r.ings, 60) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">' + badgeHTML(r) + '<span style="font-size:15px;font-weight:800;line-height:1.25">' + esc(r.name) + '</span><span class="small muted">' + r.time + " мин · " + esc(r.kcal) + " ккал · белок " + r.p + ' г</span><span class="small" style="color:' + (m.length ? "#B5562A" : "#3E7A52") + '">' + (m.length ? "Не хватает: " + esc(m.map((i) => (DICT[i.d].short || DICT[i.d].n.split(" ")[0]).toLowerCase()).join(", ")) : "Всё есть дома") + "</span></span></button>"; }).join("");
}
function vRecipes() {
  const r = S.recs.find((x) => x.id === ui.r.open);
  if (r) return vRecipe(r);
  let h = hdr("", "Мои рецепты", "");
  h += '<label class="row" style="min-height:46px;padding:0 14px;border-radius:14px;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)">' + ICON.search + '<input id="recQ" data-in="recQ" type="search" placeholder="Найти: тыква, тофу, суп…" aria-label="Поиск рецепта" value="' + esc(ui.r.q) + '" style="flex:1;min-width:0;border:none;outline:none;background:transparent;font-size:16px;font-weight:700"></label>';
  h += '<div class="hscroll">' + RF.map((f) => '<button class="chip' + (ui.r.filter === f[0] ? " on" : "") + '" data-a="recF" data-v="' + f[0] + '">' + f[1] + "</button>").join("") + "</div>";
  if (aiOn()) h += '<button class="btn" style="background:#EEEAF6;border-color:#D8D0EC" data-a="aiRec">Придумать рецепт с Шефом</button>';
  h += '<div id="recList" style="display:flex;flex-direction:column;gap:10px">' + recListHTML() + "</div>";
  return h;
}
function vRecipe(r) {
  const m = recMissing(r);
  let h = '<button class="btn" style="align-self:flex-start;min-height:40px;font-size:14px;gap:6px;padding:0 12px 0 8px" data-a="recBack">' + ICON.back + "Рецепты</button>";
  h += '<div class="row" style="gap:14px">' + dishArt(r.ings, 96) + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">' + badgeHTML(r) + "<h2>" + esc(r.name) + "</h2></div></div>";
  h += '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">' + [[r.time + " мин", "время"], [String(r.kcal).replace("≈ ", "").replace(" на порцию", ""), "ккал ≈"], [r.p + " г", "белок"], [String(r.serv).split(" ")[0], "порции"]].map((s) => '<div style="background:#fff;border:1px solid var(--line);border-radius:14px;padding:8px 4px;text-align:center"><p style="margin:0;font-size:14px;font-weight:800">' + esc(s[0]) + '</p><p class="small muted" style="margin:2px 0 0">' + s[1] + "</p></div>").join("") + "</div>";
  if (r.note) h += '<p class="p" style="padding:10px 12px;border-radius:14px;background:#E6EFF5;border:1px solid #C9DCE8;color:#2F4250">' + esc(r.note) + "</p>";
  h += '<section class="card"><div class="between"><h3>Ингредиенты</h3><span class="small muted">' + esc(r.serv) + "</span></div>" + r.ings.map((i) => { const st = ingStatus(i); const dot = st === null ? "background:#D9CBB8" : st === "no" ? "border:1.5px solid #B5562A;background:#fff" : "background:#4E9A64"; return '<div class="row" style="min-height:36px;border-top:1px solid var(--line2);gap:10px"><span class="ldot" style="flex:none;box-sizing:border-box;' + dot + '"></span><span style="flex:1;font-size:14px;font-weight:700">' + esc(i.n) + '</span><span style="font-size:13px;font-weight:800;color:#4F4237">' + esc(i.q) + "</span></div>"; }).join("");
  if (m.length) { const allIn = m.every((i) => S.shop.some((s) => !s.done && s.d === i.d)); h += '<button class="btn ' + (allIn ? "green" : "peach") + '" data-a="recBuy">' + (allIn ? "Недостающее в закупках ✓" : "Недостающее — в закупки (" + m.length + ")") + "</button>"; }
  h += "</section>";
  h += '<section style="display:flex;flex-direction:column;gap:8px"><h3>Приготовление</h3>' + stepsHTML(r.steps.map((s) => ({ text: s[0], device: s[1], tip: s[2] }))) + "</section>";
  h += '<section class="card"><h3>Как тебе?</h3><div class="lv">' + [["love", "Очень понравилось"], ["like", "Нормально"], ["meh", "Не моё"]].map((x) => '<button class="' + (r.rating === x[0] ? "on" : "") + '" data-a="recRate" data-v="' + x[0] + '">' + x[1] + '</button>').join("") + '</div><p class="small muted" style="margin:0;font-weight:600">Понравившиеся сочетания конструктор будет предлагать чаще.</p></section>';
  h += '<div class="btns"><button class="btn" data-a="recToMenu">Добавить в меню</button><button class="btn acc" style="flex:1.3" data-a="recCook">Приготовила</button></div>';
  if (r.src === "конструктор" || r.src === "мой рецепт") h += '<button class="btn ghost" data-a="recDel">Удалить рецепт</button>';
  return h;
}

/* ==================== ДНЕВНИК ==================== */
const MEALS = [["b", "Завтрак", "#F6E3B0"], ["l", "Обед", "#DDEDD3"], ["d", "Ужин", "#E5DFF3"], ["s", "Перекус", "#F6DFC8"]];
const MEALN = { b: "завтрак", l: "обед", d: "ужин", s: "перекус" };
const daySum = (date) => S.diary.filter((e) => e.date === date).reduce((a, e) => ({ k: a.k + (e.kcal || 0), p: a.p + (e.p || 0) }), { k: 0, p: 0 });
function vDiary() {
  const sel = ui.dy.date, t = today();
  const mon = addDays(sel, -wdIdx(sel));
  const dm = new Date(sel + "T12:00:00");
  let h = hdr(MONTHS1[dm.getMonth()] + " " + dm.getFullYear(), "Дневник", "");
  h += '<div class="between"><button class="chip" data-a="dWeek" data-v="-7">‹ Неделя</button>' + (sel !== t ? '<button class="chip" data-a="dDay" data-v="' + t + '">Сегодня</button>' : "") + '<button class="chip" data-a="dWeek" data-v="7">Неделя ›</button></div>';
  h += '<div class="days">' + WD.map((w, i) => { const d = addDays(mon, i), s = daySum(d); return '<button class="' + (d === sel ? "on" : "") + (d === t ? " today" : "") + '" data-a="dDay" data-v="' + d + '" aria-label="' + WDF[i] + ", " + fmtD(d) + '"><span class="small muted">' + w + '</span><span style="font-size:16px;font-weight:800">' + new Date(d + "T12:00:00").getDate() + '</span><span style="width:6px;height:6px;border-radius:50%;background:' + (s.k ? (s.p >= 80 ? "#4E9A64" : "#E8A93A") : "transparent") + '"></span></button>'; }).join("") + "</div>";
  const s = daySum(sel), pct = Math.min(100, Math.round(s.p / 110 * 100)), future = sel > t;
  const note = !s.k ? (future ? "День ещё впереди." : "Пока ничего не записано.") : s.p >= 80 ? "В ориентире — отлично." : sel === t ? "До 80 г не хватает ≈ " + (80 - s.p) + " г. Блюдо с тофу, рыбой, яйцами или бобовыми закроет большую часть." : "Чуть ниже ориентира — это нормально, важнее картина за неделю.";
  h += '<section class="card big"><div class="between"><h3>' + (sel === t ? "Сегодня, " : cap(WDF[wdIdx(sel)]) + ", ") + fmtD(sel) + '</h3><span class="small muted">≈ ' + s.k + ' ккал</span></div><div class="between small"><span style="color:#3E7A52;font-weight:800">Белок ≈ ' + s.p + ' г</span><span class="muted">ориентир 80–100 г</span></div><div style="position:relative;height:12px;border-radius:6px;background:#EFE4D4;overflow:hidden"><div style="position:absolute;left:73%;width:18%;top:0;bottom:0;background:rgba(78,154,100,.18)"></div><div style="position:absolute;left:0;top:0;bottom:0;width:' + pct + "%;border-radius:6px;background:" + (s.p >= 80 ? "#4E9A64" : "#E8A93A") + '"></div></div><p class="small muted" style="margin:0;font-weight:600">' + note + "</p></section>";
  MEALS.forEach((m) => {
    const list = S.diary.filter((e) => e.date === sel && e.meal === m[0]);
    h += '<section class="card" aria-label="' + m[1] + '"><div class="between"><span class="pill" style="background:' + m[2] + '">' + m[1] + '</span><button class="chip" style="min-height:34px" data-a="dAdd" data-v="' + m[0] + '">+ Добавить</button></div>';
    list.forEach((e) => {
      const op = ui.dy.open === e.id;
      const rb = BADGE[e.rate];
      h += '<div style="border-top:1px solid var(--line2);padding-top:8px;display:flex;flex-direction:column;gap:6px"><button data-a="dOpen" data-id="' + e.id + '" aria-expanded="' + op + '" style="display:flex;align-items:center;gap:10px;border:none;background:transparent;padding:0;text-align:left;width:100%"><span class="plate" style="' + plateBG(e.cols || [], 40) + ';box-shadow:0 0 0 3px #F6EFE4"></span><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px;font-weight:800;line-height:1.3">' + esc(e.name) + '</span><span class="small muted">' + esc(e.time || "") + (e.kcal ? " · ≈ " + e.kcal + " ккал" : "") + (e.p ? " · белок " + e.p + " г" : "") + "</span></span>" + (rb && e.rate !== "none" ? '<span class="tag" style="background:' + rb[1] + ";color:" + rb[2] + ';font-size:10px">' + rb[0].split(" · ")[0].toLowerCase() + "</span>" : "") + "</button>";
      if (op) h += '<div style="padding:8px 10px;border-radius:12px;background:var(--bg);display:flex;flex-direction:column;gap:6px">' + (e.ings ? '<span class="small" style="color:#4F4237;line-height:1.45">' + esc(e.ings) + "</span>" : "") + '<span class="small muted">' + esc(e.src || "") + '</span><button class="btn ghost" style="min-height:36px;align-self:flex-start" data-a="dDel" data-id="' + e.id + '">Удалить запись</button></div>';
      h += "</div>";
    });
    if (!list.length) h += '<p class="p soft" style="margin:0">' + (future ? "Можно запланировать заранее." : "Ничего не записано.") + "</p>";
    h += "</section>";
  });
  // неделя
  const vals = WD.map((w, i) => daySum(addDays(mon, i)));
  const filled = vals.filter((v) => v.k > 0);
  const avg = filled.length ? Math.round(filled.reduce((a, v) => a + v.p, 0) / filled.length) : 0;
  h += '<section class="card big"><div class="between"><h3>Белок за неделю</h3><span class="small muted">в среднем ≈ ' + avg + ' г</span></div><div class="bars"><div style="position:absolute;left:0;right:0;bottom:64%;height:0;border-top:1.5px dashed #9FC4A8"></div>' + vals.map((v, i) => '<div><span style="font-size:10px;font-weight:800;color:#4F4237">' + (v.p || "") + '</span><span style="width:100%;max-width:26px;height:' + Math.round(Math.min(v.p, 125) / 125 * 100) + "%;min-height:" + (v.p ? 4 : 0) + "px;border-radius:6px 6px 3px 3px;background:" + (addDays(mon, i) === sel ? "#D9703F" : v.p >= 80 ? "#7FB08A" : "#E8C887") + '"></span></div>').join("") + '</div><div class="days" style="gap:8px">' + WD.map((w) => '<span class="small muted" style="text-align:center">' + w + "</span>").join("") + '</div><p class="small soft" style="margin:0;font-weight:600">Пунктир — 80 г, нижняя граница ориентира.</p></section>';
  // разнообразие за 7 дней до выбранного дня
  const cnt = {};
  S.diary.filter((e) => e.date <= sel && e.date > addDays(sel, -7)).forEach((e) => (e.ds || []).forEach((id) => { const n = DICT[id] ? (DICT[id].short || DICT[id].n.split(" ")[0]).toLowerCase() : id; cnt[n] = (cnt[n] || 0) + 1; }));
  const topK = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 8);
  if (topK.length) {
    const heavy = topK.filter((k) => cnt[k] >= 4);
    const raz = (n) => n + " " + plural(n, "раз", "раза", "раз");
    h += '<section class="card" style="background:#FDF3DC;border-color:#EBD49A"><h3>Разнообразие за 7 дней</h3><div class="chips">' + topK.map((k) => '<span class="tag" style="font-size:12px;padding:4px 10px;background:' + (cnt[k] >= 4 ? "#F6DFC8" : "#fff") + '">' + esc(k) + " · " + cnt[k] + "</span>").join("") + '</div><p class="p">' + (heavy.length ? "Чаще всего: " + heavy.slice(0, 2).map((k) => k + " (" + raz(cnt[k]) + ")").join(" и ") + ". Для разнообразия попробуй в конструкторе то, чего давно не было." : "Хорошее разнообразие — продолжай в том же духе.") + "</p></section>";
  }
  h += '<p class="small soft" style="margin:0;font-weight:600">Блюда попадают сюда сами, когда нажимаешь «Приготовила» в рецепте, конструкторе или разговоре с нейронкой.</p>';
  return h;
}
function shDiaryAdd(sh) {
  let h = '<div class="between"><h2>Добавить в ' + MEALN[sh.meal] + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<nav class="seg">' + [["quick", "Из рецептов"], ["manual", "Вручную"]].map((x) => '<button class="' + (sh.tab === x[0] ? "on" : "") + '" data-a="daTab" data-v="' + x[0] + '">' + x[1] + "</button>").join("") + "</nav>";
  if (sh.tab === "manual") {
    h += '<label class="lbl">Что ела<input class="in" id="daName" data-in="daName" value="' + esc(sh.name || "") + '" placeholder="Например, сырники с вареньем"></label><div class="btns"><label class="lbl">Ккал (примерно)<input class="in" id="daK" data-in="daK" type="number" inputmode="numeric" value="' + esc(sh.k || "") + '"></label><label class="lbl">Белок, г<input class="in" id="daP" data-in="daP" type="number" inputmode="numeric" value="' + esc(sh.p || "") + '"></label></div><button class="btn acc" data-a="daManual">Записать</button>';
    return h;
  }
  const seen = {}, quick = [];
  S.diary.slice().sort((a, b) => (b.t || 0) - (a.t || 0)).forEach((e) => { if (!seen[e.name] && quick.length < 6) { seen[e.name] = 1; quick.push({ k: "d", e: e }); } });
  S.recs.forEach((r) => { if (!seen[r.name]) { seen[r.name] = 1; quick.push({ k: "r", r: r }); } });
  h += quick.map((q, i) => { const name = q.k === "d" ? q.e.name : q.r.name; const kc = q.k === "d" ? q.e.kcal : avgNums(q.r.kcal); const p = q.k === "d" ? q.e.p : q.r.p; const cols = q.k === "d" ? q.e.cols || [] : recCols(q.r); return '<button class="rcard" style="min-height:56px;padding:8px 12px" data-a="daQuick" data-v="' + i + '"><span class="plate" style="' + plateBG(cols, 36) + ';box-shadow:0 0 0 3px #F6EFE4"></span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:14px;font-weight:800">' + esc(name) + '</span><span class="small muted">' + (kc ? "≈ " + kc + " ккал · " : "") + "белок " + (p || 0) + ' г</span></span><span style="font-size:20px;font-weight:800;color:var(--acc)">+</span></button>'; }).join("");
  sh._quick = quick;
  return h;
}

/* ==================== ЗАКУПКИ ==================== */
const WHY = { recipe: ["#F7E6EA", "#8E2E45"], low: ["#FDF3DC", "#6B4E12"], idea: ["#E6EFF5", "#2F4250"], manual: ["#F3EEE7", "#5E5249"], opt: ["#F3EEE7", "#5E5249"] };
function unpackShop(items) {
    items.forEach((x) => { if (x.alt) { x.name = x.alt; x.d = null; if (x.altCat) x.cat = x.altCat; x.alt = ""; } });
  const placed = [];
  items.forEach((x) => {
    const d = DICT[x.d] || DICT_LIST.find((dd) => !dd.virtual && nameMatch(dd.n, x.name));
    if (d) {
      const df = dictDefaults(d);
      const ex = S.prods.find((p) => p.d === d.id && (p.t === "jar" || p.t === "bag" || p.t === "bottle" || p.t === "count"));
      if (ex && ex.t !== "count" && zoneById(ex.zone).place === "pantry" && ex.t === "jar") { ex.l = 1; placed.push(ex.name + " (досыпала)"); }
      else if (ex && ex.t !== "count") { ex.packs = (ex.packs || 1) + 1; placed.push(ex.name + " (+1 уп.)"); }
      else if (ex && ex.t === "count") { ex.have += df.n0 || 1; ex.max = Math.max(ex.max, ex.have); ex.exp = df.s && df.s < 999 ? addDays(today(), df.s) : ex.exp; placed.push(ex.name); }
      else { S.prods.push(makeProd({ name: d.n, d: d.id, t: df.t, c: d.c, cell: d.cell, zone: df.z, l: 1, have: df.n0, max: df.n0, exp: df.s && df.s < 999 ? addDays(today(), df.s) : null, pk: d.pk, u: d.u })); placed.push(d.n); }
    } else { const np = makeProd({ name: x.name, t: "jar", zone: "f1", l: 1, exp: FRESH_CATS[x.cat] ? addDays(today(), 5) : null }); np.cat = x.cat || "other"; S.prods.push(np); placed.push(x.name); }
  });
  return placed;
}
function shopKey(n) { return String(n || "").toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }
/* одинаковые позиции в списке склеиваем в одну (в том числе пришедшие с другого устройства) */
function dedupeShop() {
  const seen = {}; let n = 0;
  S.shop = S.shop.filter((x) => {
    const k = (x.done ? "1" : "0") + (x.miss ? "m" : "") + "|" + shopKey(x.name); if (!shopKey(x.name)) return true;
    const ex = seen[k]; if (!ex) { seen[k] = x; return true; }
    (x.pl || []).forEach((q) => { ex.pl = ex.pl || []; if (ex.pl.indexOf(q) < 0) ex.pl.push(q); });
    (x.why || []).forEach((w) => { ex.why = ex.why || []; if (!ex.why.some((y) => y[1] === w[1])) ex.why.push(w); });
    if (!ex.qty && x.qty) ex.qty = x.qty; if (!ex.d && x.d) ex.d = x.d; if (!ex.pid && x.pid) ex.pid = x.pid;
    n++; return false;
  });
  return n;
}
function shopAdd(o) {
  try { remember(o.name, o.cat); } catch (e) {}
  { const k = shopKey(o.name || (DICT[o.d] ? DICT[o.d].n : "")); const ex = k && S.shop.find((x) => !x.done && !x.miss && shopKey(x.name) === k); if (ex) { if (o.why) o.why.forEach((w) => { ex.why = ex.why || []; if (!ex.why.some((y) => y[1] === w[1])) ex.why.push(w); }); if (!ex.qty && o.qty) ex.qty = o.qty; return false; } }
  if (o.d && S.shop.some((x) => !x.done && x.d === o.d)) { const ex = S.shop.find((x) => !x.done && x.d === o.d); if (o.why) o.why.forEach((w) => { if (!ex.why.some((y) => y[1] === w[1])) ex.why.push(w); }); return false; }
  const d = DICT[o.d];
  S.shop.push({ id: uid(), name: o.name || (d ? d.n : ""), qty: o.qty || "", cat: o.cat || (d && d.cat) || "other", d: o.d || null, pid: o.pid || null, why: o.why || [], opt: !!o.opt, done: false, t: Date.now() });
  return true;
}
function shopText(withNotes, withOpt) {
  const lines = ["Список покупок · " + fmtD(today()), ""];
  SHOP_CATS.forEach((c) => {
    const its = S.shop.filter((x) => x.cat === c[0] && !x.done && (withOpt || !x.opt));
    if (!its.length) return;
    lines.push(c[1] + ":");
    its.forEach((x) => { let l = "☐ " + x.name + (x.qty ? " — " + x.qty : ""); if (x.opt) l += " (по желанию)"; if (withNotes) { const w = x.why.filter((y) => y[0] === "recipe" || y[0] === "idea").map((y) => y[1]); if (w.length) l += " — для: " + w.join(", "); } lines.push(l); });
    lines.push("");
  });
  return lines.join("\n").trim();
}
function vShop() {
  const vis = S.shop.filter((x) => !(ui.sh.hideOpt && x.opt));
  const todo = vis.filter((x) => !x.done), done = S.shop.filter((x) => x.done);
  let h = hdr(todo.length ? "Осталось купить " + todo.length + " из " + vis.length : S.shop.length ? "Всё куплено" : "Список пуст", "Закупки", '<button class="ibtn" data-a="share" aria-label="Поделиться списком">' + ICON.share + "</button>");
  h += '<div style="height:8px;border-radius:4px;background:#EFE4D4;overflow:hidden"><div style="height:100%;width:' + (vis.length ? Math.round((vis.length - todo.length) / vis.length * 100) : 0) + '%;background:#4E9A64;border-radius:4px"></div></div>';
  h += '<div class="row"><input class="in" id="shDraft" data-in="shDraft" placeholder="Добавить: например, лимоны" value="' + esc(ui.sh.draft) + '" enterkeyhint="done"><button class="ibtn acc" data-a="shAdd" aria-label="Добавить в список">' + ICON.plus + '</button></div>';
  if (S.shop.some((x) => x.opt)) h += '<button class="chip' + (ui.sh.hideOpt ? " on" : "") + '" style="align-self:flex-start" data-a="shOpt">' + (ui.sh.hideOpt ? "Показать всё" : "Только нужное") + "</button>";
  if (!S.shop.length) h += '<div class="empty"><h3>Здесь пока пусто</h3><p class="p">Продукты попадают сюда кнопкой «В закупки» в карточке продукта, из рецепта («Недостающее — в закупки») и из конструктора. Или впиши вручную в поле выше.</p></div>';
  SHOP_CATS.forEach((c) => {
    const its = todo.filter((x) => x.cat === c[0]);
    if (!its.length) return;
    h += '<section class="card"><div class="between"><span class="pill" style="background:' + c[2] + '">' + c[1] + '</span><span class="small soft">' + its.length + " шт.</span></div>" + its.map((x) => {
      const tags = x.why.map((w) => '<span class="tag" style="font-size:11px;font-weight:700;background:' + (WHY[w[0]] || WHY.manual)[0] + ";color:" + (WHY[w[0]] || WHY.manual)[1] + '">' + esc((w[0] === "recipe" || w[0] === "idea" ? "для: " : "") + w[1]) + "</span>").join("") + (x.opt ? '<span class="tag" style="font-size:11px;font-weight:700;background:#F3EEE7;color:#5E5249">по желанию</span>' : "");
      return '<label class="check"><input type="checkbox" data-ch="shDone" data-id="' + x.id + '"><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><span style="font-size:15px;font-weight:800">' + esc(x.name) + "</span>" + (tags ? '<span class="chips" style="gap:4px">' + tags + "</span>" : "") + '</span><span style="font-size:13px;font-weight:800;color:#4F4237">' + esc(x.qty) + '</span><button class="x" style="border:none;background:transparent;width:30px;height:40px" data-a="shDel" data-id="' + x.id + '" aria-label="Удалить ' + esc(x.name) + '">' + ICON.x + "</button></label>";
    }).join("") + "</section>";
  });
  if (done.length) {
    h += '<section class="card" style="background:rgba(255,255,255,.6);border-style:dashed"><span class="pill" style="background:#DDEDD3;color:#2F4A22">В корзине · ' + done.length + "</span>" + done.map((x) => '<label class="row" style="min-height:40px"><input type="checkbox" checked data-ch="shDone" data-id="' + x.id + '" style="width:20px;height:20px;accent-color:#4E9A64"><span style="flex:1;font-size:14px;font-weight:600;color:var(--soft);text-decoration:line-through">' + esc(x.name) + '</span><span class="small soft">' + esc(x.qty) + "</span></label>").join("") + '<button class="btn acc" data-a="shUnpack">Купила — разложить по полкам</button></section>';
  }
  return h;
}
function shShare(sh) {
  const text = shopText(sh.notes, sh.opt);
  sh._text = text;
  return '<h2>Поделиться списком</h2><div class="chips"><button class="chip' + (sh.notes ? " on" : "") + '" data-a="shrNotes">Пометки «для чего»</button><button class="chip' + (sh.opt ? " on" : "") + '" data-a="shrOpt">Необязательное</button></div><pre class="share">' + esc(text) + '</pre><div class="btns"><button class="btn" data-a="shrCopy">' + (sh.copied ? "Скопировано ✓" : "Скопировать") + '</button><button class="btn acc" style="flex:1.3" data-a="shrSend">Отправить…</button></div><p class="small muted" style="margin:0;font-weight:600">«Отправить» откроет меню iPhone: Telegram, WhatsApp, Сообщения, Заметки.</p>';
}


/* ==================== ИИ (YandexGPT через функцию в Yandex Cloud) ==================== */
const DEFAULT_PREFS = "Не ем перец (включая болгарский), мясо и курицу. Не люблю креветки, консервированный тунец, обычный творог (только в сырниках и выпечке), греческий йогурт и кисломолочные заправки. Сыр — понемногу, не основа блюда. Люблю: большие тёплые салаты и боулы, хрустящие овощи в кукурузном крахмале, азиатские вкусы, кисло-сладкие и кунжутные заправки, запечённые овощи с румяными краями, нут, фасоль, чечевицу, эдамаме, киноа, рис, собу, яйца, рыбу (лосось, форель, треска), тыкву, крем-супы, ресторанную подачу. Хочу 80–100 г белка в день; ужин полегче — 300–450 ккал, но сытный. Техника: аэрогриль (корзина небольшая), мультиварка, индукционная плита, сковорода, блендер. Духовки нет. Готовить недолго — 15–40 минут.";
function getPrefs() { const u = S.udict.find((x) => x.id === "prefs"); return (u && u.text) || DEFAULT_PREFS; }
function aiOn() { return !!(window.KL_CONFIG && window.KL_CONFIG.ai); }
async function aiCall(payload) {
  if (window.__klMockAI) return window.__klMockAI(payload); // только для проверки без облака
  if (!aiOn()) throw new Error("ИИ ещё не подключён — см. инструкцию.");
  if (!SB) throw new Error("Сначала подключи сервер: ☁︎ в правом верхнем углу.");
  let ses = null; try { ses = (await SB.auth.getSession()).data.session; } catch (e) {}
  if (!ses) throw new Error("Чтобы пользоваться ИИ, войди: ☁︎ в правом верхнем углу.");
  // Authorization зарезервирован платформой Yandex для её IAM-токена.
  let r; try { r = await fetch(window.KL_CONFIG.ai, { method: "POST", headers: { "Content-Type": "application/json", "X-Supabase-Authorization": "Bearer " + ses.access_token }, body: JSON.stringify(payload) }); } catch (e) { throw new Error("Не удалось связаться с ИИ. Возможна проблема с интернетом или доступом к сервису."); }
  let j = null; try { j = await r.json(); } catch (e) {}
  if (r.status === 403) throw new Error("Доступ к ИИ запрещён (403). Нужно проверить настройки доступа облачной функции.");
  if (!r.ok || !j || !j.ok) throw new Error((j && typeof j.error === "string" && j.error) || "ИИ не ответил (ошибка " + r.status + ")");
  return j.data;
}
function registerAI() {
  (S.udict || []).filter((u) => u.kind === "ai" && u.dict).forEach((u) => {
    const d = Object.assign({}, u.dict, { id: u.id, ai: true });
    DICT[u.id] = d; const i = DICT_LIST.findIndex((x) => x.id === u.id); if (i >= 0) DICT_LIST[i] = d; else DICT_LIST.push(d);
  });
}
const TARA_IDS = TARA.map((t) => t[0]);
const SLOT_IDS = SLOTS.map((s) => s[0]);
const num = (v, def) => { const n = Number(v); return isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : def; };
function zoneForPlace(place, cat) {
  if (place === "fridge" && cat === "veg") return "fv";
  if (place === "fridge" && cat === "protein") return "ff";
  const z = zonesOf(PLACES.some((p) => p.id === place) ? place : "fridge")[0];
  return z ? z.id : "f1";
}
function aiSaveProduct(name, r) {
  if (r && r.same && DICT[r.same] && !DICT[r.same].virtual) return r.same;
  const t = TARA_IDS.indexOf(r.t) >= 0 ? r.t : "jar";
  const cat = SHOP_CATS.some((c) => c[0] === r.cat) ? r.cat : "other";
  const slot = SLOT_IDS.indexOf(r.slot) >= 0 ? r.slot : undefined;
  const ts = {}; ["salt", "sour", "sweet", "umami", "fat", "crunch"].forEach((k) => { const v = num(r.ts && r.ts[k], 0); if (v) ts[k] = Math.min(2, v); });
  const g = num(r.g, 50) || 50;
  const d = { n: cap(String(r.n || name).slice(0, 60)), t: t, c: /^#[0-9a-f]{6}$/i.test(r.c || "") ? r.c : "#C9B79A", cell: ["round", "stick", "egg", "tub"].indexOf(r.cell) >= 0 ? r.cell : "round", n0: Math.max(1, Math.min(12, Math.round(num(r.n0, 1)))), z: zoneForPlace(r.place, cat), s: Math.max(1, Math.round(num(r.s, 7))), cat: cat, k: num(r.k, 0), p: num(r.p, 0), f: num(r.f, 0), cb: num(r.cb, 0), note: String(r.note || "").slice(0, 200), syn: name.toLowerCase() };
  if (slot) {
    d.slot = slot; d.g = g; d.st = g <= 30 ? 5 : 10; d.ts = ts;
    const grp = { greens: "greens", crunch: "crunch" }[slot] || (slot === "veg" && !(r.prep && r.prep.text) ? "fresh" : "");
    d.pr = r.prep && r.prep.text ? [Math.max(1, Math.min(5, Math.round(num(r.prep.order, 3)))), "", String(r.prep.text).slice(0, 300), String(r.prep.device || "").slice(0, 80), String(r.prep.tip || "").slice(0, 200)] : [slot === "crunch" ? 5 : 4, grp, "", "", ""];
  }
  const id = "ai:" + name.toLowerCase().replace(/[^a-zа-яё0-9]+/g, "-").slice(0, 40);
  const ex = S.udict.find((u) => u.id === id);
  if (ex) ex.dict = d; else S.udict.push({ id: id, kind: "ai", dict: d });
  registerAI();
  return id;
}
function aiProduct() {
  const sh = ui.sheet; if (!sh || sh.aiBusy) return;
  const name = sh.type === "add" ? sh.pick.n : (prodById(sh.id) || {}).name; if (!name) return;
  sh.aiBusy = true; sh.aiErr = ""; render();
  aiCall({ task: "product", name: name, known: DICT_LIST.filter((x) => !x.virtual && !x.ai).map((x) => [x.id, x.n]) }).then((r) => {
    const id = aiSaveProduct(name, r); sh.aiBusy = false;
    if (ui.sheet !== sh) { commit(); return; }
    if (sh.type === "add") { A.addLink({ v: id }); commit(); }
    else { const p = prodById(sh.id); if (p) { p.d = id; learnLink(p.name, id); } commit(); }
    toast(DICT[id].ai ? "Распознала: " + DICT[id].n + (DICT[id].k ? " · ≈ " + DICT[id].k + " ккал на 100 г" : "") : "Похоже на «" + DICT[id].n + "» — связала");
  }, (e) => { sh.aiBusy = false; sh.aiErr = e.message; render(); });
}
function aiStock() {
  const seen = {}; const out = [];
  S.prods.filter((p) => !isEmptyP(p)).forEach((p) => { const k = p.name.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push([p.d && DICT[p.d] ? (DICT[p.d].ref || p.d) : "", p.name, pStatus(p), leftText(p), zoneById(p.zone).place]); });
  return out.slice(0, 150);
}
function aiRecipe() {
  const sh = ui.sheet; if (!sh || sh.busy) return;
  sh.busy = true; sh.err = ""; sh.saved = false; render();
  const recent = S.diary.filter((e) => e.date > addDays(today(), -7)).map((e) => e.name).slice(-20);
  const loved = S.recs.filter((r) => r.rating === "love").map((r) => r.name).slice(0, 10);
  const disliked = S.recs.filter((r) => r.rating === "meh").map((r) => r.name).slice(0, 10);
  aiCall({ task: "recipe", mode: sh.mode, wish: (sh.wish || "").slice(0, 300), prefs: getPrefs().slice(0, 2000), stock: aiStock(), recent: recent, loved: loved, disliked: disliked, avoid: sh.res ? [sh.res.name] : [], codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) }).then((r) => {
    sh.busy = false; sh.res = aiClean(r); logEv("rec", "Шеф придумал рецепт: " + sh.res.name + (sh.wish ? " (" + sh.wish + ")" : "")); commit(true); render(); const el = $("#sheet .sheet"); if (el) el.scrollTop = 0;
  }, (e) => { sh.busy = false; sh.err = e.message; render(); });
}
function aiClean(r) {
  const ings = (Array.isArray(r.ings) ? r.ings : []).slice(0, 25).map((i) => ({ n: String(i.n || "").slice(0, 80), q: String(i.q || "").slice(0, 40), d: i.d && DICT[i.d] ? i.d : null, g: num(i.g, 0) || undefined })).filter((i) => i.n);
  const steps = (Array.isArray(r.steps) ? r.steps : []).slice(0, 15).map((s) => typeof s === "string" ? [s, "", ""] : [String(s.text || "").slice(0, 500), String(s.device || "").slice(0, 100), String(s.tip || "").slice(0, 300)]).filter((s) => s[0]);
  const kcal = Math.round(num(r.kcal, 0));
  return { name: String(r.name || "Рецепт").slice(0, 90), time: Math.round(num(r.time, 30)) || 30, serv: String(r.serv || "1 порция").slice(0, 30), kcal: kcal, p: Math.round(num(r.p, 0)), note: String(r.note || "").slice(0, 400), ings: ings, steps: steps };
}
function aiToRecipe(r) {
  return { id: "r-" + uid(), name: r.name, rating: "new", time: r.time, serv: r.serv, kcal: r.kcal ? "≈ " + r.kcal : "?", kmax: r.kcal || 999, p: r.p, tags: r.steps.some((s) => /Аэрогриль/i.test(s[1] || "")) ? ["airfryer"] : [], src: "ИИ", note: r.note, ings: r.ings, steps: r.steps };
}
function shAiRec(sh) {
  let h = '<div class="between"><h2>Придумать с Шефом</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<label class="lbl">Пожелание — необязательно<input class="in" id="aiWish" data-in="aiWish" value="' + esc(sh.wish || "") + '" placeholder="Например: лёгкий ужин, что-то с тыквой, на двоих"></label>';
  h += '<div class="chips">' + [["stock", "Только из того, что есть"], ["ideas", "Можно докупить 1–3 продукта"]].map((m) => '<button class="chip' + (sh.mode === m[0] ? " on" : "") + '" data-a="aiMode" data-v="' + m[0] + '">' + m[1] + "</button>").join("") + "</div>";
  h += '<button class="btn acc" data-a="aiGo"' + (sh.busy ? " disabled" : "") + ">" + (sh.busy ? "Думаю… обычно 10–30 секунд" : sh.res ? "Другой вариант" : "Придумать") + "</button>";
  if (sh.err) h += '<p class="small" style="color:#C2452F;margin:0">' + esc(sh.err) + "</p>";
  const r = sh.res;
  if (r) {
    const cols = r.ings.filter((i) => i.d).map((i) => DICT[i.d].c).slice(0, 6);
    h += '<div class="row" style="gap:12px;margin-top:6px">' + dishArt(r.ings, 68) + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><h2 style="font-size:19px">' + esc(r.name) + '</h2><span class="small muted">' + r.time + " мин · " + esc(r.serv) + (r.kcal ? " · ≈ " + r.kcal + " ккал" : "") + (r.p ? " · белок " + r.p + " г" : "") + "</span></div></div>";
    if (r.note) h += '<p class="p" style="padding:10px 12px;border-radius:14px;background:#EEEAF6;border:1px solid #D8D0EC">' + esc(r.note) + "</p>";
    h += '<section class="card"><h3>Ингредиенты</h3>' + r.ings.map((i) => { const st = ingStatus(i); const dot = st === null ? "background:#D9CBB8" : st === "no" ? "border:1.5px solid #B5562A;background:#fff" : "background:#4E9A64"; return '<div class="row" style="min-height:34px;border-top:1px solid var(--line2);gap:10px"><span class="ldot" style="flex:none;box-sizing:border-box;' + dot + '"></span><span style="flex:1;font-size:14px;font-weight:700">' + esc(i.n) + '</span><span style="font-size:13px;font-weight:800;color:#4F4237">' + esc(i.q) + "</span></div>"; }).join("") + "</section>";
    h += '<section style="display:flex;flex-direction:column;gap:8px"><h3>Приготовление</h3>' + stepsHTML(r.steps.map((s) => ({ text: s[0], device: s[1], tip: s[2] }))) + "</section>";
    h += '<div class="btns"><button class="btn' + (sh.saved ? " green" : "") + '" data-a="aiSave"' + (sh.saved ? " disabled" : "") + ">" + (sh.saved ? "В рецептах ✓" : "Сохранить в рецепты") + "</button>" + (r.ings.some((i) => i.d && i.g && DICT[i.d].slot) ? '<button class="btn" data-a="aiBuild">В конструктор</button>' : "") + "</div>";
    h += '<p class="small soft" style="margin:0;font-weight:600">Калории и белок Шеф оценивает примерно — для точности открой рецепт в конструкторе.</p>';
  }
  return h;
}


/* ---------- добавление по фото ---------- */
function fileToJpeg(file, max) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL("image/jpeg", 0.85).split(",")[1]); };
    img.onerror = () => rej(new Error("Не получилось открыть фото"));
    img.src = URL.createObjectURL(file);
  });
}
function photoStart(file, opts) {
  const rc = !!(opts && opts.receipt);
  const sh = { type: "photo", busy: true, items: [], err: "", receipt: rc }; ui.sheet = sh; render();
  fileToJpeg(file, rc ? 2000 : 1600).then((b64) => aiCall({ task: "photo", receipt: rc, image: b64, known: DICT_LIST.filter((x) => !x.virtual && !x.ai).map((x) => [x.id, x.n]) })).then((r) => {
    sh.busy = false;
    sh.items = (r && Array.isArray(r.items) ? r.items : []).slice(0, 30).map((it) => {
      const same = it.same && DICT[it.same] && !DICT[it.same].virtual ? it.same : null;
      const base = same ? DICT[same] : null;
      const t = base ? dictDefaults(base).t : (TARA_IDS.indexOf(it.t) >= 0 ? it.t : "jar");
      const zone = base ? dictDefaults(base).z : zoneForPlace(it.place, it.cat);
      const exp = /^\d{4}-\d{2}-\d{2}$/.test(it.exp || "") ? it.exp : null;
      const s = base ? base.s : num(it.s, 7);
      return { on: true, raw: it, name: cap(String(it.name || "Продукт").slice(0, 60)), same: same, t: t, zone: zone, count: Math.max(1, Math.min(30, Math.round(num(it.count, 1) || 1))), pk: num(it.pk, 0) || (base && base.pk) || null, u: ["г", "мл", "шт"].indexOf(it.u) >= 0 ? it.u : (base && base.u) || "г", exp: exp || (s && s < 999 ? addDays(today(), s) : null), expSeen: !!exp, line: String(it.raw || "").slice(0, 60) };
    }).map((x) => { const m = receiptMatch(x); x.shop = m ? m.id : null; return x;
    });
    if (ui.sheet === sh) render();
  }, (e) => { sh.busy = false; sh.err = e.message; if (ui.sheet === sh) render(); });
}
function shPhoto(sh) {
  const rc = sh.receipt;
  let h = '<div class="between"><h2>' + (rc ? (sh.busy || sh.err ? "Фото чека" : "Чек распознан") : "Продукты с фото") + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  if (sh.busy) return h + '<div class="empty"><h3>' + (rc ? "Читаю чек…" : "Читаю надписи на упаковках…") + '</h3><p class="p">Обычно 10–30 секунд.</p></div>';
  if (sh.err) return h + '<p class="p" style="color:#C2452F">' + esc(sh.err) + '</p><label class="btn" style="cursor:pointer">Попробовать другое фото<input type="file" accept="image/*" data-ch="' + (rc ? "receipt" : "photo") + '" style="display:none"></label>';
  if (rc && !sh.items.length) return h + '<div class="empty"><h3>Не нашла продуктов в чеке</h3><p class="p">Сфотографируй чек целиком, ровно и при хорошем свете — чтобы строки читались.</p></div><label class="btn" style="cursor:pointer">Переснять<input type="file" accept="image/*" data-ch="receipt" style="display:none"></label>';
  if (!sh.items.length) return h + '<div class="empty"><h3>Не нашла продуктов</h3><p class="p">Я распознаю продукты по надписям на упаковках. Попробуй сфотографировать ближе и ровнее, чтобы название читалось.</p></div><label class="btn" style="cursor:pointer">Другое фото<input type="file" accept="image/*" data-ch="photo" style="display:none"></label>';
  h += '<p class="p">' + (rc ? "Нашла " + sh.items.length + " " + plural(sh.items.length, "продукт", "продукта", "продуктов") + ". Проверь: сняла галочку — не положу домой." : "Проверь и поправь, если нужно. Сняла галочку — не добавлю.") + "</p>";
  sh.items.forEach((it, i) => {
    const z = zoneById(it.zone);
    if (rc && it.line) h += '<div class="small soft" style="font-family:ui-monospace,Menlo,monospace;margin:4px 0 -4px">' + esc(it.line) + (it.shop ? ' <span class="tag" style="font-size:11px;font-weight:800;background:#DDEDD3;color:#2F4A22;font-family:Nunito,sans-serif">из списка</span>' : "") + "</div>";
    h += '<div class="card" style="padding:10px;gap:8px' + (it.on ? "" : ";opacity:.5") + '"><div class="row" style="gap:10px"><input type="checkbox" aria-label="Добавить этот продукт" data-ch="phOn" data-i="' + i + '"' + (it.on ? " checked" : "") + ' style="width:22px;height:22px;accent-color:#4E9A64;flex:none"><input class="in" style="min-height:40px;font-size:15px" id="phN' + i + '" data-in="phName" data-i="' + i + '" value="' + esc(it.name) + '"></div>';
    h += '<div class="small muted" style="font-weight:700">' + esc(zoneLabel(z)) + (it.pk ? " · " + fmtQ(it.pk, it.u) + " в упаковке" : "") + (it.same ? " · как «" + esc(DICT[it.same].n) + "»" : " · новый продукт") + "</div>";
    h += '<div class="row" style="flex-wrap:wrap"><span class="small">Упаковок</span><button class="chip" style="min-height:34px;padding:0 10px" data-a="phCount" data-i="' + i + '" data-v="-1">−</button><span style="font-weight:800">' + it.count + '</span><button class="chip" style="min-height:34px;padding:0 10px" data-a="phCount" data-i="' + i + '" data-v="1">+</button><span class="small" style="margin-left:8px">до</span><input type="date" class="in" style="width:auto;min-height:36px;font-size:14px;padding:0 8px" data-ch="phExp" data-i="' + i + '" value="' + (it.exp || "") + '"></div>' + (it.expSeen ? '<span class="small" style="color:#3E7A52">Дату взяла с упаковки</span>' : "") + "</div>";
  });
  const n = sh.items.filter((x) => x.on).length;
  { const st = sh.items.filter((x) => x.on && x.shop).map((x) => x.name.toLowerCase()); if (st.length) h += '<section class="card" style="gap:4px;background:#EAF3E4;border-color:#C9DDBF"><span style="font-size:14px;font-weight:800;color:#2F4A22">Вычеркну из покупок: ' + esc(st.join(", ")) + "</span></section>"; }
  let nAll = n;
  if (rc) { const ids = sh.items.filter((x) => x.on && x.shop).map((x) => x.shop), left = S.shop.filter((x) => x.done && ids.indexOf(x.id) < 0); if (sh.leftOn !== false) nAll += left.length; if (left.length) h += '<section class="card" style="gap:8px"><span style="font-size:14px;font-weight:800">Отмечено купленным, но в чеке не нашла: ' + esc(left.map((x) => (x.alt || x.name).toLowerCase()).join(", ")) + '</span><button class="btn ' + (sh.leftOn === false ? "" : "green") + '" data-a="phLeft">' + (sh.leftOn === false ? "Оставить в списке отмеченными" : "Тоже положить домой ✓") + '</button><span class="small muted">Нажми, чтобы переключить.</span></section>'; }
  h += '<button class="btn acc" data-a="phCommit"' + (n || (rc && S.shop.some((x) => x.done)) ? "" : " disabled") + ">" + (rc ? "Всё верно — положить домой (" + nAll + ")" : "Положить выбранные (" + n + ")") + "</button>";
  h += '<p class="small soft" style="margin:0;font-weight:600">' + (rc ? "Сроки годности ставлю по типу продукта — поправь выше, если на упаковке другой." : "Овощи и продукты без надписей на фото не видны — их добавь вручную.") + "</p>";
  return h;
}

/* ---------- «Приготовила» ---------- */
function openCook(o) {
  if (o.miss && o.miss.length && !o.missOk) { ui.sheet = { type: "cookMiss", o: o }; render(); return; }
  const upd = {};
  (o.uses || []).forEach((u) => { const p = (u.d && prodFor(u.d)) || (u.n && S.prods.find((pp) => !isEmptyP(pp) && nameMatch(pp.name, u.n))); if (!p || upd[p.id]) return; if (p.t === "count") { const guess = u.d === "eggs" ? Math.max(1, Math.round((u.g || 50) / 50)) : 1; upd[p.id] = { have: Math.max(0, p.have - guess) }; } else if (p.pk && u.g && p.u !== "шт") upd[p.id] = { l: Math.max(0, Math.round(((p.l || 0) - u.g / p.pk) * 100) / 100), auto: true }; else upd[p.id] = { l: p.l }; });
  ui.sheet = Object.assign({ type: "cook", meal: mealByTime(), rate: null, upd: upd }, o);
  render();
}
function shCookMiss(sh) {
  const m = sh.o.miss;
  return '<div class="between"><h2>Не хватало продуктов</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + '</button></div><p class="p"><b>' + esc(m.join(", ").toLowerCase()) + '</b> — этого нет в «Дома». Ты уже купила?</p>' +
    '<button class="btn acc" data-a="cmBought">Купила — положу домой и спишу</button><button class="btn" data-a="cmWithout">Готовлю без этого</button><button class="btn" data-a="cmShop">Ещё не купила — в покупки</button>';
}
function shCook(sh) {
  let h = '<h2>Приятного аппетита!</h2><p class="p">' + esc(sh.name) + (sh.kcal ? " · ≈ " + sh.kcal + " ккал" : "") + (sh.p ? " · белок " + sh.p + " г" : "") + "</p>";
  h += '<div class="lbl">Это был</div><div class="chips">' + MEALS.map((m) => '<button class="chip' + (sh.meal === m[0] ? " on" : "") + '" data-a="ckMeal" data-v="' + m[0] + '">' + m[1] + "</button>").join("") + "</div>";
  h += '<div class="lbl">Как получилось?</div><div class="lv">' + [["love", "Очень понравилось"], ["like", "Нормально"], ["meh", "Не моё"]].map((x) => '<button class="' + (sh.rate === x[0] ? "on" : "") + '" data-a="ckRate" data-v="' + x[0] + '">' + x[1] + "</button>").join("") + "</div>";
  const ids = Object.keys(sh.upd);
  if (ids.length) {
    h += '<div class="lbl" style="line-height:1.4">Сколько осталось дома. Я уже убрала из «Дома» то, что ушло в блюдо, — поправь, если не так. «Всё» — продукт закончился.</div>';
    ids.forEach((pid) => {
      const p = prodById(pid); if (!p) return; const u = sh.upd[pid];
      const pv = Object.assign({}, p, u.have != null ? { have: u.have } : {}, u.l != null ? { l: u.l } : {});
      h += '<div class="card" style="padding:8px 10px;flex-direction:row;align-items:center;gap:10px' + (u.gone ? ";opacity:.5" : "") + '">' + emoBadge(foodEmo(p.name, catOf(p))) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px"><span style="font-size:14px;font-weight:800">' + esc(p.name) + "</span>";
      if (u.gone) h += '<span class="small muted">закончилось</span>';
      else if (p.t === "count") h += '<span class="row"><button class="chip" style="min-height:34px;padding:0 10px" data-a="ckCount" data-id="' + pid + '" data-v="-1">−</button><span class="small">' + u.have + " из " + p.max + '</span><button class="chip" style="min-height:34px;padding:0 10px" data-a="ckCount" data-id="' + pid + '" data-v="1">+</button></span>';
      else if (p.t !== "can" && p.pk && u.l != null) h += '<span class="small muted">' + (u.auto ? "ушло в блюдо, " : "") + "осталось ≈ " + fmtQ(u.l * p.pk, p.u) + ((p.packs || 1) > 1 && u.l <= 0.02 ? ", открою новую упаковку" : "") + "</span>";
      if (!u.gone && p.t !== "can" && p.t !== "count") h += '<span style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px">' + [[0.1, "Нет"], [0.35, "Мало"], [0.6, "½"], [1, "Полная"]].map((o) => '<button class="chip' + (Math.abs((u.l || 0) - o[0]) < 0.13 ? " on" : "") + '" style="min-height:34px;padding:0 2px;font-size:12px" data-a="ckLevel" data-id="' + pid + '" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</span>";
      h += '</span><button class="chip' + (u.gone ? " on" : "") + '" style="min-height:34px;padding:0 8px;font-size:12px" data-a="ckGone" data-id="' + pid + '">' + (u.gone ? "Вернуть" : "Всё") + "</button></div>";
    });
  }
  h += '<div class="btns"><button class="btn" data-a="close">Отмена</button><button class="btn acc" style="flex:1.3" data-a="ckSave">Готово</button></div>';
  return h;
}

/* ---------- настройки и синхронизация ---------- */
function vSettings() {
  let h = '<button class="btn" style="align-self:flex-start;min-height:40px;font-size:14px;gap:6px;padding:0 12px 0 8px" data-a="go" data-v="' + (ui.prevView || "cook") + '">' + ICON.back + "Назад</button><h1>Настройки</h1>";
  h += '<section class="card big"><h3>☁︎ Синхронизация</h3>';
  if (!syncConfigured()) h += '<p class="p">Сервер ещё не подключён: в файл index.html не вписан адрес Supabase. Всё работает и без него — данные хранятся на этом телефоне. Как подключить — в ИНСТРУКЦИИ.</p>';
  else if (!SYN.uid) h += '<p class="p">Войди, чтобы данные хранились на сервере и были одинаковыми на телефоне и компьютере. То, что уже есть на этом устройстве, никуда не денется.</p><label class="lbl">Почта<input class="in" id="syE" type="email" autocomplete="email" inputmode="email" placeholder="name@mail.ru"></label><label class="lbl">Пароль<input class="in" id="syP" type="password" autocomplete="current-password" placeholder="Не меньше 6 символов"></label><p class="small" id="syErr" style="color:#C2452F;margin:0"></p><div class="btns"><button class="btn" data-a="syLogin" data-v="new">Создать аккаунт</button><button class="btn acc" data-a="syLogin" data-v="">Войти</button></div>';
  else if (!SYN.hh) h += '<p class="p">Вошла как <b>' + esc(SYN.email) + '</b>. Осталось создать «дом» — общее хранилище. Если «Кладовую» уже завёл кто-то из семьи, введи его код.</p><button class="btn acc" data-a="syCreate">Создать мой дом и выгрузить данные</button><label class="lbl">Или код приглашения<input class="in" id="syCode" placeholder="Например, A1B2C3" autocapitalize="characters"></label><button class="btn" data-a="syJoin">Присоединиться по коду</button><p class="small" id="syErr" style="color:#C2452F;margin:0"></p><button class="btn ghost" data-a="syLogout">Выйти</button>';
  else h += '<p class="p">Вошла как <b>' + esc(SYN.email) + "</b>. Статус: " + ({ ok: "всё синхронизировано ✓", busy: "синхронизирую…", offline: "нет связи — синхронизирую позже", error: "ошибка: " + esc(syncErr), off: "выключено" }[syncState] || "") + "</p>" + (syncInfo ? '<p class="p">Код приглашения для семьи: <b style="font-size:18px;letter-spacing:.1em">' + esc(syncInfo.code) + "</b></p>" : "") + '<div class="btns"><button class="btn" data-a="syNow">Синхронизировать</button><button class="btn ghost" style="min-height:48px" data-a="syLogout">Выйти</button></div>';
  h += "</section>";
  h += '<section class="card big"><h3>Шеф (ИИ)</h3><p class="p">' + (aiOn() ? "Подключён (YandexGPT). Составляет меню, подсказывает, что поесть, читает чеки. «Придумать с Шефом» — ещё в конструкторе и рецептах, «Распознать с Шефом» — у продуктов не из справочника. Работает, когда ты вошла в ☁︎." : "Не подключён. Как подключить YandexGPT — в ИНСТРУКЦИИ, раздел про Yandex Cloud.") + '</p><label class="lbl">Мои вкусы — Шеф учитывает их в каждом рецепте<textarea class="in" id="prefsTA" data-in="prefs" rows="7" style="padding:10px 14px;font-size:14px;font-weight:600;line-height:1.45;min-height:150px">' + esc(getPrefs()) + '</textarea></label><label class="lbl">Что ест муж — для ужинов на двоих<textarea class="in" id="prefs2TA" data-in="prefs2" rows="3" style="padding:10px 14px;font-size:14px;font-weight:600;line-height:1.45;min-height:80px">' + esc(getPrefs2()) + "</textarea></label></section>";
  h += '<section class="card big"><h3>Резервная копия</h3><p class="p">Файл со всеми продуктами, рецептами, дневником и закупками. Удобно перед большими изменениями.</p><div class="btns"><button class="btn" data-a="exportJSON">Скачать копию</button><label class="btn" style="cursor:pointer">Загрузить<input type="file" accept="application/json,.json" data-ch="importJSON" style="display:none"></label></div></section>';
  h += '<section class="card big"><h3>Пример данных</h3><p class="p">Положит в холодильник, морозилку и кладовку продукты из макета — чтобы посмотреть, как всё работает. Потом лишнее можно отметить «Закончилось».</p><button class="btn" data-a="sample">Загрузить пример</button></section>';
  h += '<p class="small soft" style="margin:0">Кладовая · версия 2.0 · продуктов: ' + S.prods.length + ", рецептов: " + S.recs.length + ", записей в дневнике: " + S.diary.length + "</p>";
  return h;
}

/* ---------- отрисовка ---------- */
function viewHTML() { if (ui.view === "cook" || ui.view === "today" || ui.view === "menu") return vMenu3(); if (ui.view === "chat") return vChat3(); if (ui.view === "home" || ui.view === "storage") return vHome3(); if (ui.view === "shop") return vShop3(); if (ui.view === "builder") return backBtn() + vBuilder(); if (ui.view === "recipes" && !ui.r.open) return backBtn() + vRecipes(); return ui.view === "builder" ? vBuilder() : ui.view === "recipes" ? vRecipes() : ui.view === "diary" ? vDiary() : ui.view === "shop" ? vShop() : ui.view === "settings" ? vSettings() : vStorage(); }
function sheetHTML() {
  const sh = ui.sheet; let body = "";
  if (sh.type === "prod") body = shProd2(sh); else if (sh.type === "add") body = shAdd2(sh); else if (sh.type === "cook") body = shCook(sh); else if (sh.type === "cookMiss") body = shCookMiss(sh);
  else if (sh.type === "dAdd") body = shDiaryAdd(sh); else if (sh.type === "share") body = shShare(sh); else if (sh.type === "aiRec") body = shAiRec(sh); else if (sh.type === "photo") body = shPhoto(sh); else if (sh.type === "mealRec") body = shMealRec(sh); else if (sh.type === "mealEdit") body = shMealEdit(sh); else if (sh.type === "addMenu") body = shAddMenu(); else if (sh.type === "shopItem") body = shShopItem(sh); else if (sh.type === "dishMore") body = shDishMore(sh); else if (sh.type === "dishAsk") body = shDishAsk(sh); else if (sh.type === "chatGuard") body = shChatGuard(sh); else if (sh.type === "chatHist") body = shChatHist(sh); else if (sh.type === "toMenu") body = shToMenu(sh); else if (sh.type === "now") body = shNow(sh);
  else if (sh.type === "saveRec") body = '<h2>Сохранить рецепт</h2><label class="lbl">Название<input class="in" id="srName" data-in="srName" value="' + esc(sh.name) + '"></label><div class="btns"><button class="btn" data-a="close">Отмена</button><button class="btn acc" data-a="srSave">Сохранить</button></div>';
  else if (sh.type === "gone") body = "<h2>" + esc(sh.name) + ' закончилось</h2><p class="p">Добавить в список покупок?</p><div class="btns"><button class="btn" data-a="close">Нет</button><button class="btn acc" data-a="goneShop">Да, в закупки</button></div>';
  else if (sh.type === "confirm") body = "<h2>" + esc(sh.title) + '</h2><p class="p">' + esc(sh.text) + '</p><div class="btns"><button class="btn" data-a="close">Отмена</button><button class="btn acc" data-a="confirmYes">' + esc(sh.yes) + "</button></div>";
  if (!body) { ui.sheet = null; return ""; }
  return '<button class="backdrop" data-a="close" aria-label="Закрыть"></button><div class="sheet" role="dialog" aria-modal="true">' + body + "</div>";
}
function render() {
  if (!ready) return;
  try { if (S.shop && dedupeShop()) commit(true); } catch (e) {}
  const ae = document.activeElement, fid = ae && ae.id && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA") ? ae.id : null;
  let selS = null; try { selS = fid ? ae.selectionStart : null; } catch (e) {}
  const sc = $("#scroller"), key = ui.view + (ui.view === "recipes" && ui.r.open ? ":" + ui.r.open : "");
  if (sc && ui._key) ui.scrolls[ui._key] = sc.scrollTop;
  const shEl = $("#sheet .sheet"), shTop = shEl ? shEl.scrollTop : 0, shKey = ui.sheet ? ui.sheet.type + (ui.sheet.id || "") : null;
  $("#app").innerHTML = '<main class="scroll" id="scroller">' + viewHTML() + "</main>" + navHTML();
  $("#sheet").innerHTML = ui.sheet ? sheetHTML() : "";
  const nsc = $("#scroller"); if (nsc) nsc.scrollTop = ui.scrolls[key] || 0; ui._key = key;
  const nsh = $("#sheet .sheet"); if (nsh && shKey === ui._shKey) nsh.scrollTop = shTop; ui._shKey = shKey;
  if (fid) { const n = document.getElementById(fid); if (n) { try { n.focus({ preventScroll: true }); if (selS != null && n.setSelectionRange) n.setSelectionRange(selS, selS); } catch (e) {} } }
}
function closeSheet() { ui.sheet = null; render(); }

// На iPhone клавиатура уменьшает visualViewport, но не область fixed-элементов.
function syncSheetViewport() {
  const vp = window.visualViewport;
  const height = vp ? vp.height : window.innerHeight;
  const bottom = vp ? Math.max(0, window.innerHeight - vp.height - vp.offsetTop) : 0;
  document.documentElement.style.setProperty("--sheet-bottom", bottom + "px");
  document.documentElement.style.setProperty("--sheet-max-height", Math.max(0, height * 0.92) + "px");
  const active = document.activeElement;
  const sheet = active && active.closest && active.closest(".sheet");
  if (sheet && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
    const field = active.getBoundingClientRect(), bounds = sheet.getBoundingClientRect();
    if (field.bottom > bounds.bottom - 16) sheet.scrollTop += field.bottom - bounds.bottom + 16;
    else if (field.top < bounds.top + 16) sheet.scrollTop -= bounds.top + 16 - field.top;
  }
}
function scheduleSheetViewport() { requestAnimationFrame(syncSheetViewport); }
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", scheduleSheetViewport);
  window.visualViewport.addEventListener("scroll", scheduleSheetViewport);
}
window.addEventListener("resize", scheduleSheetViewport);
document.addEventListener("focusin", scheduleSheetViewport);
syncSheetViewport();

/* ---------- действия ---------- */
const A = {
  go(d) { ui.undo = null; if (["settings", "builder", "recipes", "diary"].indexOf(d.v) >= 0 && ui.view !== d.v) ui.prevView = ui.view; ui.view = d.v; ui.sheet = null; if (d.v === "recipes") ui.r.open = ui.r.open; render(); if (d.v === "settings") loadSyncInfo(); },
  close() { closeSheet(); },
  place(d) { ui.place = d.v; ui.onlySoon = false; render(); },
  onlySoon() { ui.onlySoon = !ui.onlySoon; if (ui.onlySoon) ui.storageZones[ui.place] = "all"; render(); },
  storageZone(d) { ui.storageZones[ui.place] = d.id; ui.scrolls.storage = 0; const sc = $("#scroller"); if (sc) sc.scrollTop = 0; render(); },
  expZone(d) { ui.exp[d.id] = !ui.exp[d.id]; render(); },
  prod(d) { ui.sheet = { type: "prod", id: d.id }; render(); },
  pCount(d) { const p = prodById(ui.sheet.id); p.have = Math.max(0, Math.min(p.max + 20, p.have + Number(d.v))); if (p.have > p.max) p.max = p.have; commit(); },
  pLevel(d) { const p = prodById(ui.sheet.id); p.l = Number(d.v); commit(); },
  pExpQuick(d) { const p = prodById(ui.sheet.id); p.exp = d.v ? addDays(today(), Number(d.v)) : null; commit(); },
  pZone(d) { const p = prodById(ui.sheet.id); p.zone = d.v; if (p.d) learn(p.d, { z: d.v }); commit(); toast("Переложила: " + zoneLabel(zoneById(d.v))); },
  pTara(d) { const p = prodById(ui.sheet.id); const t = d.id; if (t === p.t) return; if (t === "count") { p.have = p.have || 1; p.max = p.max || p.have; } p.t = t; if (p.d) learn(p.d, { t: t }); commit(); },
  pShop() { const p = prodById(ui.sheet.id); const ex = S.shop.find((x) => !x.done && (x.pid === p.id || (p.d && x.d === p.d))); if (ex) S.shop.splice(S.shop.indexOf(ex), 1); else shopAdd({ name: p.name, d: p.d, pid: p.id, cat: p.d && DICT[p.d] ? DICT[p.d].cat : "other", why: [["low", "заканчивается"]] }); commit(); },
  pPacks(d) { const p = prodById(ui.sheet.id); p.packs = Math.max(1, Math.min(50, (p.packs || 1) + Number(d.v))); commit(); },
  pU(d) { const p = prodById(ui.sheet.id); p.u = d.v; commit(); },
  pGone() { const p = prodById(ui.sheet.id); if (p.t !== "count" && (p.packs || 1) > 1) { p.packs -= 1; p.l = 1; commit(); toast("Открыла новую упаковку · всего осталось " + p.packs); return; } S.prods.splice(S.prods.indexOf(p), 1); const inShop = S.shop.some((x) => !x.done && (x.pid === p.id || (p.d && x.d === p.d))); ui.sheet = inShop ? null : { type: "gone", name: p.name, d: p.d }; commit(); },
  goneShop() { const sh = ui.sheet; shopAdd({ name: sh.name, d: sh.d, why: [["low", "закончилось"]] }); ui.sheet = null; commit(); toast("Добавила в закупки: " + sh.name); },
  add(d) { ui.sheet = { type: "add", q: "", pick: null, preset: d.z || null }; render(); setTimeout(() => { const i = $("#addQ"); if (i) i.focus(); }, 60); },
  addPick(d) { const sh = ui.sheet; const u0 = d.v.indexOf("uc:") === 0 ? learned(d.v) : null; const dd = u0 ? { id: d.v, n: u0.name, t: u0.t, c: u0.c, z: u0.z, cell: u0.cell, custom: true } : DICT[d.v]; const L = u0 && u0.link && DICT[u0.link] ? DICT[u0.link] : null; const df = dd.custom ? { t: dd.t, z: dd.z, n0: L ? (L.n0 || 1) : 1, s: L ? L.s : 0 } : dictDefaults(dd);
    const PK = L || (dd.custom ? null : dd); const sr = nearestSrok(df.s);
    Object.assign(sh, { pick: dd, link: L ? L.id : null, q: dd.n, tara: df.t, taraDef: df.t, zone: sh.preset || df.z, level: 1, have: df.n0 || 1, srok: sr, exp: df.s && df.s < 999 ? addDays(today(), df.s) : (sr ? addDays(today(), sr) : null), srokDef: df.s && df.s < 999 ? df.s : 0, packs: 1, pk: (u0 && u0.pk) || (PK && PK.pk) || null, pkDef: PK && PK.pk || 0, u: (u0 && u0.u) || (PK && PK.u) || "г" }); render(); },
  addLink(d) { const sh = ui.sheet; if (sh.link === d.v) { sh.link = null; render(); return; } sh.link = d.v; const df = dictDefaults(DICT[d.v]); Object.assign(sh, { tara: df.t, taraDef: df.t, zone: sh.preset || df.z, have: df.n0 || 1, srok: nearestSrok(df.s), exp: df.s && df.s < 999 ? addDays(today(), df.s) : null, srokDef: df.s && df.s < 999 ? df.s : 0, pk: sh.pk || DICT[d.v].pk || null, pkDef: DICT[d.v].pk || 0, u: DICT[d.v].u || sh.u }); if (df.cell) sh.pick.cell = df.cell; if (!sh.pick.c || sh.pick.c === "#C9B79A") sh.pick.c = DICT[d.v].c; render(); },
  pLink(d) { const p = prodById(ui.sheet.id); p.d = p.d === d.v ? null : d.v; if (p.d) { learnLink(p.name, p.d); if (DICT[p.d].cell && p.t === "count") p.cell = DICT[p.d].cell; } commit(); },
  aiProduct() { aiProduct(); },
  phCount(d) { const it = ui.sheet.items[Number(d.i)]; it.count = Math.max(1, Math.min(30, it.count + Number(d.v))); render(); },
  phCommit() {
    const sh = ui.sheet; const added = [];
    sh.items.filter((x) => x.on).forEach((it) => {
      const id = it.same || aiSaveProduct(it.name, it.raw);
      const dd = DICT[id];
      const t = it.t === "count" || dd.t === "count" ? "count" : it.t;
      S.prods.push(makeProd({ name: it.name, d: id, t: t, c: dd.c, cell: dd.cell, zone: it.zone, l: 1, have: t === "count" ? (dd.n0 || 1) * it.count : undefined, max: t === "count" ? (dd.n0 || 1) * it.count : undefined, exp: it.exp, packs: t === "count" ? 1 : it.count, pk: t === "count" ? null : it.pk, u: it.u }));
      added.push(it.name + (it.count > 1 ? " ×" + it.count : ""));
    });
    let struck = [];
    { const ids = sh.items.filter((x) => x.on && x.shop).map((x) => x.shop); struck = S.shop.filter((x) => ids.indexOf(x.id) >= 0).map((x) => x.name.toLowerCase()); S.shop = S.shop.filter((x) => ids.indexOf(x.id) < 0); }
    if (sh.receipt && sh.leftOn !== false) { const leftIt = S.shop.filter((x) => x.done); if (leftIt.length) { added.push.apply(added, unpackShop(leftIt)); S.shop = S.shop.filter((x) => !x.done); } }
    ui.sheet = null; if (!sh.receipt) ui.view = "home"; commit(); toast("Положила домой: " + added.join(", ") + (struck.length ? ". Вычеркнула из покупок: " + struck.join(", ") : ""));
  },
  phLeft() { ui.sheet.leftOn = ui.sheet.leftOn === false; render(); },
  aiRec() { ui.sheet = { type: "aiRec", wish: "", mode: ui.view === "builder" && ui.b.mode === "ideas" ? "ideas" : "stock" }; render(); },
  aiMode(d) { ui.sheet.mode = d.v; render(); },
  aiGo() { aiRecipe(); },
  aiSave() { const r = ui.sheet.res; if (!r) return; S.recs.unshift(aiToRecipe(r)); ui.sheet.saved = true; commit(); toast("Сохранила в рецепты: " + r.name); },
  aiBuild() { const r = ui.sheet.res; ui.b.name = r.name; ui.b.items = r.ings.filter((i) => i.d && i.g && DICT[i.d] && DICT[i.d].slot).map((i) => ({ d: i.d, g: i.g })); ui.b.mode = "ideas"; ui.view = "builder"; ui.sheet = null; render(); },
  addCustom() { const sh = ui.sheet, q = sh.q.trim(); const name = cap(q); Object.assign(sh, { cat: "other", pick: { id: "uc:" + q.toLowerCase(), n: name, t: "jar", c: "#C9B79A", custom: true }, q: name, tara: "jar", taraDef: "jar", zone: sh.preset || "f1", level: 1, have: 1, srok: 7, exp: addDays(today(), 7), srokDef: 0, packs: 1, pk: null, pkDef: 0, u: "г" }); render(); },
  addTara(d) { const sh = ui.sheet; sh.tara = d.id; if (d.id === "count" && !sh.have) sh.have = 1; render(); },
  addZone(d) { ui.sheet.zone = d.v; render(); },
  addLevel(d) { ui.sheet.level = Number(d.v); render(); },
  addCount(d) { ui.sheet.have = Math.max(1, Math.min(30, ui.sheet.have + Number(d.v))); render(); },
  addSrok(d) { const v = Number(d.v); ui.sheet.srok = v; ui.sheet.exp = v ? addDays(today(), v) : null; render(); },
  addPacks(d) { ui.sheet.packs = Math.max(1, Math.min(50, ui.sheet.packs + Number(d.v))); render(); },
  addU(d) { ui.sheet.u = d.v; render(); },
  addCommit() {
    const sh = ui.sheet, dd = sh.pick;
    const p = makeProd({ name: dd.n, d: dd.custom ? null : dd.id, t: sh.tara, c: dd.c, cell: dd.cell, zone: sh.zone, l: sh.level, have: sh.have, max: sh.have, exp: sh.exp || null, packs: sh.tara === "count" ? 1 : sh.packs, pk: sh.tara === "count" ? null : sh.pk, u: sh.u });
    S.prods.push(p);
    if (sh.link) { p.d = sh.link; }
    if (dd.custom) learnCustom(dd, sh); else { const df = dictDefaults(dd); if (sh.tara !== df.t || (!sh.preset && sh.zone !== df.z)) learn(dd.id, { t: sh.tara, z: sh.zone }); }
    if (dd.custom && sh.pk) { const u = learned("uc:" + dd.n.toLowerCase()); if (u) { u.pk = sh.pk; u.u = sh.u; } }
    if (dd.custom && sh.cat) p.cat = sh.cat;
    const hit = S.shop.filter((x) => (p.d && x.d === p.d) || nameMatch(x.name, p.name) || (x.alt && nameMatch(x.alt, p.name)));
    if (hit.length) S.shop = S.shop.filter((x) => hit.indexOf(x) < 0);
    ui.view = "home"; ui.sheet = null; commit(); toast("Добавила: " + p.name + (p.packs > 1 ? " ×" + p.packs : "") + (hit.length ? ". Вычеркнула из покупок" : ""));
  },
  sample() { loadSample(); },
  /* конструктор */
  bMode(d) { ui.b.mode = d.v; ui.b.open = null; render(); },
  bPreset(d) { const x = bPresets()[Number(d.v)]; if (!x) return; ui.b.name = x.p.name; ui.b.items = x.p.items.map((i) => ({ d: i[0], g: i[1] })); ui.b.open = null; render(); const sc = $("#scroller"); if (sc) sc.scrollTop = 0; },
  bOil(d) { ui.b.oil = Number(d.v); render(); },
  bHints() { ui.b.allHints = !ui.b.allHints; render(); },
  bSlot(d) { ui.b.open = ui.b.open === d.v ? null : d.v; render(); },
  bAdd(d) { if (!ui.b.items.some((x) => x.d === d.v)) ui.b.items.push({ d: d.v, g: DICT[d.v].g || 50 }); render(); },
  bDel(d) { ui.b.items = ui.b.items.filter((x) => x.d !== d.v); render(); },
  bG(d) { const x = ui.b.items.find((y) => y.d === d.v); if (x) { x.g = Math.max(0, x.g + Number(d.d)); render(); } },
  bClear() { ui.b.items = []; ui.b.name = null; render(); },
  bBuy() { const C = bCalc(); const buy = C.items.filter((x) => stockOf(x.d) === "no"); const name = autoName(C); buy.forEach((x) => shopAdd({ d: x.d, qty: x.g + " г", why: [["idea", name]] })); commit(); toast("Добавила в закупки: " + buy.length + " " + plural(buy.length, "продукт", "продукта", "продуктов")); },
  bSave2() { const r = builderToRes(); if (recState(r) === "same") return; recSave(r); },
  bSave() { ui.sheet = { type: "saveRec", name: autoName(bCalc()) }; render(); },
  srSave() {
    const C = bCalc(), ST = bSteps(C); let name = (ui.sheet.name || "").trim() || autoName(C); if (S.recs.some((r) => r.name === name)) name += " (мой вариант)";
    const k = Math.round(C.tot.k / 5) * 5;
    S.recs.unshift({ id: "r-" + uid(), name: name, rating: "new", time: ST.mins, serv: "1 порция", kcal: "≈ " + k, kmax: k, p: Math.round(C.tot.p), tags: ST.steps.some((s) => /Аэрогриль/.test(s.device || "")) ? ["airfryer"] : [], src: "конструктор", note: "Сохранён из конструктора.",
      ings: C.items.map((x) => ({ n: DICT[x.d].n, q: x.d === "eggs" ? Math.max(1, Math.round(x.g / 50)) + " шт." : x.g + " г", d: x.d, g: x.g })), steps: ST.steps.map((s) => [s.text, s.device || "", s.tip || ""]) });
    ui.sheet = null; commit(); toast("Сохранила в рецепты: " + name);
  },
  bCook() { const C = bCalc(); openCook({ name: autoName(C), kcal: Math.round(C.tot.k / 5) * 5, p: Math.round(C.tot.p), cols: C.items.map((x) => DICT[x.d].c), ings: C.items.map((x) => DICT[x.d].n + " " + x.g + " г").join(", "), uses: C.items.flatMap((x) => DICT[x.d].virtual ? DICT[x.d].needs.map((n) => ({ d: n, g: 0 })) : [{ d: x.d, g: x.g }]), ds: C.items.map((x) => x.d), src: "Из конструктора" }); },
  /* рецепты */
  recF(d) { ui.r.filter = d.v; render(); },
  openRec(d) { ui.r.open = d.id; ui.view = "recipes"; ui.sheet = null; render(); },
  recBack() { ui.r.open = null; render(); },
  recRate(d) { const r = S.recs.find((x) => x.id === ui.r.open); r.rating = r.rating === d.v ? null : d.v; commit(); },
  recBuy() { const r = S.recs.find((x) => x.id === ui.r.open); const m = recMissing(r); const allIn = m.every((i) => S.shop.some((s) => !s.done && s.d === i.d)); if (allIn) { S.shop = S.shop.filter((s) => s.done || !m.some((i) => i.d === s.d)); } else m.forEach((i) => shopAdd({ d: i.d, qty: i.q, why: [["recipe", r.name.length > 34 ? r.name.slice(0, 32) + "…" : r.name]] })); commit(); },
  recToBuilder() { const r = S.recs.find((x) => x.id === ui.r.open); ui.b.name = r.name; ui.b.items = r.ings.filter((i) => i.d && i.g && DICT[i.d] && DICT[i.d].slot).map((i) => ({ d: i.d, g: i.g })); ui.b.mode = recMissing(r).length ? "ideas" : "stock"; ui.view = "builder"; render(); },
  cmBought() { const o = ui.sheet.o; o.miss.forEach((n) => homeAddName(n)); o.missOk = true; openCook(o); },
  cmWithout() { const o = ui.sheet.o; o.missOk = true; openCook(o); },
  cmShop() { const o = ui.sheet.o; let n = 0; o.miss.forEach((x) => { if (shopAdd({ name: cap(x), cat: "other", why: [["manual", "для «" + o.name + "»"]] }) !== false) n++; }); ui.sheet = null; commit(); toast(n ? "Добавила в покупки: " + n : "Уже есть в покупках"); },
  recCook() { const r = S.recs.find((x) => x.id === ui.r.open); openCook({ miss: recMissing(r).map((i) => i.n), name: r.name, kcal: avgNums(r.kcal), p: r.p, cols: recCols(r), ings: r.ings.map((i) => i.n + " " + i.q).join(", "), uses: r.ings.filter((i) => i.d && !STAPLES[i.d]).map((i) => ({ d: i.d, g: i.g || 0 })), ds: r.ings.filter((i) => i.d && i.g).map((i) => i.d), recId: r.id, src: "Из рецептов" }); },
  recDel() { const r = S.recs.find((x) => x.id === ui.r.open); ui.sheet = { type: "confirm", title: "Удалить рецепт?", text: "«" + r.name + "» пропадёт из книги рецептов. Записи в дневнике останутся.", yes: "Удалить", act: "recDelYes" }; render(); },
  confirmYes() {
    const act = ui.sheet.act; ui.sheet = null;
    if (act === "recDelYes") { S.recs = S.recs.filter((x) => x.id !== ui.r.open); ui.r.open = null; commit(); }
    else if (act === "shClearYes") { S.shop = []; commit(); toast("Список покупок очищен"); }
    else if (act === "pmClearYes") { const p = getPlan(); if (p) planBuyDrop(allKeys(p)); S.udict = S.udict.filter((x) => x.id !== "plan"); ui.pm.open = false; commit(); toast("Меню очищено"); }
    else if (act === "homeClearYes") { const n = S.prods.length; S.prods = []; commit(); toast("Убрала все продукты: " + n); }
    else if (act === "homeExpYes") { const old = S.prods.filter((p) => p.exp && diffDays(today(), p.exp) < 0); S.prods = S.prods.filter((p) => old.indexOf(p) < 0); commit(); toast("Убрала просроченное: " + old.length); }
    else render();
  },
  shClear() { ui.sheet = { type: "confirm", title: "Очистить список покупок?", text: "Уберу все позиции — и некупленные, и отмеченные.", yes: "Очистить", act: "shClearYes" }; render(); },
  pmClear() { ui.sheet = { type: "confirm", title: "Очистить меню?", text: "Меню пропадёт, а из покупок уберу то, что было нужно только для него. Купленное и добавленное вручную останется.", yes: "Очистить", act: "pmClearYes" }; render(); },
  homeClear() { ui.sheet = { type: "confirm", title: "Очистить всё, что дома?", text: "Удалю все продукты из списка «Дома». Это нельзя отменить — разве что из резервной копии в настройках.", yes: "Удалить всё", act: "homeClearYes" }; render(); },
  homeExp() { ui.sheet = { type: "confirm", title: "Убрать просроченное?", text: "Удалю продукты, у которых срок уже прошёл.", yes: "Убрать", act: "homeExpYes" }; render(); },
  buildWith(d) { ui.b.name = null; if (!ui.b.items.some((x) => x.d === d.v)) ui.b.items.push({ d: d.v, g: DICT[d.v].g || 50 }); ui.view = "builder"; ui.sheet = null; render(); },
  /* приготовила */
  ckMeal(d) { ui.sheet.meal = d.v; render(); },
  ckRate(d) { ui.sheet.rate = ui.sheet.rate === d.v ? null : d.v; render(); },
  ckCount(d) { const u = ui.sheet.upd[d.id], p = prodById(d.id); u.have = Math.max(0, Math.min(p.max, u.have + Number(d.v))); render(); },
  ckLevel(d) { const u = ui.sheet.upd[d.id]; u.l = Number(d.v); u.auto = false; render(); },
  ckGone(d) { const u = ui.sheet.upd[d.id]; u.gone = !u.gone; render(); },
  ckSave() {
    const sh = ui.sheet;
    logEv("cook", "Приготовила: " + sh.name); S.diary.push({ id: uid(), date: today(), meal: sh.meal, time: nowHM(), name: sh.name, kcal: sh.kcal || 0, p: sh.p || 0, cols: sh.cols || [], ings: sh.ings || "", ds: sh.ds || [], rate: sh.rate || "none", src: sh.src || "", t: Date.now() });
    const gone = [];
    Object.keys(sh.upd).forEach((pid) => { const p = prodById(pid), u = sh.upd[pid]; if (!p) return; if (!u.gone && p.t !== "count" && (p.packs || 1) > 1 && u.l != null && u.l <= 0.02) { p.packs -= 1; p.l = 1; return; }
      if (u.gone || (p.t === "count" && u.have <= 0) || (p.t !== "count" && p.t !== "can" && u.l != null && u.l <= 0.02)) { S.prods.splice(S.prods.indexOf(p), 1); gone.push(p); } else { if (u.have != null) p.have = u.have; if (u.l != null) p.l = u.l; } });
    if (sh.plan) { const pm = planMeal(sh.plan[0], sh.plan[1]); if (pm) { pm.done = true; const n = (pm.portions || 1) - 1; if (n > 0) { const np = makeProd({ name: pm.name, t: "count", have: n, max: n, zone: "f1", exp: addDays(today(), 3), cat: "ready" }); np.cat = "ready"; S.prods.push(np); } } }
    if (sh.recId && sh.rate) { const r = S.recs.find((x) => x.id === sh.recId); if (r) r.rating = sh.rate; }
    gone.forEach((p) => shopAdd({ name: p.name, d: p.d, why: [["low", "закончилось"]] }));
    ui.sheet = null; commit(); toast("Готово, приятного аппетита!" + (gone.length ? " Закончилось — добавила в покупки: " + gone.map((p) => p.name.toLowerCase()).join(", ") : ""));
  },
  /* дневник */
  dDay(d) { ui.dy.date = d.v; ui.dy.open = null; render(); },
  dWeek(d) { ui.dy.date = addDays(ui.dy.date, Number(d.v)); render(); },
  dOpen(d) { ui.dy.open = ui.dy.open === d.id ? null : d.id; render(); },
  dDel(d) { S.diary = S.diary.filter((e) => e.id !== d.id); commit(); },
  dAdd(d) { ui.sheet = { type: "dAdd", meal: d.v, tab: "quick" }; render(); },
  daTab(d) { ui.sheet.tab = d.v; render(); },
  daQuick(d) { const sh = ui.sheet, q = sh._quick[Number(d.v)]; if (!q) return; const e = q.k === "d" ? Object.assign(clone(q.e), { id: uid(), rate: "none" }) : { id: uid(), name: q.r.name, kcal: avgNums(q.r.kcal), p: q.r.p, cols: recCols(q.r), ings: q.r.ings.map((i) => i.n + " " + i.q).join(", "), ds: q.r.ings.filter((i) => i.d && i.g).map((i) => i.d), src: "Из рецептов", rate: "none" }; Object.assign(e, { date: ui.dy.date, meal: sh.meal, time: ui.dy.date === today() ? nowHM() : "", t: Date.now() }); S.diary.push(e); ui.sheet = null; commit(); },
  daManual() { const sh = ui.sheet; const name = (sh.name || "").trim(); if (!name) { toast("Впиши, что ела"); return; } S.diary.push({ id: uid(), date: ui.dy.date, meal: sh.meal, time: ui.dy.date === today() ? nowHM() : "", name: name, kcal: parseInt(sh.k, 10) || 0, p: parseInt(sh.p, 10) || 0, cols: ["#E8D9B5"], ings: "", ds: [], rate: "none", src: "Вручную", t: Date.now() }); ui.sheet = null; commit(); },
  /* закупки */
  shAdd() { const name = ui.sh.draft.trim(); if (!name) return; const q = name.toLowerCase(); const d = DICT_LIST.find((x) => !x.virtual && (x.n.toLowerCase() === q || (x.syn || "").split(" ").indexOf(q) >= 0 || x.n.toLowerCase().indexOf(q) === 0)); const kn = knownList().find((x) => x.n.toLowerCase() === q); const cat = d ? d.cat : kn ? kn.cat : "other"; shopAdd({ name: cap(name), d: d ? d.id : null, cat: cat, why: [["manual", "добавлено вручную"]] }); remember(name, cat); ui.sh.draft = ""; commit(); if (cat === "other") { const it = S.shop.find((x) => !x.done && x.name === cap(name)); if (it) shGuessCat(it); } },
  shPick(d) { const dd = DICT_LIST.find((x) => !x.virtual && x.n === d.v); shopAdd({ name: d.v, d: dd ? dd.id : null, cat: d.c || "other", why: [["manual", "добавлено вручную"]] }); remember(d.v, d.c); ui.sh.draft = ""; commit(); setTimeout(() => { const i = $("#shDraft"); if (i) i.focus(); }, 50); },
  shDel(d) { S.shop = S.shop.filter((x) => x.id !== d.id); commit(); },
  shOpt() { ui.sh.hideOpt = !ui.sh.hideOpt; render(); },
  shUnpack() {
    const done = S.shop.filter((x) => x.done); const placed = unpackShop(done);
    S.shop = S.shop.filter((x) => !x.done); commit(); toast("Положила домой: " + placed.join(", ") + ". Сроки поставила примерные — поправь в «Дома», если нужно.");
  },
  share() { ui.sheet = { type: "share", notes: false, opt: true, copied: false }; render(); },
  shrNotes() { ui.sheet.notes = !ui.sheet.notes; ui.sheet.copied = false; render(); },
  shrOpt() { ui.sheet.opt = !ui.sheet.opt; ui.sheet.copied = false; render(); },
  shrCopy() { const t = ui.sheet._text; const done = () => { ui.sheet.copied = true; render(); }; try { navigator.clipboard.writeText(t).then(done, () => { fallbackCopy(t); done(); }); } catch (e) { fallbackCopy(t); done(); } },
  shrSend() { const t = ui.sheet._text; if (navigator.share) navigator.share({ title: "Список покупок", text: t }).catch(() => {}); else { fallbackCopy(t); ui.sheet.copied = true; render(); toast("Меню «Поделиться» недоступно — скопировала текст"); } },
  /* настройки */
  exportJSON() { const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "kladovaya-" + today() + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); },
  syLogin(d) { const e = ($("#syE") || {}).value || "", p = ($("#syP") || {}).value || ""; const er = $("#syErr"); if (er) er.textContent = "…"; syncLogin(e.trim(), p, d.v === "new").then(() => render(), (x) => { const el = $("#syErr"); if (el) el.textContent = ruErr(x); }); },
  syCreate() { syncCreate().then(() => render(), (x) => { const el = $("#syErr"); if (el) el.textContent = ruErr(x); }); },
  syJoin() { const c = (($("#syCode") || {}).value || "").trim().toUpperCase(); if (!c) return; syncJoin(c).then(() => render(), (x) => { const el = $("#syErr"); if (el) el.textContent = ruErr(x); }); },
  syLogout() { syncLogout().then(() => render()); },
  syNow() { syncNow(); }
};
const IN = {
  addQ(v) { const sh = ui.sheet; sh.q = v; if (sh.pick) { sh.pick = null; render(); return; } const box = $("#addSugg"); if (box) box.innerHTML = addSuggHTML(sh); },
  pName(v) { const p = prodById(ui.sheet.id); if (p && v.trim()) { p.name = v.trim(); commit(true); } },
  recQ(v) { ui.r.q = v; const box = $("#recList"); if (box) box.innerHTML = recListHTML(); },
  srName(v) { ui.sheet.name = v; },
  daName(v) { ui.sheet.name = v; }, daK(v) { ui.sheet.k = v; }, daP(v) { ui.sheet.p = v; },
  shDraft(v) { ui.sh.draft = v; const el = $("#shSugg"); if (el) el.innerHTML = shSuggHTML(v); },
  siAlt(v) { ui.sheet.alt = v; const el = $("#siSugg"); if (el) el.innerHTML = siSuggHTML(v); },
  aiWish(v) { if (ui.sheet) ui.sheet.wish = v; },
  phName(v, el) { const it = ui.sheet.items[Number(el.dataset.i)]; if (it) it.name = v; },
  prefs2(v) { let u = S.udict.find((x) => x.id === "prefs2"); if (!u) { u = { id: "prefs2" }; S.udict.push(u); } u.text = v; clearTimeout(IN.t); IN.t = setTimeout(() => commit(true), 800); },
  prefs(v) { let u = S.udict.find((x) => x.id === "prefs"); if (!u) { u = { id: "prefs" }; S.udict.push(u); } u.text = v; clearTimeout(IN.t); IN.t = setTimeout(() => commit(true), 800); }
};
const CH = {
  pExp(v) { const p = prodById(ui.sheet.id); p.exp = v || null; commit(); },
  pPk(v) { const p = prodById(ui.sheet.id); const n = parseFloat(String(v).replace(",", ".")); p.pk = isFinite(n) && n > 0 ? n : null; commit(); },
  addExp(v) { const sh = ui.sheet; sh.exp = v || null; sh.srok = v ? -1 : 0; render(); },
  addPk(v) { const sh = ui.sheet; const n = parseFloat(String(v).replace(",", ".")); sh.pk = isFinite(n) && n > 0 ? n : null; },
  bG(v, el) { const x = ui.b.items.find((y) => y.d === el.dataset.v); if (x) { const n = parseInt(v, 10); x.g = isNaN(n) ? 0 : Math.max(0, Math.min(2000, n)); render(); } },
  shDone(v, el) { const x = S.shop.find((y) => y.id === el.dataset.id); if (x) { x.done = el.checked; commit(); } },
  photo(v, el) { const f = el.files && el.files[0]; if (f) photoStart(f); el.value = ""; },
  phOn(v, el) { const it = ui.sheet.items[Number(el.dataset.i)]; it.on = el.checked; render(); },
  phExp(v, el) { const it = ui.sheet.items[Number(el.dataset.i)]; it.exp = v || null; it.expSeen = false; },
  importJSON(v, el) { const f = el.files && el.files[0]; if (!f) return; f.text().then((t) => { const o = JSON.parse(t); if (!o || !Array.isArray(o.prods)) throw new Error("bad"); S = Object.assign(freshState(), o); registerAI(); commit(); toast("Копия загружена"); }).catch(() => toast("Не получилось прочитать файл")); }
};
function fallbackCopy(t) { const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove(); }
function learn(dictId, patch) { const key = "ud:" + dictId; let u = learned(key); if (!u) { u = { id: key, d: dictId }; S.udict.push(u); } Object.assign(u, patch); }
function learnCustom(dd, sh) { const key = "uc:" + dd.n.toLowerCase(); let u = learned(key); if (!u) { u = { id: key }; S.udict.push(u); } Object.assign(u, { name: dd.n, t: sh.tara, z: sh.zone, c: dd.c || "#C9B79A", cell: dd.cell || "round", link: sh.link || null }); }
function learnLink(name, id) { const key = "uc:" + name.toLowerCase(); const u = learned(key); if (u) u.link = id; }
function autoName(C) { if (ui.b.name) return ui.b.name; const ids = C.items.map((x) => x.d); const base = ids.find((id) => DICT[id].slot === "base"), prot = ids.find((id) => DICT[id].slot === "protein"), veg = ids.find((id) => DICT[id].slot === "veg"); const parts = [prot, veg, base].filter(Boolean).map((id) => (DICT[id].short || DICT[id].n.split(" ")[0]).toLowerCase()); return parts.length ? (base ? "Боул: " : "Тёплый салат: ") + parts.join(", ") : "Моя тарелка"; }

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  const a = el.dataset.a; if (!A[a]) return;
  if (el.tagName === "BUTTON" && el.closest("label")) e.preventDefault();
  A[a](el.dataset, el, e);
});
document.addEventListener("input", (e) => { const el = e.target; if (el.dataset && el.dataset.in && IN[el.dataset.in]) IN[el.dataset.in](el.value, el); });
document.addEventListener("change", (e) => { const el = e.target; if (el.dataset && el.dataset.ch && CH[el.dataset.ch]) CH[el.dataset.ch](el.value, el); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "shDraft") { e.preventDefault(); A.shAdd(); } if (e.key === "Escape" && ui.sheet) closeSheet(); });

/* ---------- пример данных ---------- */
function loadSample() {
  const t = today();
  const P = (d, zone, o) => { const dd = DICT[d]; const df = dictDefaults(dd); o = o || {}; return makeProd({ pk: dd.pk, u: dd.u, packs: o.packs, name: o.name || dd.n, d: d, t: o.t || df.t, c: dd.c, cell: dd.cell, zone: zone, l: o.l == null ? 1 : o.l, have: o.have == null ? df.n0 : o.have, max: o.max || df.n0, exp: o.days == null ? (dd.s && dd.s < 999 ? addDays(t, Math.min(dd.s, 40)) : null) : (o.days === false ? null : addDays(t, o.days)) }); };
  const list = [
    P("tvorog", "f1", { t: "block", packs: 4, days: 6, name: "Творог 5%" }), P("curd", "f1", { have: 3, max: 3, days: 13 }), P("butter", "f1", { l: 0.7 }), P("cheese", "f1", { l: 0.45, days: 18 }),
    P("soup", "f2", { l: 0.6, days: 1, name: "Суп в кастрюле" }), P("corn", "f2", { days: false }),
    P("cream", "f3", { l: 0.4, days: 2 }),
    P("eggs", "f4", { have: 8, max: 10, days: 16 }), P("leftovers", "f4", { l: 0.4, days: 0 }),
    P("tofu", "ff", { days: 8 }), P("trout", "ff", { l: 0.8, days: 2 }),
    P("spinach", "fv", { l: 0.3, days: 1 }), P("cucumber", "fv", { have: 3, max: 4, days: 3 }), P("napa", "fv", { l: 0.9, days: 10 }), P("rucola", "fv", { l: 0.6, days: 4 }), P("zucchini", "fv", { days: 8 }),
    P("mustard", "d1", { l: 0.5 }), P("jam", "d1", { l: 0.6 }), P("soy", "d1", { l: 0.4 }), P("chim", "d1", { l: 0.7 }),
    P("lemon", "d2", { have: 2, max: 3 }), P("lime", "d2", { have: 1, max: 2 }), P("milk", "d3", { l: 0.5, days: 1 }),
    P("puree", "z1", { name: "Тыквенное пюре 400 г" }), P("puree", "z1", { name: "Тыквенное пюре 150 г" }), P("quinoaPortion", "z2", { have: 3, max: 3 }), P("ricePortion", "z2", { have: 2, max: 2 }), P("salmon", "z3", { t: "count", have: 2, max: 2, days: 60, name: "Лосось, 2 стейка" }), P("edamame", "z3", { l: 0.7, days: false }), P("berries", "z4", { l: 0.4, days: false }),
    P("rice", "p1", { l: 0.7, days: false }), P("buckwheat", "p1", { l: 0.8, days: false }), P("oats", "p2", { l: 0.3, days: false }), P("seeds", "p2", { l: 0.4, days: false }), P("bulgur", "p2", { l: 0.35, days: false }), P("lentilRed", "p2", { l: 0.85, days: false }),
    P("potato", "p3", { l: 0.7 }), P("carrot", "p3", { have: 5, max: 6 }), P("pumpkin", "p3", { have: 1, max: 2, days: 3 }), P("onion", "p3", { have: 4, max: 5 }), P("garlic", "p3", { have: 1, max: 2 }),
    P("pasta", "p4", { l: 0.8, days: false }), P("quinoa", "p4", { l: 0.5, days: false })
  ];
  S.prods = S.prods.concat(list); ui.view = "storage"; ui.place = "fridge"; commit(); toast("Положила пример: " + list.length + " продуктов");
}

/* ==================== СИНХРОНИЗАЦИЯ (как в «Кошачьем журнале») ==================== */
const CFG = window.KL_CONFIG || {};
let SB = null, SYN = { hh: null, uid: null, email: null, last: "1970-01-01T00:00:00Z" }, SHADOW = {}, syncing = false, syncAgain = false, syncState = "off", syncErr = "", syncInfo = null;
const KINDS = { zone: "zones", prod: "prods", rec: "recs", diary: "diary", shop: "shop", ud: "udict" };
function syncConfigured() { return !!(CFG.url && CFG.key && window.supabase && window.supabase.createClient); }
function itemsOf() { const m = {}; Object.keys(KINDS).forEach((k) => (S[KINDS[k]] || []).forEach((x) => { m[k + ":" + x.id] = x; })); return m; }
function applyItem(key, data, del) {
  const k = key.split(":")[0], id = key.slice(k.length + 1), arr = KINDS[k]; if (!arr) return;
  S[arr] = S[arr] || []; const i = S[arr].findIndex((x) => x.id === id);
  if (del) { if (i >= 0) S[arr].splice(i, 1); } else if (i >= 0) S[arr][i] = data; else S[arr].push(data);
}
function saveSyncMeta() { return Promise.all([idbPut("sync", SYN), idbPut("shadow", SHADOW)]); }
function setSync(st, err) { const changed = st !== syncState; syncState = st; syncErr = err || ""; if (changed && !ui.sheet && ready) render(); }
function scheduleSync(ms) { clearTimeout(scheduleSync.t); scheduleSync.t = setTimeout(syncNow, ms || 1500); }
function chunks(a, n) { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; }
function chk(res) { if (res && res.error) throw res.error; return res && res.data; }
async function syncPull() {
  let rows = [], page = 0, got;
  do { got = chk(await SB.from("items").select("key,data,deleted,updated_at").eq("household_id", SYN.hh).gt("updated_at", SYN.last).order("updated_at", { ascending: true }).range(page * 500, page * 500 + 499)) || []; rows = rows.concat(got); page++; } while (got.length === 500);
  if (!rows.length) return false;
  const cur = itemsOf(); let changed = false;
  rows.forEach((r) => {
    const local = cur[r.key] ? JSON.stringify(cur[r.key]) : undefined, sh = SHADOW[r.key];
    if (local === sh) { applyItem(r.key, r.data, r.deleted); if (r.deleted) delete SHADOW[r.key]; else SHADOW[r.key] = JSON.stringify(r.data); changed = true; }
    if (r.updated_at > SYN.last) SYN.last = r.updated_at;
  });
  if (changed) { registerAI(); await idbPut("state", S); }
  await saveSyncMeta();
  return changed;
}
async function syncPush() {
  const cur = itemsOf(), rows = [];
  Object.keys(cur).forEach((k) => { const s = JSON.stringify(cur[k]); if (SHADOW[k] !== s) rows.push({ household_id: SYN.hh, key: k, data: cur[k], deleted: false }); });
  Object.keys(SHADOW).forEach((k) => { if (!(k in cur)) rows.push({ household_id: SYN.hh, key: k, data: null, deleted: true }); });
  for (const c of chunks(rows, 200)) chk(await SB.from("items").upsert(c, { onConflict: "household_id,key" }));
  rows.forEach((r) => { if (r.deleted) delete SHADOW[r.key]; else SHADOW[r.key] = JSON.stringify(r.data); });
  if (rows.length) await saveSyncMeta();
  return rows.length > 0;
}
async function syncNow() {
  if (!SB || !SYN.hh || !ready) return;
  if (syncing) { syncAgain = true; return; }
  if (ui.sheet) { scheduleSync(2000); return; }
  syncing = true; setSync("busy");
  try { const a = await syncPull(); await syncPush(); setSync("ok"); if (a && !ui.sheet) render(); }
  catch (e) { const msg = String((e && (e.message || e.error_description)) || e); setSync(/fetch|network|Failed|Load failed|timeout/i.test(msg) ? "offline" : "error", msg); }
  finally { syncing = false; if (syncAgain) { syncAgain = false; scheduleSync(500); } }
}
async function loadHousehold() { const mem = chk(await SB.from("members").select("household_id").eq("user_id", SYN.uid)) || []; if (mem.length && !SYN.hh) { SYN.hh = mem[0].household_id; SYN.last = "1970-01-01T00:00:00Z"; await saveSyncMeta(); } }
async function loadSyncInfo() { if (!SB || !SYN.hh) return; try { const h = chk(await SB.from("households").select("invite_code,name").eq("id", SYN.hh).single()); syncInfo = { code: h.invite_code, name: h.name }; if (ui.view === "settings") render(); } catch (e) {} }
async function syncBoot() {
  if (!syncConfigured()) return;
  try { SB = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { SB = null; return; }
  try { const s = await idbGet("sync"); if (s) SYN = Object.assign(SYN, s); const sh = await idbGet("shadow"); if (sh) SHADOW = sh; } catch (e) {}
  let ses = null; try { ses = (await SB.auth.getSession()).data.session; } catch (e) {}
  if (!ses) { SYN.uid = null; SYN.email = null; setSync("off"); return; }
  SYN.uid = ses.user.id; SYN.email = ses.user.email;
  try { await loadHousehold(); } catch (e) {}
  if (SYN.hh) syncNow(); render();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleSync(300); });
setInterval(() => { if (document.visibilityState === "visible") syncNow(); }, 30000);
async function syncLogin(email, pass, isNew) {
  const r = isNew ? await SB.auth.signUp({ email: email, password: pass }) : await SB.auth.signInWithPassword({ email: email, password: pass });
  if (r.error) throw r.error;
  const ses = r.data.session; if (!ses) throw new Error("Аккаунт создан, но нужно подтвердить почту. Открой письмо от Supabase и затем войди.");
  SYN.uid = ses.user.id; SYN.email = ses.user.email; SYN.hh = null; SHADOW = {};
  await loadHousehold(); await saveSyncMeta(); if (SYN.hh) { await syncNow(); loadSyncInfo(); }
}
async function syncCreate() { const id = chk(await SB.rpc("create_household", { p_name: "Кладовая" })); SYN.hh = id; SYN.last = "1970-01-01T00:00:00Z"; SHADOW = {}; await saveSyncMeta(); await syncNow(); await loadSyncInfo(); }
async function syncJoin(code) { const id = chk(await SB.rpc("join_household", { p_code: code })); SYN.hh = id; SYN.last = "1970-01-01T00:00:00Z"; SHADOW = {}; await saveSyncMeta(); await syncNow(); await loadSyncInfo(); }
async function syncLogout() { try { await SB.auth.signOut(); } catch (e) {} SYN = { hh: null, uid: null, email: null, last: "1970-01-01T00:00:00Z" }; SHADOW = {}; syncInfo = null; await saveSyncMeta(); setSync("off"); }
function ruErr(e) {
  const m = String((e && e.message) || e);
  if (/Invalid login credentials/i.test(m)) return "Неверная почта или пароль.";
  if (/already registered|already exists/i.test(m)) return "Такая почта уже зарегистрирована. Нажми «Войти».";
  if (/Password should be at least/i.test(m)) return "Пароль слишком короткий: нужно хотя бы 6 символов.";
  if (/valid email|invalid format/i.test(m)) return "Проверь адрес почты.";
  if (/Email not confirmed/i.test(m)) return "Почта не подтверждена. Открой письмо от Supabase или отключи подтверждение (см. инструкцию).";
  if (/Код не найден/.test(m)) return "Код не найден. Проверь, что он введён без ошибок.";
  if (/fetch|network|Load failed/i.test(m)) return "Нет связи с сервером. Проверь интернет и попробуй ещё раз.";
  return m;
}

/* Кладовая 2.0 — «Сегодня», «Меню», новые «Покупки» и разбор чека.
   Меню хранится в S.udict как запись { id: "plan", kind: "plan" } — поэтому синхронизируется вместе со всем остальным. */

const DEFAULT_PREFS2 = "Ест всё: мясо, курицу, рыбу. Любит сытно, порция примерно в 1,5 раза больше моей.";
function getPrefs2() { const u = S.udict.find((x) => x.id === "prefs2"); return u && typeof u.text === "string" ? u.text : DEFAULT_PREFS2; }
function getPlan() { return S.udict.find((x) => x.id === "plan" && x.kind === "plan") || null; }
function setPlan(p) { p.id = "plan"; p.kind = "plan"; const i = S.udict.findIndex((x) => x.id === "plan"); if (i >= 0) S.udict[i] = p; else S.udict.push(p); }
function planDay(date) { const p = getPlan(); return p ? p.days.find((d) => d.date === date) || null : null; }
function planMeal(date, slot) { const d = planDay(date); return d ? d[slot] : null; }
const SLOTN = { b: "завтрак", l: "обед", d: "ужин" };
const SLOT_ORDER = { b: 0, l: 1, d: 2 };
const SLOT_LIST = [["b", "Завтрак", "#FBE7C6"], ["l", "Обед", "#DDEDD3"], ["d", "Ужин", "#E5DFF3"]];
const WDS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];
function dayTitle(date) { const n = diffDays(today(), date); return n === 0 ? "Сегодня" : n === 1 ? "Завтра" : cap(WDF[wdIdx(date)]) + ", " + fmtD(date); }
const FRESH_CATS = { veg: 1, dairy: 1, protein: 1 };
const isFresh = (x) => (typeof x.fresh === "boolean" ? x.fresh : !!FRESH_CATS[x.cat]);
const shortName = (s, n) => (s.length > (n || 30) ? s.slice(0, (n || 30) - 2) + "…" : s);

function cleanMeal(m, slot) {
  m = m || {};
  const her = slot[0] === "d" ? String(m.her || "").slice(0, 60) : "", him = slot[0] === "d" ? String(m.him || "").slice(0, 60) : "";
  const kind = m.kind === "left" || m.kind === "simple" ? m.kind : "cook";
  return { kind: kind, name: cap(String(m.name || "Блюдо").slice(0, 100)), her: her, him: him, time: Math.round(num(m.time, kind === "cook" ? 30 : 5)) || 5, kcal: Math.round(num(m.kcal, 0)), p: Math.round(num(m.p, 0)), uses: (Array.isArray(m.uses) ? m.uses : []).slice(0, 10).map((u) => String(u).slice(0, 40)), portions: kind === "cook" ? Math.min(3, Math.max(1, Math.round(num(m.portions, 1)) || 1)) : 1, eaters: m.eaters === "me" || m.eaters === "two" ? m.eaters : slot[0] === "d" ? "two" : "me", items: String(m.items || "").slice(0, 160), from: m.from || null, done: false, rec: null };
}
function mealSub(m) { return (m.her || m.him ? "тебе: " + (m.her || "—") + " · Мише: " + (m.him || "—") + " · " : "") + m.time + " мин" + (m.kcal ? " · ≈ " + m.kcal + " ккал" : "") + (m.p ? " · белок " + m.p + " г" : ""); }

/* общая часть запроса к ИИ */
function aiFamily() {
  const recent = S.diary.filter((e) => e.date > addDays(today(), -10)).map((e) => e.name).slice(-20);
  return { prefs: getPrefs().slice(0, 2000), prefs2: getPrefs2().slice(0, 600), stock: aiStock(), recent: recent, loved: S.recs.filter((r) => r.rating === "love").map((r) => r.name).slice(0, 10), disliked: S.recs.filter((r) => r.rating === "meh").map((r) => r.name).slice(0, 10) };
}

/* ---------- покупки из меню ---------- */
function planBuyAdd(b, keys) {
  const name = cap(String(b.n || "").slice(0, 60)); if (!name) return;
  const cat = SHOP_CATS.some((c) => c[0] === b.cat) ? b.cat : "other";
  const fresh = typeof b.fresh === "boolean" ? b.fresh : !!FRESH_CATS[cat];
  const labels = keys.map((k) => { const pp = k.split(":"); const m = planMeal(pp[0], pp[1]); return m ? ["recipe", shortName(m.name, 26) + " (" + WDS[wdIdx(pp[0])] + ")"] : null; }).filter(Boolean);
  const ex = S.shop.find((x) => !x.done && !x.miss && shopKey(x.name) === shopKey(name)) || S.shop.find((x) => !x.done && !x.miss && x.d == null && stems(x.name).join(" ") === stems(name).join(" "));
  if (ex) { ex.pl = (ex.pl || []).concat(keys.filter((k) => (ex.pl || []).indexOf(k) < 0)); labels.forEach((w) => { if (!ex.why.some((y) => y[1] === w[1])) ex.why.push(w); }); if (!ex.qty && b.q) ex.qty = String(b.q).slice(0, 30); return; }
  S.shop.push({ id: uid(), name: name, qty: String(b.q || "").slice(0, 30), cat: cat, fresh: fresh, d: null, pid: null, why: labels, pl: keys.slice(), opt: false, done: false, t: Date.now() });
}
function planBuyDrop(keys) {
  S.shop = S.shop.filter((x) => {
    if (x.done || !x.pl || !x.pl.length) return true;
    x.pl = x.pl.filter((k) => keys.indexOf(k) < 0);
    const live = x.pl.map((k) => { const pp = k.split(":"); const m = planMeal(pp[0], pp[1]); return m ? shortName(m.name, 26) + " (" + WDS[wdIdx(pp[0])] + ")" : null; }).filter(Boolean);
    x.why = x.why.filter((w) => w[0] !== "recipe" || live.indexOf(w[1]) >= 0);
    return x.pl.length > 0 || x.why.length > 0;
  });
}

/* ---------- составить меню ---------- */
function aiPlan() {
  if (ui.pm.busy) return;
  const n = ui.pm.n, start = today();
  const dates = []; for (let i = 0; i < n; i++) dates.push(addDays(start, i));
  ui.pm.busy = "plan"; ui.pm.err = ""; render();
  aiCall(Object.assign(aiFamily(), { task: "plan", rhythm: ui.pm.rhythm, meals: ui.pm.meals, days: dates.map((d) => WDF[wdIdx(d)] + ", " + fmtD(d)), wish: (ui.pm.wish || "").slice(0, 300) })).then((r) => {
    const raw = Array.isArray(r.days) ? r.days : [];
    if (!raw.length) throw new Error("Шеф не прислал меню — попробуй ещё раз");
    const old = getPlan();
    if (old) planBuyDrop(allKeys(old));
    const plan = { made: today(), n: n, prep: String(r.prep || "").slice(0, 400), meals: ui.pm.meals, days: dates.map((d, i) => { const o = { date: d, b: null, l: null, d: null }; ["b", "l", "d"].forEach((k) => { if (ui.pm.meals.indexOf(k) >= 0 && raw[i] && raw[i][k] && (raw[i][k].name || raw[i][k].kind === "left")) o[k] = cleanMeal(raw[i][k], k); }); return o; }) };
    plan.rhythm = ui.pm.rhythm;
    plan.days.forEach((day) => ["b", "l", "d"].forEach((k) => {
      const m = day[k]; if (!m || m.kind !== "left") return;
      const c = String(m.from || "").match(/^(\d+)\s*([bld])/i), src = c && plan.days[Number(c[1]) - 1] ? plan.days[Number(c[1]) - 1][c[2].toLowerCase()] : null;
      if (!src || src.kind !== "cook") { day[k] = null; return; }
      m.from = plan.days[Number(c[1]) - 1].date + ":" + c[2].toLowerCase(); m.name = src.name; m.eaters = src.eaters;
    }));
    plan.fixLefts = true;
    setPlan(plan);
    (Array.isArray(r.buy) ? r.buy : []).slice(0, 40).forEach((b) => {
      const keys = (Array.isArray(b.for) ? b.for : []).map((c) => { const m = String(c).match(/^(\d+)\s*([bld])/i); return m && dates[Number(m[1]) - 1] ? dates[Number(m[1]) - 1] + ":" + m[2].toLowerCase() : null; }).filter(Boolean);
      planBuyAdd(b, keys.length ? keys : [dates[0] + ":d"]);
    });
    if (plan.fixLefts) { delete plan.fixLefts; plan.days.forEach((day) => slotsOf(day).forEach((k) => { const m = day[k]; if (m.kind === "cook" && (m.portions || 1) > 1 && !leftsOf(day.date + ":" + k).length) syncLeftovers(day.date, k, true); })); }
    logEv("plan", "Составила меню на " + dates.length + " " + plural(dates.length, "день", "дня", "дней"), { d: dates[0] });
    ui.pm.busy = false; ui.pm.open = false; ui.pm.day = dates[0]; commit();
    toast("Меню готово. В покупках: " + S.shop.filter((x) => !x.done).length + " " + plural(S.shop.filter((x) => !x.done).length, "позиция", "позиции", "позиций"));
  }).catch((e) => { ui.pm.busy = false; ui.pm.err = e.message; render(); });
}
function aiSwap(date, slot) {
  if (ui.pm.busy) return;
  const p = getPlan(), m = planMeal(date, slot); if (!p || !planDay(date)) return;
  const key = date + ":" + slot;
  ui.pm.busy = key; ui.pm.err = ""; render();
  const others = []; p.days.forEach((d) => slotsOf(d).forEach((s) => { if (d.date + ":" + s !== key) others.push(d[s].name); }));
  aiCall(Object.assign(aiFamily(), { task: "swap", slot: slot[0], day: WDF[wdIdx(date)] + ", " + fmtD(date), old: m ? m.name : "ничего (пустое место — предложи блюдо)", others: others, shop: S.shop.filter((x) => !x.done).map((x) => x.name) })).then((r) => {
    planBuyDrop([key]);
    planDay(date)[slot] = cleanMeal(Object.assign({}, r.meal, { kind: "cook" }), slot);
    (Array.isArray(r.buy) ? r.buy : []).slice(0, 5).forEach((b) => planBuyAdd(b, [key]));
    ui.pm.busy = false; commit(); toast("Заменила: " + planDay(date)[slot].name);
  }).catch((e) => { ui.pm.busy = false; ui.pm.err = e.message; render(); });
}

/* ---------- рецепт блюда из меню ---------- */
function openMealRec(o) {
  // o: { date, slot } — из меню, или { meal } — из «что поесть сейчас»
  const m = o.meal || planMeal(o.date, o.slot); if (!m) return;
  const sh = { type: "mealRec", date: o.date || null, slot: o.slot || mealByTime(), meal: m, res: m.rec || null, busy: false, err: "", saved: false, stock: !!o.stock };
  ui.sheet = sh; render();
  if (!sh.res) mealRecGo(sh);
}
function mealRecGo(sh) {
  sh.busy = true; sh.err = ""; render();
  const m = sh.meal, fam = aiFamily();
  const wish = "Приготовь именно это блюдо: «" + m.name + "»" + (m.uses && m.uses.length ? ", из дома взять: " + m.uses.join(", ") : "") + ".";
  aiCall(Object.assign(fam, { task: "recipe", mode: sh.stock ? "stock" : "ideas", wish: wish, her: m.her || "", him: m.him || "", avoid: [], codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    sh.busy = false; sh.res = aiClean(r);
    if (!sh.res.kcal && m.kcal) sh.res.kcal = m.kcal; if (!sh.res.p && m.p) sh.res.p = m.p;
    if (sh.date) { m.rec = sh.res; commit(true); }
    if (ui.sheet === sh) { render(); const el = $("#sheet .sheet"); if (el) el.scrollTop = 0; }
  }, (e) => { sh.busy = false; sh.err = e.message; if (ui.sheet === sh) render(); });
}
function shMealRec(sh) {
  const m = sh.meal, r = sh.res;
  let h = '<div class="between"><h2>' + esc(r ? r.name : m.name) + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  if (m.her || m.him) h += '<div class="card" style="padding:10px 12px;gap:4px;background:#FAF3E8"><span style="font-size:14px;font-weight:700"><span class="muted">Тебе:</span> ' + esc(m.her || "—") + '</span><span style="font-size:14px;font-weight:700"><span class="muted">Мише:</span> ' + esc(m.him || "—") + "</span></div>";
  if (sh.busy) return h + '<div class="empty"><h3>Пишу рецепт по шагам…</h3><p class="p">Обычно 10–30 секунд.</p></div>';
  if (sh.err) return h + '<p class="p" style="color:#C2452F">' + esc(sh.err) + '</p><button class="btn acc" data-a="mrAgain">Попробовать ещё раз</button>';
  if (!r) return h;
  h += '<span class="small muted">' + r.time + " мин · " + esc(r.serv) + (r.kcal ? " · ≈ " + r.kcal + " ккал" : "") + (r.p ? " · белок " + r.p + " г" : "") + (m.her || m.him ? " · цифры — твоя порция" : "") + "</span>";
  if (r.note) h += '<p class="p" style="padding:10px 12px;border-radius:14px;background:#EEEAF6;border:1px solid #D8D0EC">' + esc(r.note) + "</p>";
  const inp = "min-height:40px;border-radius:10px;border:1px solid #D9CBB8;background:#fff;padding:0 10px;font-family:inherit;font-weight:700;color:inherit";
  if (sh.edit) {
    h += '<section class="card" style="gap:8px"><h3>Ингредиенты</h3>' + r.ings.map((g, k) => '<div class="row" style="gap:6px"><input style="flex:1;min-width:0;' + inp + '" data-in="mrIngN" data-i="' + k + '" value="' + esc(g.n) + '" aria-label="Ингредиент"><input style="width:96px;' + inp + '" data-in="mrIngQ" data-i="' + k + '" value="' + esc(g.q) + '" aria-label="Сколько"><button class="ibtn" style="width:40px;height:40px" data-a="mrIngDel" data-i="' + k + '" aria-label="Убрать ' + esc(g.n) + '">' + ICON.x + "</button></div>").join("") + '<button class="btn ghost" style="min-height:44px" data-a="mrIngAdd">+ Ингредиент</button></section>';
    h += '<section class="card" style="gap:8px"><h3>Шаги</h3>' + r.steps.map((st, k) => '<div class="row" style="gap:6px;align-items:flex-start"><span style="flex:none;width:24px;padding-top:10px;font-weight:800;text-align:center">' + (k + 1) + '</span><textarea rows="3" style="flex:1;min-width:0;padding:8px 10px;line-height:1.4;resize:vertical;' + inp + '" data-in="mrStep" data-i="' + k + '" aria-label="Шаг ' + (k + 1) + '">' + esc(st[0]) + '</textarea><button class="ibtn" style="width:40px;height:40px" data-a="mrStepDel" data-i="' + k + '" aria-label="Убрать шаг ' + (k + 1) + '">' + ICON.x + "</button></div>").join("") + '<button class="btn ghost" style="min-height:44px" data-a="mrStepAdd">+ Шаг</button></section>';
    h += '<button class="btn acc" data-a="mrEdit">Готово — сохранить правки</button>';
    return h;
  }
  h += '<section class="card"><h3>Ингредиенты</h3>' + r.ings.map((i) => { const st = ingStatus(i); const dot = st === null ? "background:#D9CBB8" : st === "no" ? "border:1.5px solid #B5562A;background:#fff" : "background:#4E9A64"; return '<div class="row" style="min-height:34px;border-top:1px solid var(--line2);gap:10px"><span class="ldot" style="flex:none;box-sizing:border-box;' + dot + '"></span><span style="flex:1;font-size:14px;font-weight:700">' + esc(i.n) + '</span><span style="font-size:13px;font-weight:800;color:#4F4237">' + esc(i.q) + "</span></div>"; }).join("") + "</section>";
  h += '<section style="display:flex;flex-direction:column;gap:8px"><h3>Приготовление</h3>' + stepsHTML(r.steps.map((s) => ({ text: s[0], device: s[1], tip: s[2] }))) + "</section>";
  // поменять рецепт
  h += '<section class="card" style="gap:10px;background:#F7F4FB;border-color:#D8D0EC"><h3>Поменять рецепт</h3>';
  if (sh.tweaking) h += '<p class="p" style="margin:0;font-weight:700">Переделываю… обычно 10–30 секунд</p>';
  else {
    h += '<div class="chips">' + ["Проще", "Быстрее", "Больше белка", "На двоих с Мишей", "Только из того, что дома"].map((t) => '<button class="chip" data-a="mrTweak" data-v="' + t + '">' + t + "</button>").join("") + "</div>";
    h += '<div class="row" style="gap:6px"><input class="in" id="mrWish" data-in="mrWish" value="' + esc(sh.wish || "") + '" placeholder="Своё: без сливок, вместо риса гречка…"><button class="btn acc" style="flex:none;padding:0 14px" data-a="mrTweakGo">Переделать</button></div>';
    if (sh.tweakErr) h += '<p class="small" style="color:#C2452F;margin:0">' + esc(sh.tweakErr) + "</p>";
    h += '<button class="btn" style="min-height:44px" data-a="mrEdit">Поправить вручную</button>';
  }
  h += "</section>";
  h += '<div class="btns">' + recSaveBtn(r, "mrSave") + (sh.date ? "" : '<button class="btn" style="font-size:13px" data-a="mrToMenu">Добавить в меню</button>') + '</div><button class="btn acc" data-a="mrCooked">Приготовила</button>';
  h += '<p class="small muted" style="margin:0;text-align:center">«Приготовила» сначала покажет, что уберу из «Дома», — можно поправить или отменить.</p>';
  return h;
}

function recipeText(r) {
  return "Рецепт «" + r.name + "», " + r.time + " мин, " + r.serv + ".\nИнгредиенты: " + r.ings.map((i) => i.n + " — " + i.q).join("; ") + ".\nШаги: " + r.steps.map((st, k) => (k + 1) + ") " + st[0]).join(" ");
}
function mrSetRes(sh, res) {
  sh.res = res; sh.saved = false;
  if (sh.date) { const m = planMeal(sh.date, sh.slot); if (m) { m.rec = res; m.name = res.name || m.name; if (res.kcal) m.kcal = res.kcal; if (res.p) m.p = res.p; if (res.time) m.time = res.time; } }
  if (sh.chatIdx != null && ui.chat.msgs[sh.chatIdx]) { ui.chat.msgs[sh.chatIdx].rec = res; ui.chat.msgs[sh.chatIdx].saved = false; }
}
function mrTweak(wish) {
  const sh = ui.sheet; wish = String(wish || "").trim(); if (!wish || !sh || !sh.res || sh.tweaking) return;
  sh.tweaking = true; sh.tweakErr = ""; render();
  const msg = recipeText(sh.res) + "\n\nИзмени этот рецепт: " + wish + ". Пришли изменённый рецепт целиком в поле recipe, а в reply — одно предложение, что поменяла.";
  aiCall(Object.assign(aiFamily(), { task: "chat", msgs: [{ r: "u", t: msg }], codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    sh.tweaking = false;
    if (!r.recipe || !Array.isArray(r.recipe.ings) || !r.recipe.ings.length) { sh.tweakErr = r.reply ? String(r.reply).slice(0, 300) : "Не получилось переделать — попробуй сформулировать иначе"; if (ui.sheet === sh) render(); return; }
    const was = sh.res.name; mrSetRes(sh, aiClean(r.recipe)); logEv("edit", "Переделала рецепт «" + was + "»: " + wish, sh.date ? { d: sh.date, s: sh.slot } : null); sh.wish = ""; commit(true);
    if (ui.sheet === sh) { render(); const el = $("#sheet .sheet"); if (el) el.scrollTop = 0; }
    toast(r.reply ? String(r.reply).slice(0, 160) : "Переделала рецепт");
  }, (e) => { sh.tweaking = false; sh.tweakErr = e.message; if (ui.sheet === sh) render(); });
}


/* ---------- изменить блюдо в меню ---------- */
function shMealEdit(sh) {
  const m = planMeal(sh.date, sh.slot);
  let h = '<div class="between"><h2>' + esc(dayLabel(sh.date)) + " · " + slotName(sh.slot) + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  if (m) h += '<p class="p" style="margin:0;font-weight:800">' + esc(m.name) + "</p>";
  h += '<section class="card" style="gap:8px"><span style="font-size:14px;font-weight:800">' + (m ? "Что поменять?" : "Что приготовить?") + "</span>";
  if (sh.tweaking || ui.pm.busy) h += '<p class="p" style="margin:0">Думаю… обычно 10–30 секунд</p>';
  else if (m && !m.rec) h += '<p class="p muted" style="margin:0">Рецепт ещё пишется — подожди немного.</p>';
  else {
    const chips = m ? ["Проще", "Быстрее", "Больше белка", "Из того, что дома", "Совсем другое блюдо"] : ["Что-нибудь из того, что дома", "Быстрое", "Побольше белка"];
    h += '<div class="chips">' + chips.map((t) => '<button class="chip" data-a="meAsk" data-v="' + t + '">' + t + "</button>").join("") + "</div>";
    h += '<textarea class="in" id="mrWish" data-in="mrWish" rows="2" style="padding:10px 14px;line-height:1.4;resize:none" placeholder="' + (m ? "Своими словами: без сливок, вместо риса гречка, замени на суп…" : "Своими словами: гречка с грибами, что-то с рыбой…") + '">' + esc(sh.wish || "") + "</textarea>";
    h += '<button class="btn acc" data-a="meAskGo">' + (m ? "Поменять" : "Добавить в меню") + "</button>";
    if (sh.tweakErr) h += '<p class="small" style="color:#B8432E;margin:0">' + esc(sh.tweakErr) + "</p>";
  }
  h += "</section>";
  if (m) {
    const p = getPlan(), others = p ? p.days.filter((d) => d.date !== sh.date && d.date >= today()) : [];
    if (others.length) h += '<div class="lbl">Перенести на другой день</div><div class="chips">' + others.map((d) => '<button class="chip" data-a="meMove" data-v="' + d.date + '">' + esc(dayLabel(d.date)) + "</button>").join("") + "</div>";
  }
  return h;
}
/* новое блюдо на пустое место — по словам пользователя */
function meNew(wish) {
  const sh = ui.sheet; if (!sh || sh.tweaking) return;
  if (!wish) { ui.sheet = null; aiSwap(sh.date, sh.slot); return; }
  sh.tweaking = true; sh.tweakErr = ""; render();
  const msg = "Предложи одно блюдо на " + slotName(sh.slot) + ": " + wish + ". Пришли рецепт целиком в поле recipe." + (sh.slot[0] === "d" ? " Это ужин на двоих: мне и мужу." : "");
  aiCall(Object.assign(aiFamily(), { task: "chat", msgs: [{ r: "u", t: msg }], codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    sh.tweaking = false;
    if (!r.recipe || !Array.isArray(r.recipe.ings) || !r.recipe.ings.length) { sh.tweakErr = r.reply ? String(r.reply).slice(0, 300) : "Не получилось — попробуй сформулировать иначе"; if (ui.sheet === sh) render(); return; }
    const rec = aiClean(r.recipe), meal = cleanMeal({ name: rec.name, time: rec.time, kcal: rec.kcal, p: rec.p }, sh.slot); meal.rec = rec;
    const need = putInMenu(sh.date, sh.slot, meal); if (ui.sheet === sh) ui.sheet = null; commit();
    toast("Добавила: " + rec.name + (need.length ? ". В покупки: " + need.join(", ") : ""));
  }, (e) => { sh.tweaking = false; sh.tweakErr = e.message; if (ui.sheet === sh) render(); });
}
function nextDays(n) { const out = []; for (let i = 0; i < n; i++) out.push(addDays(today(), i)); return out; }
function shToMenu(sh) {
  let h = '<div class="between"><h2>Добавить в меню</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<p class="p" style="margin:0;font-weight:800">' + esc(sh.rec.name) + "</p>";
  h += '<div class="lbl">День</div><div class="chips">' + nextDays(7).map((d) => '<button class="chip' + (sh.date === d ? " on" : "") + '" data-a="tmDay" data-v="' + d + '">' + esc(dayLabel(d)) + "</button>").join("") + "</div>";
  h += '<div class="lbl">Готовлю на</div><div class="lv">' + [1, 2, 3].map((n) => '<button class="' + ((sh.portions || 1) === n ? "on" : "") + '" data-a="tmPort" data-v="' + n + '">' + n + " " + plural(n, "раз", "раза", "раз") + "</button>").join("") + "</div>" + ((sh.portions || 1) > 1 ? '<p class="small muted" style="margin:0">Остатки сама поставлю на следующие обеды и ужины.</p>' : "");
  h += '<div class="lbl">Это будет</div><div class="lv">' + SLOT_LIST.map((x) => '<button class="' + (sh.slot === x[0] ? "on" : "") + '" data-a="tmSlot" data-v="' + x[0] + '">' + x[1] + "</button>").join("") + "</div>";
  const day = planDay(sh.date), have = day ? slotsOf(day).filter((k) => k[0] === sh.slot) : [];
  if (have.length) h += '<p class="small muted" style="margin:0">Уже есть: ' + have.map((k) => "«" + esc(day[k].name) + "»").join(", ") + ". Можно добавить ещё одно блюдо или заменить.</p>";
  h += '<p class="small muted" style="margin:0">Чего нет дома — добавлю в покупки.</p>';
  h += '<button class="btn acc" data-a="tmGo">' + (have.length ? "Добавить ещё одно блюдо" : "Добавить") + "</button>";
  if (have.length) h += have.map((k) => '<button class="btn" data-a="tmGo" data-v="' + k + '">Заменить «' + esc(day[k].name) + "»</button>").join("");
  return h;
}
function ensurePlanDay(date) {
  let p = getPlan();
  if (!p) { p = { made: today(), n: 0, prep: "", days: [] }; setPlan(p); }
  let d = p.days.find((x) => x.date === date);
  if (!d) {
    d = { date: date, l: null, d: null }; p.days.push(d); p.days.sort((a, b) => (a.date < b.date ? -1 : 1));
    for (let x = p.days[0].date; x < p.days[p.days.length - 1].date; x = addDays(x, 1)) if (!p.days.some((y) => y.date === x)) p.days.push({ date: x, l: null, d: null });
    p.days.sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  return d;
}
function putInMenu(date, slot, meal) {
  const day = ensurePlanDay(date), key = date + ":" + slot;
  logEv("menu", "В меню: " + dayLabel(date) + ", " + slotName(slot).toLowerCase() + " — " + meal.name + (day[slot] && day[slot].name && day[slot].name !== meal.name ? " (было: " + day[slot].name + ")" : ""), { d: date, s: slot });
  planBuyDrop([key]); day[slot] = meal;
  const need = [];
  if (meal.rec) meal.rec.ings.forEach((i) => {
    if (/мише/i.test(i.n) || (i.d && STAPLES[i.d]) || /^(соль|сахар|вода|специи)/i.test(i.n) || /масло (растит|олив|подсолн)/i.test(i.n)) return;
    const st = ingStatus(i);
    const home = (i.d && st && st !== "no") || S.prods.some((pp) => !isEmptyP(pp) && nameMatch(pp.name, i.n));
    if (home) return;
    const d = DICT[i.d];
    planBuyAdd({ n: i.n, q: i.q, cat: (d && d.cat) || "other" }, [key]); need.push(i.n.toLowerCase());
  });
  return need;
}
/* ---------- что поесть прямо сейчас ---------- */
function aiNow() {
  const sh = { type: "now", busy: true, err: "", opts: [] }; ui.sheet = sh; render();
  aiCall({ task: "now", prefs: getPrefs().slice(0, 2000), stock: aiStock(), meal: MEALN[mealByTime()], recent: S.diary.filter((e) => e.date > addDays(today(), -4)).map((e) => e.name).slice(-12) }).then((r) => {
    sh.busy = false;
    sh.opts = (Array.isArray(r.options) ? r.options : []).slice(0, 3).map((o) => ({ name: cap(String(o.name || "Блюдо").slice(0, 90)), time: Math.round(num(o.time, 15)) || 15, kcal: Math.round(num(o.kcal, 0)), p: Math.round(num(o.p, 0)), why: String(o.why || "").slice(0, 160), her: "", him: "", uses: [] }));
    if (ui.sheet === sh) render();
  }, (e) => { sh.busy = false; sh.err = e.message; if (ui.sheet === sh) render(); });
}
function shNow(sh) {
  let h = '<div class="between"><h2>Из того, что есть дома</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  if (sh.busy) return h + '<div class="empty"><h3>Смотрю, что есть дома…</h3><p class="p">Обычно 10–20 секунд.</p></div>';
  if (sh.err) return h + '<p class="p" style="color:#C2452F">' + esc(sh.err) + '</p><button class="btn acc" data-a="nowGo">Попробовать ещё раз</button>';
  if (!sh.opts.length) return h + '<p class="p">Ничего не придумалось — похоже, дома почти пусто. Загляни в «Покупки».</p>';
  h += sh.opts.map((o, i) => '<button class="card" style="text-align:left;cursor:pointer;gap:4px;min-height:72px;font-family:inherit;color:inherit" data-a="nowPick" data-i="' + i + '"><span style="font-size:16px;font-weight:800;line-height:1.3">' + esc(o.name) + '</span><span class="small muted">' + o.time + " мин" + (o.kcal ? " · ≈ " + o.kcal + " ккал" : "") + (o.p ? " · белок " + o.p + " г" : "") + "</span>" + (o.why ? '<span class="small soft">' + esc(o.why) + "</span>" : "") + "</button>").join("");
  h += '<button class="btn" data-a="nowGo">Другие варианты</button>';
  return h;
}

/* ==================== ГОТОВИМ (главный экран) ==================== */
function pmSettingsHTML(p) {
  let h = '<section class="card big" style="gap:12px">';
  h += '<div class="between"><span style="font-size:15px;font-weight:800">' + (p ? "Пересоставить меню" : "Составить меню на ближайшие дни") + "</span>" + (p ? '<button class="ibtn" data-a="pmOpen" aria-label="Свернуть">' + ICON.x + "</button>" : "") + "</div>";
  h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' + [3, 5, 7].map((n) => '<button class="chip' + (ui.pm.n === n ? " on" : "") + '" style="min-height:46px;justify-content:center;font-size:15px" data-a="pmN" data-v="' + n + '">' + n + " " + plural(n, "день", "дня", "дней") + "</button>").join("") + "</div>";
  h += '<div class="lbl" style="margin-bottom:-4px">Как часто готовлю</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' + [["1", "Каждый день"], ["2", "Раз в 2 дня"], ["3", "Пореже"]].map((x) => '<button class="chip' + (ui.pm.rhythm === x[0] ? " on" : "") + '" aria-pressed="' + (ui.pm.rhythm === x[0]) + '" style="min-height:44px;justify-content:center;font-size:13px" data-a="pmRhythm" data-v="' + x[0] + '">' + x[1] + "</button>").join("") + "</div>";
  h += '<div class="lbl" style="margin-bottom:-4px">Что готовим</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' + SLOT_LIST.map((m) => { const on = ui.pm.meals.indexOf(m[0]) >= 0; return '<button class="chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" style="min-height:44px;justify-content:center;font-size:13px" data-a="pmMeals" data-v="' + m[0] + '">' + (on ? "✓ " : "") + m[1] + "</button>"; }).join("") + "</div>";
  if (p) h += '<p class="small muted" style="margin:0">Меню всегда одно: новое заменит текущее, а покупки для старого я уберу и соберу заново.</p>';
  h += '<label class="lbl">Пожелание — необязательно<input class="in" id="pmWish" data-in="pmWish" value="' + esc(ui.pm.wish || "") + '" placeholder="Например: больше рыбы, в субботу гости"></label>';
  h += '<button class="btn acc" style="min-height:54px" data-a="pmBuild"' + (ui.pm.busy || !aiOn() ? " disabled" : "") + ">" + (ui.pm.busy === "plan" ? "Составляю… обычно до минуты" : "Составить меню и список покупок") + "</button>";
  if (!aiOn()) h += '<p class="small" style="color:#C2452F;margin:0">Шеф не подключён — см. инструкцию.</p>';
  return h + "</section>";
}
function menuDaysHTML(p) {
  const t = today();
  return p.days.filter((d) => d.date >= t).map((d) => {
    let h = '<section class="card" style="gap:8px"><span class="small" style="font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#6A5646">' + esc(dayTitle(d.date)) + "</span>";
    const empty = [];
    [["l", "Обед", "#DDEDD3"], ["d", "Ужин", "#E5DFF3"]].forEach((s) => {
      const m = d[s[0]]; if (!m) { empty.push(s); return; }
      const busy = ui.pm.busy === d.date + ":" + s[0];
      h += '<div class="row" style="gap:10px;align-items:center' + (m.done ? ";opacity:.6" : "") + '"><span class="pill" style="flex:none;width:52px;justify-content:center;text-align:center;background:' + s[2] + '">' + s[1] + '</span><button style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left;border:none;background:transparent;padding:4px 0;font-family:inherit;color:inherit;cursor:pointer;min-height:44px" data-a="mrOpen" data-v="' + d.date + '" data-s="' + s[0] + '"><span style="font-size:15px;font-weight:800;line-height:1.3">' + esc(m.name) + (m.done ? " ✓" : "") + '</span><span class="small muted">' + esc(mealSub(m)) + '</span></button><button class="btn" style="flex:none;min-width:84px;min-height:44px;font-size:13px;padding:0 10px" data-a="meOpen" data-v="' + d.date + '" data-s="' + s[0] + '"' + (ui.pm.busy ? " disabled" : "") + ">" + (busy ? "Думаю…" : "Изменить") + "</button></div>";
    });
    if (empty.length) h += '<div class="btns">' + empty.map((s) => '<button class="btn ghost" style="min-height:40px;font-size:13px" data-a="meOpen" data-v="' + d.date + '" data-s="' + s[0] + '"' + (ui.pm.busy ? " disabled" : "") + ">+ " + s[1] + "</button>").join("") + "</div>";
    return h + "</section>";
  }).join("");
}

function vCook() {
  const t = today(), p = getPlan(), live = p && p.days.some((d) => d.date >= t);
  let h = hdr(cap(WDF[wdIdx(t)]) + ", " + fmtD(t), "Готовим");
  if (ui.pm.err) h += '<p class="small" style="color:#C2452F;margin:0">' + esc(ui.pm.err) + "</p>";
  if (live) {
    h += menuDaysHTML(p);
    if (p.prep) h += '<p class="small muted" style="margin:0;padding:0 4px"><b>Заготовка:</b> ' + esc(p.prep) + "</p>";
    const n = S.shop.filter((x) => !x.done).length;
    h += '<div class="btns"><button class="btn" style="flex:1.3;background:#EAF3E4;border-color:#C9DDBF;color:#2F4A22" data-a="go" data-v="shop">' + (n ? "Купить · " + n : "Покупать нечего ✓") + '</button><button class="btn" data-a="pmOpen">Пересоставить</button></div><button class="btn ghost" style="min-height:40px;font-size:14px;color:#B5562A" data-a="pmClear">Очистить меню</button>';
    if (ui.pm.open) h += pmSettingsHTML(p);
  } else h += pmSettingsHTML(null);
  // посоветоваться
  h += '<section class="card big" style="gap:10px;background:#F7F4FB;border-color:#D8D0EC"><span style="font-size:15px;font-weight:800">Посоветоваться</span>';
  h += '<textarea class="in" id="chatQ" data-in="chatDraft" rows="2" style="padding:10px 14px;min-height:64px;line-height:1.4;font-size:15px;font-weight:600;resize:none" placeholder="Например: есть макароны и песто — хочу такую пасту и что-нибудь к ней">' + esc(ui.chat.draft) + "</textarea>";
  h += '<button class="btn acc" data-a="chatSend"' + (aiOn() ? "" : " disabled") + ">Спросить</button>";
  h += '<div class="btns"><button class="btn" style="font-size:14px" data-a="nowGo"' + (aiOn() ? "" : " disabled") + '>Что поесть сейчас</button><button class="btn" style="font-size:14px" data-a="chatPreset"' + (aiOn() ? "" : " disabled") + ">Из того, что есть</button></div>";
  if (ui.chat.msgs.length) h += '<button class="btn ghost" style="min-height:44px" data-a="go" data-v="chat">Вернуться к разговору (' + ui.chat.msgs.length + ")</button>";
  h += "</section>";
  h += '<div class="btns"><button class="btn ghost" style="font-size:14px" data-a="go" data-v="builder">Собрать блюдо самой</button><button class="btn ghost" style="font-size:14px" data-a="go" data-v="recipes">Мои рецепты</button></div>';
  return h;
}

/* ==================== ПОСОВЕТОВАТЬСЯ ==================== */
function chatSend(text) {
  text = String(text || "").trim(); if (!text || ui.chat.busy) return;
  ui.chat.msgs.push({ r: "u", t: text }); chatEnsure(); commit(true); ui.chat.draft = ""; ui.chat.busy = true; ui.chat.err = ""; ui.view = "chat"; render(); chatScroll();
  aiCall(Object.assign(aiFamily(), chefCtx(), { task: "chat", msgs: ui.chat.msgs.map((m) => ({ r: m.r, t: m.t })), codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    const rec = r.recipe && Array.isArray(r.recipe.ings) && r.recipe.ings.length ? aiClean(r.recipe) : null;
    const opts = rec ? [] : (Array.isArray(r.options) ? r.options : []).map((o) => String(o || "").trim().slice(0, 80)).filter(Boolean).slice(0, 4);
    const acts = chefActs(r.actions), go = CHEF_GO[r.go] ? r.go : null;
    ui.chat.msgs.push({ r: "a", t: String(r.reply || (rec ? "Вот рецепт." : "…")).slice(0, 3000), rec: rec, opts: acts.length ? [] : opts, acts: acts.length ? acts : null, go: go });
    ui.chat.busy = false; chatEnsure(); commit(true); if (ui.view === "chat") { render(); chatScroll(); }
  }, (e) => { ui.chat.busy = false; ui.chat.err = e.message; ui.chat.msgs.pop(); chatEnsure(); commit(true); ui.chat.draft = text; if (ui.view === "chat") render(); });
}
/* ---------- Шеф: знает приложение и твои данные, меняет — только по кнопке «Сделать» ---------- */
const CHEF_GO = { menu: ["cook", "Меню"], home: ["home", "Дома"], shop: ["shop", "Покупки"], recipes: ["recipes", "Мои рецепты"], settings: ["settings", "Настройки"], builder: ["builder", "Собрать блюдо самой"] };
function chefCtx() {
  const p = getPlan(), t = today();
  const plan = p ? p.days.filter((d) => d.date >= t).map((d) => dayLabel(d.date) + (d.date === t ? " (сегодня)" : "") + ": " + (slotsOf(d).map((k) => { const m = d[k]; return slotName(k).toLowerCase() + " — " + m.name + (m.kind === "left" ? " (доедаю)" : m.kind === "simple" ? " (простое)" : "") + (m.done ? " (уже)" : ""); }).join("; ") || "пусто")).slice(0, 10) : [];
  return {
    plan: plan, planStart: p && p.days.length ? dayLabel(p.days[0].date) : "",
    today: p && p.days.length ? Math.max(1, dayNum(t)) : 1,
    shop: S.shop.filter((x) => !x.done && !x.miss).map((x) => x.name + (x.qty ? " " + x.qty : "")).slice(0, 80),
    recs: S.recs.map((r) => r.name).slice(0, 60),
    events: evStore().slice(0, 15).map((e) => chatWhen(e.t) + ": " + e.text)
  };
}
function chefActs(a) {
  const out = [], str = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 60);
  (Array.isArray(a) ? a : []).slice(0, 8).forEach((x) => {
    if (!x || typeof x !== "object") return;
    const t = x.t;
    if (t === "shop_add" || t === "home_add") { const items = (Array.isArray(x.items) ? x.items : []).map((i) => ({ n: cap(str(i && i.n)), q: str(i && i.q, 30) })).filter((i) => i.n).slice(0, 20); if (items.length) out.push({ t: t, items: items }); }
    else if (t === "shop_del" || t === "home_del") { const names = (Array.isArray(x.names) ? x.names : []).map((n) => str(n)).filter(Boolean).slice(0, 20); if (names.length) out.push({ t: t, names: names }); }
    else if (t === "menu_set") { const day = Math.round(Number(x.day)), slot = String(x.slot || "d").charAt(0); if (day >= 1 && day <= 14 && "bld".indexOf(slot) >= 0 && str(x.name)) out.push({ t: t, day: day, slot: slot, name: cap(str(x.name, 80)), kind: x.kind === "simple" ? "simple" : "cook" }); }
    else if (t === "menu_del") { const day = Math.round(Number(x.day)), slot = String(x.slot || "").charAt(0); if (day >= 1 && day <= 14 && "bld".indexOf(slot) >= 0) out.push({ t: t, day: day, slot: slot }); }
  });
  return out;
}
function chefDayDate(n) { const p = getPlan(); return addDays(p && p.days.length ? p.days[0].date : today(), n - 1); }
function chefActText(a) {
  const list = (xs) => xs.map((i) => i.n + (i.q ? " " + i.q : "")).join(", ");
  if (a.t === "shop_add") return ["+", "В покупки: " + list(a.items)];
  if (a.t === "shop_del") return ["−", "Убрать из покупок: " + a.names.join(", ")];
  if (a.t === "home_add") return ["+", "Домой: " + list(a.items)];
  if (a.t === "home_del") return ["−", "Закончилось: " + a.names.join(", ")];
  if (a.t === "menu_set") return ["→", "В меню: " + a.day + " день, " + slotName(a.slot).toLowerCase() + " — " + a.name + (a.kind === "simple" ? " (простое)" : "")];
  if (a.t === "menu_del") return ["×", "Убрать из меню: " + a.day + " день, " + slotName(a.slot).toLowerCase()];
  return ["", ""];
}
function chefFind(list, name) { const k = shopKey(name); return list.find((x) => shopKey(x.name) === k) || list.find((x) => nameMatch(x.name, name) && nameMatch(name, x.name)) || list.find((x) => nameMatch(x.name, name)); }
function homeAddName(n, q) {
  const name = cap(String(n || "").trim()); if (!name) return;
  const lo = name.toLowerCase(), d = DICT_LIST.find((dd) => !dd.virtual && (dd.n.toLowerCase() === lo || (dd.syn || "").split(" ").indexOf(lo) >= 0));
  let np;
  if (d) { const df = dictDefaults(d); np = makeProd({ name: name, d: d.id, t: df.t, c: d.c, cell: d.cell, zone: df.z, l: 1, have: df.n0, max: df.n0, exp: df.s && df.s < 999 ? addDays(today(), df.s) : null, pk: d.pk, u: d.u }); }
  else { const kn = knownList().find((x) => x.n.toLowerCase() === lo), cat = kn ? kn.cat : "other"; np = makeProd({ name: name, t: "jar", zone: "f1", l: 1, exp: FRESH_CATS[cat] ? addDays(today(), 5) : null }); np.cat = cat; }
  const num = parseInt(q, 10); if (np.t === "count" && num > 0 && num < 100) { np.have = num; np.max = Math.max(np.max || 0, num); }
  S.prods.push(np);
  const k = shopKey(name); S.shop.forEach((x) => { if (!x.done && !x.miss && shopKey(x.name) === k) x.done = true; });
}
function chefApply(i) {
  const m = ui.chat.msgs[i]; if (!m || !m.acts || m.applied) return;
  ui.chefUndo = ui.chefUndo || {};
  ui.chefUndo[i] = JSON.stringify({ shop: S.shop, prods: S.prods, plan: getPlan() });
  const done = [];
  m.acts.forEach((a) => {
    if (a.t === "shop_add") a.items.forEach((it) => { const kn = knownList().find((x) => x.n.toLowerCase() === it.n.toLowerCase()), dd = DICT_LIST.find((x) => !x.virtual && x.n.toLowerCase() === it.n.toLowerCase()); shopAdd({ name: it.n, qty: it.q, d: dd ? dd.id : null, cat: dd ? dd.cat : kn ? kn.cat : "other", why: [["manual", "попросила Шефа"]] }); done.push(it.n); });
    else if (a.t === "shop_del") a.names.forEach((n) => { const x = chefFind(S.shop.filter((y) => !y.done), n); if (x) { S.shop.splice(S.shop.indexOf(x), 1); done.push(x.name); } });
    else if (a.t === "home_add") a.items.forEach((it) => { homeAddName(it.n, it.q); done.push(it.n); });
    else if (a.t === "home_del") a.names.forEach((n) => { const x = chefFind(S.prods.filter((y) => !isEmptyP(y)), n); if (x) { S.prods.splice(S.prods.indexOf(x), 1); done.push(x.name); } });
    else if (a.t === "menu_set") { if (!getPlan() || !getPlan().days.length) ensurePlanDay(today()); const date = chefDayDate(a.day), day = ensurePlanDay(date), slot = a.slot; const meal = cleanMeal({ name: a.name, kind: a.kind }, slot); meal.rec = null; putInMenu(date, slot, meal); if (meal.kind === "cook") { try { syncLeftovers(date, slot); } catch (e) {} } ui.pm.day = date; done.push(a.name); }
    else if (a.t === "menu_del") { const date = chefDayDate(a.day), day = planDay(date); if (day && day[a.slot]) { planBuyDrop([date + ":" + a.slot]); if (a.slot === "l" || a.slot === "d") day[a.slot] = null; else delete day[a.slot]; done.push(a.day + " день"); } }
  });
  m.applied = true; logEv("chef", "Шеф по просьбе: " + m.acts.map((a) => chefActText(a)[1]).join("; ")); chatEnsure(); commit(); toast(done.length ? "Сделала" : "Ничего не нашлось, что менять");
}
function chefUndo(i) {
  const m = ui.chat.msgs[i], snap = ui.chefUndo && ui.chefUndo[i]; if (!m || !snap) return;
  const o = JSON.parse(snap); S.shop = o.shop; S.prods = o.prods; if (o.plan) setPlan(o.plan); else S.udict = S.udict.filter((x) => !(x.id === "plan" && x.kind === "plan"));
  delete ui.chefUndo[i]; m.applied = false; chatEnsure(); commit(); toast("Вернула как было");
}
function chefCard(m, i) {
  let h = "";
  if (m.acts && m.acts.length) {
    h += '<div class="gbox chef3">' + m.acts.map((a) => { const x = chefActText(a); return '<div class="row3 chefrow"><b class="chefic">' + x[0] + '</b><span class="nm3">' + esc(x[1]) + "</span></div>"; }).join("") + "</div>";
    if (!m.applied) h += '<div class="btns"><button class="btn acc" data-a="chefDo" data-i="' + i + '">Сделать</button><button class="btn" data-a="chefNo" data-i="' + i + '">Не надо</button></div>';
    else h += '<div class="btns"><span class="btn green" role="status">Сделано ✓</span>' + (ui.chefUndo && ui.chefUndo[i] ? '<button class="btn" data-a="chefBack" data-i="' + i + '">Вернуть</button>' : "") + "</div>";
  }
  if (m.go) h += '<button class="btn" data-a="chefGo" data-v="' + m.go + '">Открыть «' + CHEF_GO[m.go][1] + "» ›</button>";
  return h;
}
function chatScroll() { setTimeout(() => { const sc = $("#scroller"); if (sc) sc.scrollTop = sc.scrollHeight; }, 30); }
function vChat() {
  let h = hdr("Нейронка-повар", "Посоветоваться", '<button class="ibtn" data-a="go" data-v="cook" aria-label="Назад">' + ICON.x + "</button>");
  if (!ui.chat.msgs.length && !ui.chat.busy) h += '<p class="p muted">Напиши своими словами, что хочешь приготовить или что есть дома.</p>';
  ui.chat.msgs.forEach((m, i) => {
    if (m.r === "u") h += '<div style="align-self:flex-end;max-width:85%;padding:10px 14px;border-radius:18px 18px 4px 18px;background:#F6E3B0;font-size:15px;font-weight:600;line-height:1.45;white-space:pre-wrap">' + esc(m.t) + "</div>";
    else {
      h += '<div style="align-self:flex-start;max-width:92%;padding:12px 14px;border-radius:18px 18px 18px 4px;background:#fff;border:1px solid var(--line);font-size:15px;font-weight:600;line-height:1.5;white-space:pre-wrap;display:flex;flex-direction:column;gap:10px"><span>' + esc(m.t) + "</span>";
      if (m.rec) {
        h += '<button class="btn acc" style="white-space:normal;min-height:52px;line-height:1.25" data-a="chatRec" data-i="' + i + '">Открыть рецепт: ' + esc(m.rec.name) + "</button>";
        h += '<div class="btns"><button class="btn' + (m.saved ? " green" : "") + '" style="font-size:14px" data-a="chatSave" data-i="' + i + '"' + (m.saved ? " disabled" : "") + ">" + (m.saved ? "В рецептах ✓" : "В мои рецепты") + '</button><button class="btn" style="font-size:14px" data-a="chatCooked" data-i="' + i + '">Приготовила</button></div><button class="btn' + (m.inMenu ? " green" : "") + '" style="font-size:14px;min-height:44px" data-a="chatMenu" data-i="' + i + '">' + (m.inMenu ? "В меню: " + esc(m.inMenu) + " ✓" : "Поставить в меню на…") + "</button>";
      }
      if (m.opts && m.opts.length && i === ui.chat.msgs.length - 1 && !ui.chat.busy) h += '<span class="small muted">Выбери — пришлю рецепт:</span>' + m.opts.map((o, k) => '<button class="btn" style="white-space:normal;min-height:48px;line-height:1.25;justify-content:flex-start;text-align:left;font-size:15px" data-a="chatOpt" data-i="' + i + '" data-k="' + k + '">' + esc(o) + "</button>").join("");
      h += "</div>";
    }
  });
  if (ui.chat.busy) h += '<div style="align-self:flex-start;padding:10px 14px;border-radius:18px;background:#fff;border:1px solid var(--line);font-size:15px;font-weight:700;color:#6A5646">Думаю… обычно 10–30 секунд</div>';
  if (ui.chat.err) h += '<p class="small" style="color:#C2452F;margin:0">' + esc(ui.chat.err) + "</p>";
  h += '<textarea class="in" id="chatQ" data-in="chatDraft" rows="2" style="padding:10px 14px;min-height:64px;line-height:1.4;font-size:15px;font-weight:600;resize:none" placeholder="' + (ui.chat.msgs.length ? "Уточнить: а без сливок? а что Мише?" : "Что хочешь приготовить?") + '">' + esc(ui.chat.draft) + "</textarea>";
  h += '<div class="btns"><button class="btn acc" style="flex:2" data-a="chatSend"' + (ui.chat.busy ? " disabled" : "") + '>Отправить</button><button class="btn" data-a="chatNew"' + (ui.chat.busy ? " disabled" : "") + ">Новый разговор</button></div>";
  return h;
}

/* ==================== ДОМА (простой список) ==================== */
function catOf(p) {
  if (p.cat && SHOP_CATS.some((c) => c[0] === p.cat)) return p.cat;
  const z = zoneById(p.zone); if (z && z.place === "freezer") return "frozen";
  const d = DICT[p.d]; return d && d.cat ? d.cat : "other";
}
function qtyShort(p) {
  const n = p.packs || 1;
  if (p.t === "count") return (p.have || 0) + " шт";
  if (p.t === "can") return n > 1 ? n + " банки" : "есть";
  const l = p.l || 0, w = l >= 0.8 ? "полная" : l >= 0.45 ? "половина" : l >= 0.2 ? "мало" : "почти нет";
  return (n > 1 ? n + " уп. · " : "") + w;
}

/* значки продуктов: подбираются по названию, иначе — по категории */
const CAT_EMO = { ready: "🍱", veg: "🥕", dairy: "🥛", protein: "🐟", grocery: "🌾", nuts: "🥜", sauce: "🫙", frozen: "❄️", other: "🍽️" };
const FOOD_EMO = [
  [/кокос/, "🥥"], [/арахисов/, "🥜"], [/сливочн.*масл|масл.*сливочн/, "🧈"], [/оливк|маслин/, "🫒"], [/масло/, "🫗"],
  [/мороже/, "🍨"], [/пельмен|вареник|хинкал/, "🥟"], [/пицц/, "🍕"], [/бульон|суп|борщ/, "🍲"], [/остатк|заготовк/, "🍱"],
  [/яйц|яйко/, "🥚"], [/сыр|фет|моцарел|пармез|халуми|брынз|рикот|маскарпоне|творог|творож/, "🧀"],
  [/молок|кефир|йогурт|ряженк|сливк|сметан|айран/, "🥛"],
  [/креветк|кальмар|мидии|морепрод/, "🦐"], [/лосос|форел|сёмг|семг|рыб|треск|минта|тунец|скумбр|сельд|судак|дорад|сибас|горбуш/, "🐟"],
  [/куриц|курин|индейк|бедр|крыл/, "🍗"], [/колбас|ветчин|бекон|сосиск|сардельк/, "🥓"], [/свинин|говяд|фарш|мяс|котлет|телят|баран/, "🥩"],
  [/тофу/, "🧊"], [/огур/, "🥒"], [/кабач|цукин/, "🥒"], [/черри|томат|помидор/, "🍅"], [/морков/, "🥕"], [/картоф|картош/, "🥔"],
  [/тыкв/, "🎃"], [/баклаж/, "🍆"], [/перец|перц/, "🫑"], [/чеснок/, "🧄"], [/лук/, "🧅"], [/брокк|цветн.*капуст/, "🥦"], [/капуст|пекин|кимчи/, "🥬"],
  [/шпинат|салат|рукол|айсберг|романо|мангольд/, "🥬"], [/зелень|кинз|петруш|укроп|базил|мят|тимьян|розмарин/, "🌿"], [/гриб|шампин|вешенк/, "🍄"],
  [/авокад/, "🥑"], [/лимон|лайм/, "🍋"], [/апельсин|мандарин|грейпф/, "🍊"], [/яблок|гранат/, "🍎"], [/груш/, "🍐"], [/банан/, "🍌"], [/клубн|малин|вишн|ягод/, "🍓"],
  [/черник|голубик/, "🫐"], [/виноград|изюм/, "🍇"], [/кукуруз/, "🌽"], [/горош|эдамам|стручк/, "🫛"], [/нут|фасол|чечевиц|бобов|маш/, "🫘"],
  [/рис/, "🍚"], [/макарон|паста|спагет|лапш|соба|удон|фунчоз|пенне|фузилл/, "🍝"], [/хлеб|лаваш|тост|батон|булк|тортил|пит/, "🍞"],
  [/греч|булгур|киноа|кускус|овся|круп|пшен|перлов|мук|хлопь/, "🌾"], [/орех|миндал|кешью|фундук|фисташ/, "🥜"], [/семеч|кунжут|чиа|семен/, "🌻"],
  [/мёд|сироп|варень|джем/, "🍯"], [/шоколад|какао/, "🍫"], [/кофе/, "☕"], [/чай/, "🍵"], [/соль|сахар|специ|приправ/, "🧂"], [/сок|вода|морс|лимонад/, "🧃"],
  [/песто|соус|кетчуп|майонез|горчиц|уксус|соев|терияк|хумус|тахин|заправк/, "🫙"], [/свёкл|свекл|редис/, "🟣"]
];
function foodEmo(name, cat) { const n = String(name || "").toLowerCase(); for (const r of FOOD_EMO) if (r[0].test(n)) return r[1]; return CAT_EMO[cat] || "🍽️"; }
function emoBadge(e, bg) { return '<span aria-hidden="true" style="flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;line-height:1;background:' + (bg || "#F4ECE0") + '">' + e + "</span>"; }
const EXP_COL = { urgent: "#C2452F", soon: "#B07A10", fresh: "#6A5646", unknown: "#9A8B7C" };
function homeRow(p) {
  const st = pStatus(p);
  return '<button style="display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:6px 0;border:none;border-top:1px solid var(--line2);background:transparent;text-align:left;font-family:inherit;color:inherit;cursor:pointer" data-a="prod" data-id="' + p.id + '">' + emoBadge(foodEmo(p.name, catOf(p)), (SHOP_CATS.find((c) => c[0] === catOf(p)) || [0, 0, "#F4ECE0"])[2]) + '<span style="flex:1;min-width:0;font-size:15px;font-weight:800;line-height:1.3">' + esc(p.name) + '</span><span style="flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:1px"><span style="font-size:13px;font-weight:700;color:#4F4237">' + esc(qtyShort(p)) + '</span><span style="font-size:12px;font-weight:800;color:' + EXP_COL[st] + '">' + (p.exp ? esc(expLabel(p)) : "") + "</span></span></button>";
}
function vHome() {
  const all = S.prods.filter((p) => !isEmptyP(p));
  let h = hdr(all.length + " " + plural(all.length, "продукт", "продукта", "продуктов"), "Дома");
  h += '<button class="btn acc" style="min-height:52px" data-a="add">' + ICON.plus + " Добавить продукт</button>";
  if (aiOn()) h += '<div class="btns"><label class="btn" style="cursor:pointer;gap:4px;flex-direction:column;min-height:64px;line-height:1.15">' + ICON.camera + '<span>Фото чека</span><input type="file" accept="image/*" data-ch="receipt" style="display:none"></label><label class="btn" style="cursor:pointer;gap:4px;flex-direction:column;min-height:64px;line-height:1.15">' + ICON.camera + '<span>Фото продуктов</span><input type="file" accept="image/*" data-ch="photo" style="display:none"></label></div>';
  const soon = all.filter((p) => pStatus(p) === "urgent" || pStatus(p) === "soon").sort((a, b) => (a.exp < b.exp ? -1 : 1));
  if (soon.length) h += '<section class="card" style="gap:0;padding:0;overflow:hidden;border-color:#EBC9A8"><div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#F9D9C4"><span aria-hidden="true" style="font-size:22px;line-height:1">⏰</span><span style="flex:1;font-family:Lora,Georgia,serif;font-size:18px;font-weight:700;color:#8A3A16">Пора доесть</span><span style="font-size:13px;font-weight:800;color:#4F4237;background:rgba(255,255,255,.7);border-radius:999px;padding:2px 10px">' + soon.length + '</span></div><div style="padding:0 14px 4px;background:#FFF8F2">' + soon.map(homeRow).join("").replace("border-top:1px solid var(--line2)", "border-top:none") + "</div></section>";
  if (!all.length) h += '<div class="empty"><h3>Пока пусто</h3><p class="p">Добавь продукты вручную, по фото или сфоткай чек в «Покупках».</p></div>';
  SHOP_CATS.forEach((c) => {
    const its = all.filter((p) => catOf(p) === c[0] && soon.indexOf(p) < 0).sort((a, b) => a.name.localeCompare(b.name, "ru"));
    if (!its.length) return;
    h += '<section class="card" style="gap:0;padding:0;overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:' + c[2] + '"><span aria-hidden="true" style="font-size:22px;line-height:1">' + CAT_EMO[c[0]] + '</span><span style="flex:1;font-family:Lora,Georgia,serif;font-size:18px;font-weight:700">' + c[1] + '</span><span style="font-size:13px;font-weight:800;color:#4F4237;background:rgba(255,255,255,.7);border-radius:999px;padding:2px 10px">' + its.length + '</span></div><div style="padding:0 14px 4px">' + its.map(homeRow).join("").replace("border-top:1px solid var(--line2)", "border-top:none") + "</div></section>";
  });
  const expired = S.prods.filter((p) => p.exp && diffDays(today(), p.exp) < 0).length;
  if (S.prods.length) h += '<div class="btns">' + (expired ? '<button class="btn ghost" style="min-height:44px;font-size:14px;color:#B5562A" data-a="homeExp">Убрать просроченное (' + expired + ")</button>" : "") + '<button class="btn ghost" style="min-height:44px;font-size:14px;color:#B5562A" data-a="homeClear">Очистить всё</button></div>';
  return h;
}
function shProd2(sh) {
  const p = prodById(sh.id); if (!p) return "";
  const cat = SHOP_CATS.find((c) => c[0] === catOf(p));
  let h = '<div class="between"><h2>' + esc(p.name) + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<p class="small muted" style="margin:0">' + esc(cat ? cat[1] : "") + " · срок: " + esc(expLabel(p)) + "</p>";
  h += '<div class="lbl">Сколько есть</div>';
  if (p.t === "count") h += '<div class="stepper"><button data-a="pCount" data-v="-1" aria-label="Минус один">−</button><span>' + p.have + ' шт</span><button class="plus" data-a="pCount" data-v="1" aria-label="Плюс один">+</button></div>';
  else {
    if (p.t !== "can") h += '<div class="lv">' + [[0.1, "Почти нет"], [0.35, "Мало"], [0.6, "Половина"], [1, "Полная"]].map((o) => '<button class="' + (Math.abs((p.l || 0) - o[0]) < 0.13 ? "on" : "") + '" data-a="pLevel" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    h += '<div class="row"><span style="flex:1;font-size:14px;font-weight:800">' + (p.t === "can" ? "Банок" : "Упаковок, считая открытую") + '</span><button class="chip" style="min-width:44px;min-height:44px;justify-content:center" data-a="pPacks" data-v="-1" aria-label="Меньше">−</button><span style="min-width:28px;text-align:center;font-size:16px;font-weight:800">' + (p.packs || 1) + '</span><button class="chip" style="min-width:44px;min-height:44px;justify-content:center" data-a="pPacks" data-v="1" aria-label="Больше">+</button></div>';
  }
  h += '<label class="lbl">Годен до<input class="in" type="date" id="pExp" data-ch="pExp" value="' + (p.exp || "") + '"></label><div class="chips">' + [["3", "+3 дня"], ["7", "+неделя"], ["30", "+месяц"], ["", "Без срока"]].map((o) => '<button class="chip" data-a="pExpQuick" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
  const inShop = S.shop.some((x) => !x.done && (x.pid === p.id || (p.d && x.d === p.d)));
  h += '<div class="btns"><button class="btn' + (inShop ? " green" : "") + '" data-a="pShop">' + (inShop ? "В покупках ✓" : "В покупки") + '</button><button class="btn acc" data-a="pGone">Закончилось</button></div>';
  h += '<details><summary>Название, категория и тара ›</summary><div style="display:flex;flex-direction:column;gap:10px;padding-top:6px"><label class="lbl">Название<input class="in" id="pName" data-in="pName" value="' + esc(p.name) + '"></label><div class="lbl">Тара</div><div class="chips">' + TARA.map((t) => '<button class="chip' + (p.t === t[0] ? " on" : "") + '" data-a="pTara" data-id="' + t[0] + '">' + t[1] + "</button>").join("") + "</div>" + '<div class="lbl">Категория</div><div class="chips">' + SHOP_CATS.map((c) => '<button class="chip' + (catOf(p) === c[0] ? " on" : "") + '" data-a="pCat" data-v="' + c[0] + '">' + c[1] + "</button>").join("") + "</div></div></details>";
  return h;
}
function shAdd2(sh) {
  if (!sh.pick) return shAdd(sh);
  const d = sh.pick;
  let h = '<div class="between"><h2>Добавить</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<label class="lbl">Что добавить<input class="in" id="addQ" data-in="addQ" type="text" autocomplete="off" value="' + esc(sh.q || "") + '"></label>';
  if (d.custom) h += '<div class="lbl">Категория</div><div class="chips">' + SHOP_CATS.map((c) => '<button class="chip' + (sh.cat === c[0] ? " on" : "") + '" data-a="addCat" data-v="' + c[0] + '">' + c[1] + "</button>").join("") + "</div>";
  h += '<div class="lbl">Тара</div><div class="chips">' + TARA.map((t) => '<button class="chip' + (sh.tara === t[0] ? " on" : "") + '" data-a="addTara" data-id="' + t[0] + '">' + t[1] + "</button>").join("") + "</div>";
  if (sh.tara === "count") h += '<div class="lbl">Сколько штук</div><div class="stepper"><button data-a="addCount" data-v="-1">−</button><span>' + sh.have + ' шт</span><button class="plus" data-a="addCount" data-v="1">+</button></div>';
  else h += '<div class="row"><span style="flex:1;font-size:14px;font-weight:800">Сколько упаковок</span><button class="chip" style="min-width:44px;min-height:44px;justify-content:center" data-a="addPacks" data-v="-1" aria-label="Меньше">−</button><span style="min-width:28px;text-align:center;font-size:16px;font-weight:800">' + sh.packs + '</span><button class="chip" style="min-width:44px;min-height:44px;justify-content:center" data-a="addPacks" data-v="1" aria-label="Больше">+</button></div>';
  h += '<div class="lbl">Годен до' + (sh.srokDef ? " — обычно хранится " + sh.srokDef + " " + plural(sh.srokDef, "день", "дня", "дней") : "") + '</div><input class="in" type="date" id="addExp" data-ch="addExp" value="' + (sh.exp || "") + '"><div class="chips">' + SROK.map((s) => '<button class="chip' + (sh.srok === s[0] ? " on" : "") + '" data-a="addSrok" data-v="' + s[0] + '">' + s[1] + "</button>").join("") + "</div>";
  h += '<button class="btn acc" data-a="addCommit">Добавить</button>';
  return h;
}

/* ==================== ПОКУПКИ ==================== */
function shopGroupText(fresh) {
  const its = S.shop.filter((x) => !x.done && isFresh(x) === fresh);
  return its.map((x) => x.name + (x.qty ? " — " + x.qty : "")).join("\n");
}
function shopRow(x) {
  return '<label class="check"><input type="checkbox" data-ch="shDone" data-id="' + x.id + '">' + emoBadge(foodEmo(x.name, x.cat)) + '<span style="flex:1;min-width:0;font-size:16px;font-weight:800;line-height:1.3">' + esc(x.name) + '</span><span style="flex:none;font-size:15px;font-weight:800;color:#4F4237;text-align:right">' + esc(x.qty) + '</span><button class="x" style="border:none;background:transparent;width:36px;height:44px" data-a="shDel" data-id="' + x.id + '" aria-label="Удалить ' + esc(x.name) + '">' + ICON.x + "</button></label>";
}
function vShop2() {
  const todo = S.shop.filter((x) => !x.done), done = S.shop.filter((x) => x.done);
  const p = getPlan();
  let h = hdr(p && p.days.some((d) => d.date >= today()) ? "Под меню и то, что закончилось" : todo.length ? "Осталось купить " + todo.length : "Список пуст", "Покупки", '<button class="ibtn" data-a="share" aria-label="Поделиться всем списком">' + ICON.share + "</button>");
  if (todo.length) h += '<p class="small muted" style="margin:0">Отмечай галочкой, что положила в корзину.</p>';
  h += '<label class="btn" style="min-height:48px;font-size:15px;gap:10px;cursor:pointer"' + (aiOn() ? "" : ' aria-disabled="true"') + ">" + ICON.camera + 'Купила — сфоткать чек<input type="file" accept="image/*" data-ch="receipt" style="display:none"></label>';
  [[true, "Свежее — заехать по пути", "портится быстро"], [false, "База — в доставку", "можно заказать заранее"]].forEach((g) => {
    const its = todo.filter((x) => isFresh(x) === g[0]);
    if (!its.length) return;
    h += '<section class="card" style="gap:2px"><div class="between" style="padding-bottom:4px"><span style="font-size:15px;font-weight:800">' + g[1] + '</span><span class="small muted">' + g[2] + "</span></div>" + its.map(shopRow).join("") + '<button class="btn" style="margin-top:8px;min-height:48px;background:#FAF3E8" data-a="shCopyG" data-v="' + (g[0] ? "1" : "") + '">' + (g[0] ? "Скопировать список" : "Скопировать для доставки") + "</button></section>";
  });
  if (!S.shop.length) h += '<div class="empty"><h3>Здесь пока пусто</h3><p class="p">Список собирается сам, когда составляешь меню. Ещё сюда попадает то, что закончилось. Или впиши вручную ниже.</p></div>';
  h += '<div class="row"><input class="in" id="shDraft" data-in="shDraft" placeholder="Добавить своё: например, лимоны" value="' + esc(ui.sh.draft) + '" enterkeyhint="done"><button class="ibtn acc" data-a="shAdd" aria-label="Добавить в список">' + ICON.plus + "</button></div>";
  if (done.length) h += '<section class="card" style="background:#EAF3E4;border-color:#C9DDBF"><span style="font-size:15px;font-weight:800;color:#2F4A22">Купила · ' + done.length + '</span><span class="small" style="color:#3E5A30">Нажми «Купила», когда вернёшься: продукты появятся в «Дома», список очистится. Сняла галочку — вернётся в список.</span>' + done.map((x) => '<label class="row" style="min-height:44px"><input type="checkbox" checked data-ch="shDone" data-id="' + x.id + '" style="width:22px;height:22px;accent-color:#4E9A64"><span style="flex:1;font-size:14px;font-weight:600;color:var(--soft);text-decoration:line-through">' + esc(x.name) + '</span><span class="small soft">' + esc(x.qty) + "</span></label>").join("") + '<button class="btn acc" style="min-height:54px" data-a="shUnpack">Купила — положить домой (' + done.length + ')</button></section>';
  if (S.shop.length) h += '<button class="btn ghost" style="min-height:44px;color:#B5562A" data-a="shClear">Очистить список</button>';
  return h;
}

/* ---------- чек: какие строки вычеркнуть из покупок ---------- */
function receiptMatch(it) { const m = (x) => (it.same && x.d === it.same) || nameMatch(x.name, it.name) || (x.alt && nameMatch(x.alt, it.name)) || (it.same && DICT[it.same] && nameMatch(x.name, DICT[it.same].n)); return S.shop.find((x) => x.done && m(x)) || S.shop.find((x) => !x.done && m(x)) || null; }

/* ---------- действия ---------- */
Object.assign(A, {
  pmN(d) { ui.pm.n = Number(d.v); render(); },
  pmMeals(d) { const has = ui.pm.meals.indexOf(d.v) >= 0; let m = has ? ui.pm.meals.replace(d.v, "") : ui.pm.meals + d.v; if (!m) return; ui.pm.meals = ["b", "l", "d"].filter((x) => m.indexOf(x) >= 0).join(""); try { localStorage.setItem("kl-meals", ui.pm.meals); } catch (e) {} render(); },
  pmOpen() { ui.pm.open = !ui.pm.open; render(); },
  chatSend() { const el = $("#chatQ"), t = String((el ? el.value : ui.chat.draft) || "").trim(); if (!t) return; const hits = /(добав|убер|убрать|постав|замен|удал|перенес|запиш|отмет|купил|доел|закончил|как |где |что у меня)/i.test(t) ? [] : menuDishMentions(t); if (hits.length) { ui.chat.draft = t; ui.sheet = { type: "chatGuard", text: t, hits: hits }; render(); return; } chatSend(t); },
  histTab(d) { if (ui.sheet) { ui.sheet.tab = d.v; render(); } },
  evOpen(d) {
    const e = evStore()[Number(d.i)]; if (!e || !e.ref) return;
    if (e.ref.r && S.recs.some((r) => r.id === e.ref.r)) { A.openRec({ id: e.ref.r }); return; }
    if (e.ref.d && planDay(e.ref.d)) { ui.view = "cook"; ui.pm.day = e.ref.d; ui.sheet = null; if (e.ref.ask && e.ref.s && planMeal(e.ref.d, e.ref.s)) { A.dAsk({ v: e.ref.d, s: e.ref.s }); return; } render(); }
  },
  chefDo(d) { chefApply(Number(d.i)); },
  chefNo(d) { const m = ui.chat.msgs[Number(d.i)]; if (m) { m.acts = null; chatEnsure(); commit(true); render(); } },
  chefBack(d) { chefUndo(Number(d.i)); },
  chefGo(d) { const g = CHEF_GO[d.v]; if (g) A.go({ v: g[0] }); },
  chefAsk(d) { chatSend(d.v); },
  guardChat() { const t = ui.sheet.text; ui.sheet = null; chatSend(t); },
  guardDish(d) { const sh = ui.sheet, x = sh.hits[Number(d.i)]; ui.chat.draft = ""; ui.view = "cook"; ui.pm.day = x.date; ui.sheet = { type: "dishAsk", date: x.date, slot: x.slot, draft: "" }; render(); dishAskSend(sh.text); },
  chatHist() { ui.sheet = { type: "chatHist" }; render(); },
  chatOpen(d) { const c = chatStore().find((x) => x.id === d.v); if (!c || ui.chat.busy) return; ui.chat = { msgs: c.msgs, busy: false, err: "", draft: "", cid: c.id }; ui.sheet = null; ui.view = "chat"; render(); chatScroll(); },
  chatDelHist(d) { const L = chatStore(), i = L.findIndex((x) => x.id === d.v); if (i >= 0) L.splice(i, 1); if (ui.chat.cid === d.v) ui.chat = { msgs: [], busy: false, err: "", draft: "", cid: null }; commit(); },
  chatPreset() { chatSend("Что мне приготовить из того, что есть дома? Предложи 2–3 варианта."); },
  chatNew() { ui.chat = { msgs: [], busy: false, err: "", draft: "", cid: null }; render(); setTimeout(() => { const i = $("#chatQ"); if (i) i.focus(); }, 60); },
  meOpen(d) { const m = planMeal(d.v, d.s); ui.sheet = { type: "mealEdit", date: d.v, slot: d.s, name: "", res: m ? m.rec : null }; render(); },
  meSwap() { const sh = ui.sheet; ui.sheet = null; aiSwap(sh.date, sh.slot); },
  meOwn() {
    const sh = ui.sheet, el = $("#meName"), name = String((el ? el.value : sh.name) || "").trim();
    if (!name) { toast("Впиши название блюда"); return; }
    putInMenu(sh.date, sh.slot, cleanMeal({ name: name, time: 30 }, sh.slot)); ui.sheet = null; commit(); toast("Добавила в меню: " + cap(name));
  },
  mDel(d) {
    const day = planDay(d.v); if (!day || !day[d.s]) return;
    const key = d.v + ":" + d.s; logEv("del", "Убрала из меню: " + day[d.s].name + " (" + dayLabel(d.v) + ", " + slotName(d.s).toLowerCase() + ")", { d: d.v }); ui.undo = { date: d.v, slot: d.s, meal: day[d.s], shop: JSON.parse(JSON.stringify(S.shop)), lefts: leftsOf(key).map((x) => [x[0], x[1], planDay(x[0])[x[1]]]) };
    planBuyDrop([key]); leftsOf(key).forEach((x) => { planDay(x[0])[x[1]] = null; }); day[d.s] = null; commit();
  },
  mUndo() { const u = ui.undo; if (!u) return; const day = planDay(u.date); if (day) { day[u.slot] = u.meal; S.shop = u.shop; (u.lefts || []).forEach((x) => { const dd = planDay(x[0]); if (dd && !dd[x[1]]) dd[x[1]] = x[2]; }); } ui.undo = null; commit(); },
  meDel() { const sh = ui.sheet, day = planDay(sh.date); if (!day) return; planBuyDrop([sh.date + ":" + sh.slot]); day[sh.slot] = null; ui.sheet = null; commit(); toast("Убрала из меню"); },
  chatMenu(d) { const m = ui.chat.msgs[Number(d.i)]; if (!m || !m.rec) return; openToMenu(m.rec, Number(d.i)); },
  recToMenu() { const r = S.recs.find((x) => x.id === ui.r.open); if (r) openToMenu(bookToRes(r)); },
  bToMenu() { if (!ui.b.items.length) return; openToMenu(builderToRes()); },
  tmPort(d) { ui.sheet.portions = Number(d.v); render(); },
  tmDay(d) { ui.sheet.date = d.v; render(); },
  tmSlot(d) { ui.sheet.slot = d.v; render(); },
  tmGo(d) {
    const sh = ui.sheet, r = sh.rec;
    const day0 = ensurePlanDay(sh.date), slot = d && d.v ? d.v : freeSlot(day0, sh.slot);
    const meal = cleanMeal({ name: r.name, time: r.time, kcal: r.kcal, p: r.p, portions: sh.portions || 1 }, slot); meal.rec = (sh.portions || 1) > 1 ? null : r;
    const need = putInMenu(sh.date, slot, meal); ui.pm.day = sh.date; syncLeftovers(sh.date, slot);
    const m = sh.i != null ? ui.chat.msgs[sh.i] : null; if (m) m.inMenu = dayLabel(sh.date) + ", " + slotName(slot);
    ui.sheet = null; commit(); toast("Добавила в меню" + (need.length ? ". В покупки: " + need.join(", ") : ". Всё нужное есть дома"));
  },
  hintOff() { try { localStorage.setItem("kl-hint-home", "1"); } catch (e) {} render(); },
  homeSort(d) { ui.homeSort = d.v; render(); },
  homeCat(d) { ui.homeCat = ui.homeCat === d.v ? "" : d.v; render(); },
  dMore(d) { ui.sheet = { type: "dishMore", date: d.v, slot: d.s }; render(); },
  dSwap() { const sh = ui.sheet; ui.sheet = null; aiSwap(sh.date, sh.slot); },
  dDel() { const sh = ui.sheet; ui.sheet = null; A.mDel({ v: sh.date, s: sh.slot }); },
  dAsk(d) { ui.sheet = { type: "dishAsk", date: d.v, slot: d.s, draft: "" }; render(); dishAskScroll(); },
  dAskQuick(d) { dishAskSend(d.v); },
  dAskSend() { const el = $("#dAskQ"); dishAskSend(el ? el.value : ui.sheet.draft); },
  dAskClear() { const sh = ui.sheet, m = planMeal(sh.date, sh.slot); if (m) m.ask = []; commit(); },
  dApply(d) {
    const sh = ui.sheet, m = planMeal(sh.date, sh.slot); if (!m) return; const x = (m.ask || [])[Number(d.i)]; if (!x || !x.rec) return;
    const key = sh.date + ":" + sh.slot; logEv("edit", "Изменила блюдо: " + m.name + " → " + x.rec.name, { d: sh.date, s: sh.slot }); planBuyDrop([key]);
    m.rec = x.rec; m.name = x.rec.name || m.name; if (x.rec.kcal) m.kcal = x.rec.kcal; if (x.rec.p) m.p = x.rec.p; if (x.rec.time) m.time = x.rec.time; x.applied = true;
    commit(); toast("Поменяла блюдо: " + m.name);
  },
  pmRhythm(d) { ui.pm.rhythm = d.v; try { localStorage.setItem("kl-rhythm", d.v); } catch (e) {} render(); },
  mPort(d) {
    const m = planMeal(d.v, d.s); if (!m) return; const n = Number(d.n); if ((m.portions || 1) === n) return;
    m.portions = n; m.rec = null; delete recQ[d.v + ":" + d.s]; syncLeftovers(d.v, d.s); commit();
    toast(n > 1 ? "Остатки разложила на следующие " + (n - 1) + " " + plural(n - 1, "приём", "приёма", "приёмов") + " пищи. Пересчитываю рецепт" : "Готовлю на один раз. Пересчитываю рецепт");
  },
  mEat(d) { const m = planMeal(d.v, d.s); if (!m || m.eaters === d.n) return; m.eaters = d.n; m.rec = null; delete recQ[d.v + ":" + d.s]; leftsOf(d.v + ":" + d.s).forEach((x) => { planDay(x[0])[x[1]].eaters = d.n; }); commit(); toast(d.n === "me" ? "Только ты — пересчитываю рецепт" : "Вдвоём — пересчитываю рецепт"); },
  mEat2(d) { const m = planMeal(d.v, d.s); if (!m) return; m.eaters = m.eaters === "me" ? "two" : "me"; commit(); },
  mAte(d) {
    const m = planMeal(d.v, d.s); if (!m) return; m.done = true;
    if (m.kind === "left") { const pr = S.prods.find((x) => !isEmptyP(x) && catOf(x) === "ready" && nameMatch(x.name, m.name)); if (pr) { pr.have = Math.max(0, (pr.have || 1) - 1); if (!pr.have) S.prods = S.prods.filter((x) => x !== pr); } }
    commit();
  },
  pmDay(d) { ui.undo = null; ui.pm.day = d.v; render(); const sc = $("#scroller"); if (sc) sc.scrollTop = 0; },
  mCook(d) { const m = planMeal(d.v, d.s); if (!m || !m.rec) return; ui.sheet = { type: "mealRec", date: d.v, slot: d.s, meal: m, res: m.rec, busy: false, err: "", saved: false }; A.mrCooked(); },
  mMiss(d) { const m = planMeal(d.v, d.s); if (!m || !m.rec) return; const key = d.v + ":" + d.s, need = m.rec.ings.filter((i) => !ingHome(i) && !inShop(i.n)); need.forEach((i) => { const dd = DICT[i.d]; planBuyAdd({ n: i.n, q: i.q, cat: (dd && dd.cat) || "other" }, [key]); }); commit(); toast("Добавила в покупки: " + need.map((i) => i.n.toLowerCase()).join(", ")); },
  mRetry(d) { delete recQ[d.v + ":" + d.s]; loadMealRec(d.v, d.s); render(); },
  meTweak() { const sh = ui.sheet; openMealRec({ date: sh.date, slot: sh.slot }); },
  meMove(d) {
    const sh = ui.sheet, a = planDay(sh.date), b = planDay(d.v); if (!a || !b || !a[sh.slot]) return;
    const to = freeSlot(b, sh.slot[0]), ka = sh.date + ":" + sh.slot, kb = d.v + ":" + to;
    b[to] = a[sh.slot]; a[sh.slot] = null;
    leftsOf(ka).forEach((x) => { planDay(x[0])[x[1]].from = kb; }); if (b[to].kind === "cook" && (b[to].portions || 1) > 1) syncLeftovers(d.v, to);
    S.shop.forEach((x) => { if (x.pl) x.pl = x.pl.map((k) => (k === ka ? kb : k)); });
    ui.sheet = null; ui.pm.day = d.v; commit(); toast("Перенесла на " + dayLabel(d.v));
  },

  shopMode(d) { ui.shopMode = d.v; render(); },
  shItem(d) { ui.shHintSeen = true; ui.sheet = { type: "shopItem", id: d.id, alt: null }; render(); },
  siBought() { const x = S.shop.find((y) => y.id === ui.sheet.id); if (!x) return; x.done = true; x.miss = false; x.alt = ""; ui.sheet = null; commit(); },
  siAlt() { const el = $("#siAlt"), v = String((el ? el.value : ui.sheet.alt) || "").trim(); if (!v) { toast("Впиши, что взяла вместо"); return; } A.siAltPick({ v: v, c: "" }); },
  siAltPick(d) { const x = S.shop.find((y) => y.id === ui.sheet.id); if (!x) return; x.alt = cap(d.v); x.done = true; x.miss = false; if (d.c) x.altCat = d.c; remember(x.alt, d.c || x.cat); ui.sheet = null; commit(); toast("Отметила: вместо «" + x.name + "» взяла «" + x.alt + "»"); },
  siMiss() { const x = S.shop.find((y) => y.id === ui.sheet.id); if (!x) return; x.miss = !x.miss; x.done = false; x.alt = ""; ui.sheet = null; commit(); },
  siDel() { const id = ui.sheet.id; S.shop = S.shop.filter((y) => y.id !== id); ui.sheet = null; commit(); },
  shClearDone() { const n = S.shop.filter((x) => x.done).length; S.shop = S.shop.filter((x) => !x.done); commit(); toast("Убрала из списка: " + n + " — домой не клала"); },
  shTog(d) { const x = S.shop.find((y) => y.id === d.id); if (x) { x.done = !x.done; if (!x.done) x.alt = ""; x.miss = false; commit(); } },
  addMenu() { ui.sheet = { type: "addMenu" }; render(); },
  chatPreset2() { chatSend("Что у меня скоро испортится и что из этого приготовить сегодня?"); },
  chatOpt(d) { const m = ui.chat.msgs[Number(d.i)]; const o = m && m.opts && m.opts[Number(d.k)]; if (o) chatSend("Давай рецепт: " + o); },
  chatSave(d) { const m = ui.chat.msgs[Number(d.i)]; if (!m || !m.rec || recState(m.rec) === "same") return; recSave(m.rec); },
  chatCooked(d) { const m = ui.chat.msgs[Number(d.i)]; if (!m || !m.rec) return; ui.sheet = { type: "mealRec", date: null, slot: mealByTime(), meal: { name: m.rec.name, her: "", him: "", uses: [] }, res: m.rec, busy: false, err: "", saved: !!m.saved }; A.mrCooked(); },
  chatRec(d) { const m = ui.chat.msgs[Number(d.i)]; if (m && m.rec) { openMealRec({ meal: { name: m.rec.name, her: "", him: "", uses: [], rec: m.rec }, stock: false }); ui.sheet.chatIdx = Number(d.i); ui.sheet.saved = !!m.saved; render(); } },
  pCat(d) { const p = prodById(ui.sheet.id); p.cat = d.v; commit(); },
  addCat(d) { ui.sheet.cat = d.v; render(); },
  pmBuild() { aiPlan(); },
  pmSwap(d) { aiSwap(d.v, d.s); },
  mrOpen(d) { openMealRec({ date: d.v, slot: d.s }); },
  mrTweak(d) { mrTweak(d.v); },
  mrTweakGo() { const el = $("#mrWish"); mrTweak(el ? el.value : ui.sheet.wish); },
  mrEdit() { const sh = ui.sheet; if (sh.edit) { sh.res.ings = sh.res.ings.filter((g) => g.n.trim()); sh.res.steps = sh.res.steps.filter((st) => st[0].trim()); mrSetRes(sh, sh.res); commit(true); toast("Сохранила правки"); } sh.edit = !sh.edit; render(); const el = $("#sheet .sheet"); if (el) el.scrollTop = 0; },
  mrIngDel(d) { ui.sheet.res.ings.splice(Number(d.i), 1); render(); },
  mrIngAdd() { ui.sheet.res.ings.push({ n: "", q: "", d: null, g: null }); render(); const ins = document.querySelectorAll('[data-in="mrIngN"]'); if (ins.length) ins[ins.length - 1].focus(); },
  mrStepDel(d) { ui.sheet.res.steps.splice(Number(d.i), 1); render(); },
  mrStepAdd() { ui.sheet.res.steps.push(["", "", ""]); render(); const ts = document.querySelectorAll('[data-in="mrStep"]'); if (ts.length) ts[ts.length - 1].focus(); },
  mrAgain() { const sh = ui.sheet; sh.res = null; sh.saved = false; mealRecGo(sh); },
  mrSave() { const r = ui.sheet.res; if (!r || recState(r) === "same") return; recSave(r); },
  mrCooked() {
    const sh = ui.sheet, r = sh.res; if (!r) return;
    openCook({ miss: recMissing(r).filter((i) => !/мише/i.test(i.n)).map((i) => i.n), name: r.name, kcal: r.kcal, p: r.p, cols: r.ings.filter((i) => i.d && DICT[i.d]).map((i) => DICT[i.d].c).slice(0, 6), ings: r.ings.map((i) => i.n + " " + i.q).join(", "), uses: r.ings.filter((i) => !(i.d && STAPLES[i.d]) && !/мише/i.test(i.n)).map((i) => ({ d: i.d, g: i.g || 0, n: i.n })), ds: r.ings.filter((i) => i.d && i.g).map((i) => i.d), src: sh.date ? "Из меню" : "Из того, что дома", plan: sh.date ? [sh.date, sh.slot] : null });
    ui.sheet.meal = sh.slot === "l" || sh.slot === "d" ? sh.slot : mealByTime(); render();
  },
  nowGo() { chatSend("Что мне поесть прямо сейчас из того, что есть дома? Предложи 3 варианта до 25 минут."); },
  meAsk(d) {
    const sh = ui.sheet, m = planMeal(sh.date, sh.slot);
    if (d.v === "Совсем другое блюдо") { ui.sheet = null; aiSwap(sh.date, sh.slot); return; }
    if (m) mrTweak(d.v); else meNew(d.v);
  },
  meAskGo() { const sh = ui.sheet, el = $("#mrWish"), w = String((el ? el.value : sh.wish) || "").trim(), m = planMeal(sh.date, sh.slot); if (m) { if (!w) { toast("Напиши, что поменять, или выбери подсказку"); return; } mrTweak(w); } else meNew(w); },
  mrToMenu() { const sh = ui.sheet; if (sh && sh.res) openToMenu(sh.res, sh.chatIdx); },
  nowPick(d) { const o = ui.sheet.opts[Number(d.i)]; if (o) openMealRec({ meal: o, stock: true }); },
  shCopyG(d) { const t = shopGroupText(!!d.v); const ok = () => toast("Скопировала " + t.split("\n").length + " " + plural(t.split("\n").length, "позицию", "позиции", "позиций") + " — вставь в доставку или отправь Мише"); try { navigator.clipboard.writeText(t).then(ok, () => { fallbackCopy(t); ok(); }); } catch (e) { fallbackCopy(t); ok(); } }
});
Object.assign(IN, { dAskDraft(v) { ui.sheet.draft = v; }, homeQ(v) { ui.homeQ = v; render(); }, meName(v) { ui.sheet.name = v; }, mrWish(v) { ui.sheet.wish = v; }, mrIngN(v, el) { const g = ui.sheet.res.ings[Number(el.dataset.i)]; if (g) { g.n = v; g.d = null; } }, mrIngQ(v, el) { const g = ui.sheet.res.ings[Number(el.dataset.i)]; if (g) { g.q = v; g.g = null; } }, mrStep(v, el) { const st = ui.sheet.res.steps[Number(el.dataset.i)]; if (st) st[0] = v; }, pmWish(v) { ui.pm.wish = v; }, chatDraft(v) { ui.chat.draft = v; } });
Object.assign(CH, { receipt(v, el) { const f = el.files && el.files[0]; if (f) photoStart(f, { receipt: true }); el.value = ""; } });

/* ==================== КЛАДОВАЯ 3.0 ==================== */
/* Меню — дни целиком; Шеф — помощник и разговор о еде; Дома — список с поиском; Покупки — Свежее / Про запас. */
function dayNum(date) { const p = getPlan(); if (!p || !p.days.length) return 0; return diffDays(p.days[0].date, date) + 1; }
function dayLabel(date) { const n = getPlan() ? dayNum(date) : diffDays(today(), date) + 1; return n > 0 ? n + " день" : dayTitle(date); }
function gearBtn() { return (syncConfigured() && (!SYN.uid || syncState === "error") ? cloudBtn() : "") + '<button class="ibtn" data-a="go" data-v="settings" aria-label="Настройки">' + ICON.gear + "</button>"; }
function head3(title, sub, right) { return '<div class="hdr3"><div><h1>' + title + "</h1>" + (sub ? '<p class="sub3">' + sub + "</p>" : "") + '</div><div class="hbtns">' + (right || "") + "</div></div>"; }
function backBtn() { return '<button class="back3" data-a="go" data-v="' + (ui.prevView && ui.prevView !== ui.view ? ui.prevView : "cook") + '">' + ICON.back + "Назад</button>"; }

/* ---------- рецепт для блюда меню подгружается сам ---------- */
const recQ = {};
function loadMealRec(date, slot) {
  const key = date + ":" + slot, m = planMeal(date, slot);
  if (!m || m.rec || recQ[key] === "loading" || !aiOn()) return;
  recQ[key] = "loading";
  const wish = "Приготовь именно это блюдо: «" + m.name + "»" + (m.uses && m.uses.length ? ", из дома взять: " + m.uses.join(", ") : "") + "." + sizeText(m);
  aiCall(Object.assign(aiFamily(), { task: "recipe", mode: "ideas", wish: wish, her: m.eaters === "me" ? "" : m.her || "", him: m.eaters === "me" ? "" : m.him || "", avoid: [], codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    const mm = planMeal(date, slot); delete recQ[key];
    if (mm && mm.name === m.name) { mm.rec = aiClean(r); if (!mm.rec.kcal && mm.kcal) mm.rec.kcal = mm.kcal; if (!mm.rec.p && mm.p) mm.rec.p = mm.p; commit(true); }
    if (ui.view === "cook") render();
    const sh = ui.sheet; if (sh && sh.type === "dishAsk" && sh.date === date && sh.slot === slot && sh.pending) { const t = sh.pending; sh.pending = null; dishAskSend(t); }
  }, (e) => { recQ[key] = "err:" + e.message; if (ui.view === "cook") render(); });
}
function ingHome(i) {
  if (i.d && STAPLES[i.d]) return true;
  if (/^(соль|сахар|вода|специи)/i.test(i.n) || /масло (растит|олив|подсолн)/i.test(i.n)) return true;
  const st = ingStatus(i); if (i.d && st && st !== "no") return true;
  return S.prods.some((pp) => !isEmptyP(pp) && nameMatch(pp.name, i.n));
}
function inShop(name) { return S.shop.some((x) => !x.done && nameMatch(x.name, name)); }

function mealCard3(date, slot, m) {
  if (m.kind === "left") return leftCard(date, slot, m);
  if (m.kind === "simple") return simpleCard(date, slot, m);
  const key = date + ":" + slot, q = recQ[key], r = m.rec;
  if (!r && !q) setTimeout(() => loadMealRec(date, slot), 0);
  const lunch = slot[0] === "l";
  let h = '<article class="meal3' + (m.done ? " done" : "") + '"><div class="mhead">' + dishArt(r ? r.ings : (m.uses || []).map((n) => ({ n: n })), 64);
  h += '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><div style="display:flex;align-items:center;gap:6px"><span class="mtag" style="background:' + (slot[0] === "b" ? "#FBE7C6" : lunch ? "#DDEDD3" : "#E5DFF3") + '">' + (slot[0] === "b" ? "Завтрак" : lunch ? "Обед · тебе" : "Ужин" + (m.her || m.him ? " на двоих" : "")) + '</span><span style="flex:1"></span><button class="mini3" data-a="dMore" data-v="' + date + '" data-s="' + slot + '" aria-label="Ещё: перенести или убрать">' + ICON.more + '</button></div><h2 class="mname">' + esc(m.name) + '</h2><span class="mmeta">' + m.time + " мин" + (m.kcal ? " · " + m.kcal + " ккал" : "") + (m.p ? " · белок " + m.p + " г" : "") + "</span></div></div>";
  h += '<div class="size3"><span>Готовлю на</span>' + [1, 2, 3].map((n) => '<button class="' + ((m.portions || 1) === n ? "on" : "") + '" aria-pressed="' + ((m.portions || 1) === n) + '" data-a="mPort" data-v="' + date + '" data-s="' + slot + '" data-n="' + n + '">' + n + " " + plural(n, "раз", "раза", "раз") + '</button>').join("") + '<span style="flex:1"></span><button class="' + (m.eaters !== "me" ? "on" : "") + '" data-a="mEat" data-v="' + date + '" data-s="' + slot + '" data-n="two">вдвоём</button><button class="' + (m.eaters === "me" ? "on" : "") + '" data-a="mEat" data-v="' + date + '" data-s="' + slot + '" data-n="me">только я</button></div>';
  if ((m.her || m.him) && m.eaters !== "me") h += '<div class="kv" style="margin:0 14px 10px"><div><p class="k">Тебе</p><p class="v">' + esc(m.her || "—") + '</p></div><div><p class="k">Мише</p><p class="v">' + esc(m.him || "—") + "</p></div></div>";
  if (r) {
    const need = r.ings.filter((i) => !ingHome(i) && !inShop(i.n));
    h += '<div class="msec"><h3 class="mh">Продукты</h3><div class="chips" style="gap:5px">' + r.ings.map((i) => { const ok = ingHome(i), sh = !ok && inShop(i.n); const ms = !ok && S.shop.some((x) => x.miss && nameMatch(x.name, i.n)); return '<span class="ing3 ' + (ok ? "ok" : ms ? "no" : sh ? "shop" : "no") + '">' + (ok ? "✓ " : ms ? "✗ " : sh ? "🛒 " : "+ ") + esc(i.n) + (ms ? " — не нашлось" : "") + (i.q ? ' <span class="q">' + esc(i.q) + "</span>" : "") + "</span>"; }).join("") + "</div>";
    if (need.length) h += '<button class="btn ghost" style="margin-top:4px" data-a="mMiss" data-v="' + date + '" data-s="' + slot + '">Добавить недостающее в покупки (' + need.length + ")</button>";
    h += '</div><div class="msec"><h3 class="mh">Как готовить</h3>' + r.steps.map((s, k) => '<div class="st3"><span class="num">' + (k + 1) + '</span><span>' + esc(s[0]) + (s[1] ? ' <b class="dv">· ' + esc(s[1]) + "</b>" : "") + (s[2] ? '<span class="tp">' + esc(s[2]) + "</span>" : "") + "</span></div>").join("") + "</div>";
  } else if (q && q.indexOf("err:") === 0) {
    h += '<div class="msec"><p class="p" style="color:#B8432E">Не получилось написать рецепт: ' + esc(q.slice(4)) + '</p><button class="btn" data-a="mRetry" data-v="' + date + '" data-s="' + slot + '">Попробовать ещё раз</button></div>';
  } else h += '<div class="msec"><p class="p muted">' + (aiOn() ? "Пишу рецепт по шагам… обычно 10–30 секунд" : "Рецепт появится, когда подключишь Шефа") + "</p></div>";
  if (ui.pm.busy === key) h += '<p class="p muted" style="margin:0;padding:0 14px 10px">Подбираю другое блюдо…</p>';
  h += '<div class="mfoot"><button class="btn ask3btn" data-a="dAsk" data-v="' + date + '" data-s="' + slot + '"' + (r ? "" : " disabled") + ">" + ICON.spark + ' Спросить про блюдо</button><button class="btn ' + (m.done ? "green" : "acc") + '" style="flex:1" data-a="mCook" data-v="' + date + '" data-s="' + slot + '"' + (r ? "" : " disabled") + ">" + (m.done ? "Приготовлено ✓" : "Приготовила") + "</button></div></article>";
  return h;
}

function dayDot(d) {
  const ks = slotsOf(d);
  if (ks.some((k) => (d[k].kind || "cook") === "cook")) return '<i class="dot4 c" aria-label="готовлю"></i>';
  if (ks.some((k) => d[k].kind === "left")) return '<i class="dot4 l" aria-label="доедаю"></i>';
  return '<i class="dot4"></i>';
}
function vMenu3() {
  const p = getPlan(), t = today(), live = p && p.days.some((d) => d.date >= t);
  if (!live) {
    let h = head3("Меню", "", gearBtn());
    if (ui.pm.err) h += '<p class="small" style="color:#B8432E;margin:0">' + esc(ui.pm.err) + "</p>";
    h += pmSettingsHTML(null);
    h += '<button class="btn ghost" data-a="go" data-v="builder">Собрать блюдо самой</button>';
    return h;
  }
  if (!ui.pm.day || !p.days.some((d) => d.date === ui.pm.day)) ui.pm.day = (p.days.find((d) => d.date >= t) || p.days[0]).date;
  const n = p.days.length;
  let h = head3("Меню", "на " + n + " " + plural(n, "день", "дня", "дней"), '<button class="ibtn" data-a="pmOpen" aria-label="Пересоставить меню"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg></button>' + gearBtn());
  if (ui.pm.err) h += '<p class="small" style="color:#B8432E;margin:0">' + esc(ui.pm.err) + "</p>";
  if (ui.pm.open) h += pmSettingsHTML(p);
  h += '<div class="days3" role="tablist" aria-label="Дни" style="grid-template-columns:repeat(' + Math.min(n, 7) + ',minmax(0,1fr))">' + p.days.map((d, i) => '<button role="tab" aria-selected="' + (d.date === ui.pm.day) + '" class="' + (d.date === ui.pm.day ? "on" : "") + (d.date < t ? " past" : "") + (d.date === t ? " today" : "") + '" data-a="pmDay" data-v="' + d.date + '"><span class="dl4"><b>' + (i + 1) + "</b> " + (d.date === t ? "сегодня" : "день") + "</span>" + dayDot(d) + "</button>").join("") + "</div>";
  const todo = S.shop.filter((x) => !x.done), fr = todo.filter(isFresh).length;
  h += '<button class="shopbar3" data-a="go" data-v="shop">' + ICON.shop + "<span>" + (todo.length ? "К меню купить " + todo.length + " · " + fr + " " + plural(fr, "свежий", "свежих", "свежих") + ", " + (todo.length - fr) + " про запас" : "Всё нужное есть дома") + "</span>" + ICON.chev + "</button>";
  const day = p.days.find((d) => d.date === ui.pm.day);
  if (ui.undo) h += '<div class="undo3"><span>Убрала «' + esc(ui.undo.meal.name) + '»</span><button data-a="mUndo">Вернуть</button></div>';
  slotsOf(day).forEach((k) => { h += mealCard3(day.date, k, day[k]); });
  const used = p.meals || "ld", empty = SLOT_LIST.filter((s) => used.indexOf(s[0]) >= 0 && !slotsOf(day).some((k) => k[0] === s[0]));
  if (empty.length) h += '<div class="btns">' + empty.map((s) => '<button class="btn ghost" data-a="meOpen" data-v="' + day.date + '" data-s="' + s[0] + '">+ ' + s[1] + "</button>").join("") + "</div>";
  if (p.prep) h += '<p class="small muted" style="margin:0;padding:0 4px"><b>Заготовка:</b> ' + esc(p.prep) + "</p>";
  h += '<button class="btn ghost" style="margin-top:4px" data-a="go" data-v="builder">Собрать блюдо самой</button>';
  h += '<button class="btn ghost" style="color:#B8432E;border:none" data-a="pmClear">Очистить меню</button>';
  return h;
}

/* ---------- Повар ---------- */
function vChat3() {
  let h = head3("Шеф", "Помощник по кухне и приложению", '<button class="btn" style="min-height:40px;font-size:13px;padding:0 12px;white-space:nowrap" data-a="go" data-v="recipes">Рецепты · ' + S.recs.length + "</button>" + (chatStore().length || evStore().length ? '<button class="ibtn" data-a="chatHist" aria-label="История разговоров">' + ICON.clock + "</button>" : "") + (ui.chat.msgs.length ? '<button class="ibtn" data-a="chatNew"' + (ui.chat.busy ? " disabled" : "") + ' aria-label="Новый разговор">' + ICON.plus + "</button>" : ""));
  if (!aiOn()) h += '<p class="small" style="color:#B8432E;margin:0">Шеф не подключён — см. инструкцию.</p>';
  if (!ui.chat.msgs.length && !ui.chat.busy) {
    h += '<p class="small soft" style="margin:0 2px;font-weight:600">Знаю, что у тебя дома, в меню и в покупках. Ничего не меняю без кнопки «Сделать».</p>';
    h += '<div class="chips chefq">' + [["nowGo", "", "Что поесть сейчас?"], ["chatPreset", "", "Что приготовить из того, что есть?"], ["chatPreset2", "", "Что доесть первым?"], ["chefAsk", "Что у меня в меню завтра?", "Что в меню завтра?"], ["chefAsk", "Как добавить продукты по чеку?", "Как добавить по чеку?"]].map((x) => '<button class="chip" data-a="' + x[0] + '"' + (x[1] ? ' data-v="' + esc(x[1]) + '"' : "") + (aiOn() ? "" : " disabled") + ">" + esc(x[2]) + "</button>").join("") + "</div>";
    const recent = chatStore().filter((c) => c.msgs && c.msgs.length).slice(0, 3);
    if (recent.length) h += '<section class="grp3"><div class="gh3"><h2 style="flex:1">Недавние разговоры</h2>' + (chatStore().length > 3 ? '<button class="btn" style="min-height:34px;font-size:12px;padding:0 10px" data-a="chatHist">Все</button>' : "") + '</div><div class="gbox">' + recent.map(chatRow).join("") + "</div></section>";
  }
  ui.chat.msgs.forEach((m, i) => {
    if (m.r === "u") { h += '<div class="bub u">' + esc(m.t) + "</div>"; return; }
    h += '<div class="bub a">' + esc(m.t) + "</div>";
    if (m.rec) {
      const r = m.rec;
      h += '<article class="meal3"><div class="mhead">' + dishArt(r.ings, 56) + '<div style="flex:1;min-width:0"><h2 class="mname">' + esc(r.name) + '</h2><span class="mmeta">' + r.time + " мин" + (r.kcal ? " · " + r.kcal + " ккал" : "") + (r.p ? " · белок " + r.p + " г" : "") + '</span></div></div><div style="padding:0 14px 14px;display:flex;flex-direction:column;gap:8px"><button class="btn acc" data-a="chatRec" data-i="' + i + '">Открыть рецепт</button><div class="btns"><button class="btn' + (m.inMenu ? " green" : "") + '" style="font-size:13px" data-a="chatMenu" data-i="' + i + '">' + (m.inMenu ? "В меню: " + esc(m.inMenu) + " ✓" : "Добавить в меню") + '</button>' + recSaveBtn(r, "chatSave", i) + "</div></div></article>";
    }
    h += chefCard(m, i);
    if (m.opts && m.opts.length && i === ui.chat.msgs.length - 1 && !ui.chat.busy) h += '<div class="chips">' + m.opts.map((o, k) => '<button class="chip opt3" data-a="chatOpt" data-i="' + i + '" data-k="' + k + '">' + esc(o) + "</button>").join("") + "</div>";
  });
  if (ui.chat.busy) h += '<div class="bub a muted">Думаю… обычно 10–30 секунд</div>';
  if (ui.chat.err) h += '<p class="small" style="color:#B8432E;margin:0">' + esc(ui.chat.err) + "</p>";
  h += '<div class="ask3"><textarea class="in" id="chatQ" data-in="chatDraft" rows="1" placeholder="' + (ui.chat.msgs.length ? "А без сливок? А что Мише?" : "Спроси или попроси") + '">' + esc(ui.chat.draft) + '</textarea><button class="send3" data-a="chatSend" aria-label="Отправить"' + (ui.chat.busy || !aiOn() ? " disabled" : "") + ">" + ICON.up + "</button></div>";
  return h;
}

/* ---------- Дома ---------- */
const CAT_SHORT = { veg: "Овощи", dairy: "Молочное", protein: "Мясо, рыба", grocery: "Бакалея", nuts: "Орехи", sauce: "Соусы", ready: "Готовое", frozen: "Заморозка", other: "Другое" };
const CAT_DOT = { ready: "#C0603A", veg: "#3F7D54", dairy: "#4A7BB0", protein: "#B85A30", grocery: "#B7791F", nuts: "#8A6A3F", sauce: "#7A5AA6", frozen: "#4C9AB0", other: "#9A8B7C" };
function homeRow3(p) {
  const st = pStatus(p), c = st === "urgent" ? "#B8432E" : st === "soon" ? "#9A6412" : "#786A5E";
  return '<button class="row3" data-a="prod" data-id="' + p.id + '">' + emoBadge(foodEmo(p.name, catOf(p)), (SHOP_CATS.find((x) => x[0] === catOf(p)) || [0, 0, "#F4ECE0"])[2]) + '<span class="nm3">' + esc(p.name) + '</span><span class="rt3"><span>' + esc(qtyShort(p)) + "</span>" + (p.exp ? '<b style="color:' + c + '">' + esc(expLabel(p)) + "</b>" : "") + "</span>" + ICON.chev + "</button>";
}
function grp3(title, dot, items, warn) {
  return '<section class="grp3"><div class="gh3"><span class="gdot" style="background:' + dot + '"></span><h2' + (warn ? ' style="color:#A63B26"' : "") + ">" + title + '</h2><span class="gn">' + items.length + '</span></div><div class="gbox' + (warn ? " warn" : "") + '">' + items.join("") + "</div></section>";
}
function vHome3() {
  const all = S.prods.filter((p) => !isEmptyP(p)), q = (ui.homeQ || "").trim().toLowerCase();
  let h = head3("Дома", all.length + " " + plural(all.length, "продукт", "продукта", "продуктов"));
  h += '<label class="search3"><span class="sr">Найти продукт</span>' + ICON.search + '<input class="in" id="homeQ" data-in="homeQ" value="' + esc(ui.homeQ || "") + '" placeholder="Найти: сыр, рис…" autocomplete="off"></label>';
  const sort = "cat", fc = ui.homeCat || "";
  let hintOff = false; try { hintOff = localStorage.getItem("kl-hint-home") === "1"; } catch (e) {}
  if (all.length && !hintOff) h += '<div class="hint3"><span>Нажми на продукт — поменяешь количество и срок или отметишь, что закончился.</span><button data-a="hintOff" aria-label="Понятно, скрыть подсказку">Понятно</button></div>';
  const cats = SHOP_CATS.filter((c) => all.some((p) => catOf(p) === c[0]));
  if (cats.length > 1) h += '<div class="chips catf3">' + [["", "Все", all.length]].concat(cats.map((c) => [c[0], c[1], all.filter((p) => catOf(p) === c[0]).length])).map((c) => '<button class="chip' + (fc === c[0] ? " on" : "") + '" data-a="homeCat" data-v="' + c[0] + '">' + (CAT_SHORT[c[0]] || c[1]) + "</button>").join("") + "</div>";
  let list = q ? all.filter((p) => p.name.toLowerCase().indexOf(q) >= 0) : all;
  if (fc) list = list.filter((p) => catOf(p) === fc);
  if (q && !list.length) h += '<p class="p muted">Ничего не нашла по «' + esc(q) + "».</p>";
  if (sort !== "cat") {
    const byExp = (a, b) => (a.exp && b.exp ? (a.exp < b.exp ? -1 : 1) : a.exp ? -1 : b.exp ? 1 : a.name.localeCompare(b.name, "ru"));
    const sorted = list.slice().sort(sort === "exp" ? byExp : (a, b) => a.name.localeCompare(b.name, "ru"));
    if (sorted.length) h += grp3(sort === "exp" ? "Сначала то, что скоро испортится" : "По алфавиту", "#9A8B7C", sorted.map(homeRow3));
    h += '<div style="height:64px"></div><button class="fab3" data-a="addMenu">' + ICON.plus + " Добавить</button>";
    return h;
  }
  const soon = q || fc ? [] : list.filter((p) => pStatus(p) === "urgent" || pStatus(p) === "soon").sort((a, b) => (a.exp < b.exp ? -1 : 1));
  if (soon.length) h += grp3("Пора доесть", "#B8432E", soon.map(homeRow3), true);
  if (!all.length) h += '<div class="empty"><h3>Пока пусто</h3><p class="p">Нажми «Добавить» внизу — можно вписать продукт, сфоткать чек или сами продукты.</p></div>';
  SHOP_CATS.forEach((c) => { const its = list.filter((p) => catOf(p) === c[0] && soon.indexOf(p) < 0).sort((a, b) => a.name.localeCompare(b.name, "ru")); if (its.length) h += grp3(c[1], CAT_DOT[c[0]] || "#9A8B7C", its.map(homeRow3)); });
  const expired = S.prods.filter((p) => p.exp && diffDays(today(), p.exp) < 0).length;
  if (S.prods.length && !q) h += '<div class="btns">' + (expired ? '<button class="btn ghost" style="color:#B8432E" data-a="homeExp">Убрать просроченное (' + expired + ")</button>" : "") + '<button class="btn ghost" style="color:#B8432E" data-a="homeClear">Очистить всё</button></div>';
  h += '<div style="height:64px"></div><button class="fab3" data-a="addMenu">' + ICON.plus + " Добавить</button>";
  return h;
}
function shAddMenu() {
  let h = '<div class="between"><h2>Добавить домой</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  const opt = (ic, t, s) => '<span class="oic">' + ic + '</span><span style="flex:1;display:flex;flex-direction:column;gap:1px"><b style="font-size:15px">' + t + '</b><span class="small muted">' + s + "</span></span>";
  h += '<button class="opt3row" data-a="add">' + opt(ICON.pen, "Написать", "название — категорию и срок подставлю сама") + "</button>";
  if (aiOn()) {
    h += '<label class="opt3row">' + opt(ICON.camera, "Фото чека", "всё из чека сразу, купленное вычеркну из покупок") + '<input type="file" accept="image/*" data-ch="receipt" style="display:none"></label>';
    h += '<label class="opt3row">' + opt(ICON.camera, "Фото продуктов", "сфоткай полку или пакет") + '<input type="file" accept="image/*" data-ch="photo" style="display:none"></label>';
  }
  return h;
}

/* ---------- Покупки ---------- */
const AISLES = ["veg", "dairy", "protein", "grocery", "nuts", "sauce", "frozen", "ready", "other"];
function shopRow3(x) {
  const sub = x.alt ? '<span class="alt3">→ взяла: ' + esc(x.alt) + "</span>" : "";
  return '<div class="row3 sh' + (x.done ? " dn" : "") + '"><button class="ck3" data-a="shTog" data-id="' + x.id + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? "Вернуть в список: " : "Купила: ") + esc(x.name) + '">' + (x.done ? ICON.tick : "") + '</button><button class="shn3" data-a="shItem" data-id="' + x.id + '" aria-label="' + esc(x.name) + ': купила другое, не нашла, убрать">' + emoBadge(foodEmo(x.name, x.cat)) + '<span class="nm3"><span class="nmt">' + esc(x.name) + "</span>" + sub + '</span><span class="q3">' + esc(x.qty) + "</span>" + ICON.chev + "</button></div>";
}
function vShop3() {
  const live = S.shop.filter((x) => !x.miss), todo = live.filter((x) => !x.done), done = live.filter((x) => x.done), miss = S.shop.filter((x) => x.miss);
  const mode = ui.shopMode || "aisle";
  let h = head3("Покупки", todo.length ? "Осталось купить " + todo.length : S.shop.length ? "Всё куплено" : "Список пуст", '<button class="ibtn" data-a="share" aria-label="Поделиться списком">' + ICON.share + "</button>");
  if (S.shop.length) h += '<div class="seg3" style="grid-template-columns:repeat(2,minmax(0,1fr))" role="group" aria-label="Как показать">' + [["aisle", "По отделам магазина"], ["fresh", "Свежее и про запас"]].map((x) => '<button class="' + (mode === x[0] ? "on" : "") + '" aria-pressed="' + (mode === x[0]) + '" data-a="shopMode" data-v="' + x[0] + '">' + x[1] + "</button>").join("") + "</div>";
  if (mode === "aisle") {
    AISLES.forEach((c) => {
      const its = live.filter((x) => (SHOP_CATS.some((y) => y[0] === x.cat) ? x.cat : "other") === c); if (!its.length) return;
      const cc = SHOP_CATS.find((y) => y[0] === c);
      h += '<section class="grp3"><div class="gh3"><span class="gdot" style="background:' + (CAT_DOT[c] || "#9A8B7C") + '"></span><h2>' + cc[1] + '</h2><span class="gn">' + its.filter((x) => !x.done).length + '</span></div><div class="gbox">' + its.map(shopRow3).join("") + "</div></section>";
    });
  } else {
    [[true, "Свежее"], [false, "Про запас"]].forEach((g) => {
      const its = live.filter((x) => isFresh(x) === g[0]); if (!its.length) return;
      h += '<section class="grp3"><div class="gh3"><h2 style="flex:1">' + g[1] + '</h2><button class="btn" style="min-height:36px;font-size:12px;padding:0 10px" data-a="shCopyG" data-v="' + (g[0] ? "1" : "") + '">Скопировать</button></div><div class="gbox">' + its.map(shopRow3).join("") + "</div></section>";
    });
  }
  if (miss.length) h += '<section class="grp3"><div class="gh3"><span class="gdot" style="background:#B8432E"></span><h2>Не нашлось</h2><span class="gn">' + miss.length + '</span></div><div class="gbox warn">' + miss.map(shopRow3).join("") + "</div></section>";
  if (!S.shop.length) h += '<div class="empty"><h3>Здесь пока пусто</h3><p class="p">Список собирается сам из меню. Ещё сюда попадает то, что закончилось, — или впиши вручную.</p></div>';
  h += '<div class="row" style="gap:6px"><input class="in" id="shDraft" data-in="shDraft" placeholder="Что ещё купить?" value="' + esc(ui.sh.draft) + '" enterkeyhint="done" autocomplete="off"><button class="btn acc" style="flex:none;padding:0 16px" data-a="shAdd">В список</button></div><div id="shSugg" class="chips" style="gap:6px">' + shSuggHTML(ui.sh.draft) + "</div>";
  if (done.length) {
    h += '<section class="card" style="gap:8px"><span style="font-size:14px;font-weight:800">В корзине ' + done.length + ": " + esc(done.map((x) => (x.alt || x.name).toLowerCase()).join(", ")) + '</span><span class="small muted" style="margin-top:-4px">Когда вернёшься домой — разложи купленное:</span>';
    if (aiOn()) h += '<label class="btn acc" style="cursor:pointer">' + ICON.camera + ' Сфоткать чек — положу домой<input type="file" accept="image/*" data-ch="receipt" style="display:none"></label>';
    h += '<button class="btn" data-a="shUnpack">Положить домой без чека</button>';
    h += '<button class="btn ghost" style="font-size:13px;min-height:36px;border:none;color:#7A6C60" data-a="shClearDone">Не покупала — просто убрать из списка</button></section>';
  }
  if (S.shop.length) h += '<button class="btn ghost" style="color:#B8432E;border:none" data-a="shClear">Очистить весь список</button>';
  return h;
}
function shShopItem(sh) {
  const x = S.shop.find((y) => y.id === sh.id); if (!x) return "";
  let h = '<div class="between"><h2>' + esc(x.name) + (x.qty ? ' <span class="muted" style="font-size:15px">' + esc(x.qty) + "</span>" : "") + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<button class="opt3row" data-a="siBought"><span class="oic" style="background:#E7F0E2;color:#3F7D54">' + ICON.tick.replace('#fff', '#3F7D54') + '</span><b style="flex:1;font-size:15px">' + (x.done && !x.alt ? "Купила ✓" : "Купила") + "</b></button>";
  h += '<section class="card" style="gap:8px"><span style="font-size:14px;font-weight:800">Взяла другое вместо</span><div class="row" style="gap:6px"><input class="in" id="siAlt" data-in="siAlt" value="' + esc(sh.alt != null ? sh.alt : x.alt || "") + '" placeholder="Например: соус терияки" autocomplete="off"><button class="btn acc" style="flex:none;padding:0 14px" data-a="siAlt">Готово</button></div><div id="siSugg" class="chips" style="gap:6px">' + siSuggHTML(sh.alt || "") + "</div></section>";
  h += '<button class="opt3row" data-a="siMiss"><span class="oic">' + ICON.x + '</span><span style="flex:1;display:flex;flex-direction:column;gap:1px"><b style="font-size:15px">' + (x.miss ? "Вернуть в список" : "Не нашла") + '</b><span class="small muted">' + (x.miss ? "снова искать в магазине" : "оставлю на следующий поход") + "</span></span></button>";
  h += '<button class="btn ghost" style="color:#B8432E;border:none" data-a="siDel">Убрать из списка</button>';
  return h;
}
function siSuggHTML(q) { return knownSugg(q).map((x) => '<button class="chip sugg3" data-a="siAltPick" data-v="' + esc(x.n) + '" data-c="' + x.cat + '">' + emoBadge(foodEmo(x.n, x.cat)) + esc(x.n) + "</button>").join(""); }
/* незнакомый продукт — спросить у нейронки отдел магазина, один раз */
function shGuessCat(item) {
  if (!aiOn() || (item.cat && item.cat !== "other")) return;
  aiCall({ task: "product", name: item.name, known: DICT_LIST.filter((x) => !x.virtual && !x.ai).map((x) => [x.id, x.n]) }).then((r) => {
    const c = r && SHOP_CATS.some((y) => y[0] === r.cat) ? r.cat : null; if (!c) return;
    const x = S.shop.find((y) => y.id === item.id); if (x) x.cat = c; remember(item.name, c); commit(true); if (ui.view === "shop") render();
  }, () => {});
}


/* рецепт в книге: новый / изменён / такой же */
function recSig(r) { return [r.name, (r.ings || []).map((i) => i.n + "|" + (i.q || "")).join(";"), (r.steps || []).map((x) => (Array.isArray(x) ? x[0] : x.text || x)).join(";")].join("#"); }
function recState(r) { if (!r) return "new"; const ex = S.recs.find((x) => x.name === r.name); return !ex ? "new" : recSig(ex) === recSig(r) ? "same" : "changed"; }
function recSaveBtn(r, act, i) {
  const st = recState(r);
  return '<button class="btn' + (st === "same" ? " green" : "") + '" style="font-size:13px" data-a="' + act + '"' + (i != null ? ' data-i="' + i + '"' : "") + (st === "same" ? " disabled" : "") + ">" + (st === "same" ? "В рецептах ✓" : st === "changed" ? "Сохранить изменения" : "В мои рецепты") + "</button>";
}
function recSave(r) {
  const ex = S.recs.find((x) => x.name === r.name);
  if (ex) { Object.assign(ex, { time: r.time, serv: r.serv, kcal: r.kcal ? "≈ " + r.kcal : ex.kcal, kmax: r.kcal || ex.kmax, p: r.p, note: r.note, ings: r.ings.map((i) => Object.assign({}, i)), steps: r.steps.map((x) => x.slice()) }); toast("Обновила рецепт: " + r.name); }
  else { S.recs.unshift(aiToRecipe(JSON.parse(JSON.stringify(r)))); toast("Сохранила в рецепты: " + r.name); }
  const sv = S.recs.find((x) => x.name === r.name); logEv("save", (ex ? "Обновила рецепт: " : "Сохранила рецепт: ") + r.name, sv ? { r: sv.id } : null);
  commit();
}
function bookToRes(b) { return { name: b.name, time: b.time || 30, serv: b.serv || "1 порция", kcal: b.kmax && b.kmax < 999 ? b.kmax : 0, p: b.p || 0, note: b.note || "", ings: b.ings.map((i) => ({ n: i.n || (DICT[i.d] ? DICT[i.d].n : ""), q: i.q || (i.g ? i.g + " г" : ""), d: i.d || null, g: i.g || null })), steps: b.steps.map((x) => (Array.isArray(x) ? x.slice() : [x.text || String(x), x.device || "", x.tip || ""])) }; }
function builderToRes() {
  const C = bCalc(), ST = bSteps(C), k = Math.round(C.tot.k / 5) * 5;
  return { name: autoName(C), time: ST.mins, serv: "1 порция", kcal: k, p: Math.round(C.tot.p), note: "", ings: C.items.map((x) => ({ n: DICT[x.d].n, q: x.d === "eggs" ? Math.max(1, Math.round(x.g / 50)) + " шт." : x.g + " г", d: x.d, g: x.g })), steps: ST.steps.map((x) => [x.text, x.device || "", x.tip || ""]) };
}
function openToMenu(rec, chatIdx) { ui.sheet = { type: "toMenu", i: chatIdx, rec: rec, date: (getPlan() && ui.pm.day) || today(), slot: new Date().getHours() < 11 ? "b" : new Date().getHours() < 16 ? "l" : "d" }; render(); }


/* несколько блюд на один приём пищи: ключи l, l2, d, d2… */
const isSlot = (k) => /^[bld]\d*$/.test(k);
function slotsOf(day) { return Object.keys(day).filter((k) => isSlot(k) && day[k]).sort((a, b) => (a[0] !== b[0] ? SLOT_ORDER[a[0]] - SLOT_ORDER[b[0]] : (Number(a.slice(1)) || 1) - (Number(b.slice(1)) || 1))); }
function freeSlot(day, base) { if (!day[base]) return base; let n = 2; while (day[base + n]) n++; return base + n; }
function allKeys(p) { return p ? p.days.reduce((a, d) => a.concat(slotsOf(d).map((k) => d.date + ":" + k)), []) : []; }
function slotName(slot) { return SLOTN[slot[0]]; }
/* дни меню считаются от первого дня: 1 день, 2 день… */
function planStart() { const p = getPlan(); return p && p.days.length ? p.days[0].date : today(); }
function absDay(date) { return diffDays(planStart(), date) + 1; }


/* память продуктов: всё, что когда-то было дома или в покупках */
function knownList() { let u = S.udict.find((x) => x.id === "known"); if (!u) { u = { id: "known", kind: "known", items: [] }; S.udict.push(u); } return u.items; }
function remember(name, cat) {
  name = cap(String(name || "").trim()); if (!name || name.length > 60) return;
  const L = knownList(), ex = L.find((x) => x.n.toLowerCase() === name.toLowerCase());
  if (ex) { ex.t = Date.now(); if (cat && cat !== "other") ex.cat = cat; } else L.push({ n: name, cat: cat || "other", t: Date.now() });
  if (L.length > 400) { L.sort((a, b) => b.t - a.t); L.length = 400; }
}
function knownSugg(q) {
  q = String(q || "").trim().toLowerCase(); if (q.length < 2) return [];
  const seen = {}, out = [];
  const push = (n, cat) => { const k = n.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push({ n: n, cat: cat }); };
  const hit = (n) => { const l = n.toLowerCase(); return l.indexOf(q) === 0 || l.split(/[\s,()-]+/).some((w) => w.indexOf(q) === 0); };
  knownList().slice().sort((a, b) => b.t - a.t).forEach((x) => { if (hit(x.n)) push(x.n, x.cat); });
  S.prods.forEach((x) => { if (hit(x.name)) push(x.name, catOf(x)); });
  DICT_LIST.forEach((d) => { if (!d.virtual && hit(d.n)) push(d.n, d.cat); });
  const inList = S.shop.filter((x) => !x.done).map((x) => x.name.toLowerCase());
  return out.filter((x) => inList.indexOf(x.n.toLowerCase()) < 0).slice(0, 6);
}
function shSuggHTML(q) { return knownSugg(q).map((x) => '<button class="chip sugg3" data-a="shPick" data-v="' + esc(x.n) + '" data-c="' + x.cat + '">' + emoBadge(foodEmo(x.n, x.cat)) + esc(x.n) + "</button>").join(""); }


/* ---------- «⋯» у блюда: перенести или убрать ---------- */
function shDishMore(sh) {
  const m = planMeal(sh.date, sh.slot); if (!m) return "";
  let h = '<div class="between"><h2>' + esc(m.name) + '</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<p class="small muted" style="margin:0">' + esc(dayLabel(sh.date)) + " · " + slotName(sh.slot) + "</p>";
  const p = getPlan(), others = p ? p.days.filter((d) => d.date !== sh.date && d.date >= today()) : [];
  if (others.length) h += '<div class="lbl">Перенести на другой день</div><div class="chips">' + others.map((d) => '<button class="chip" data-a="meMove" data-v="' + d.date + '">' + esc(dayLabel(d.date)) + "</button>").join("") + "</div>";
  if (m.kind !== "cook") h += '<button class="opt3row" data-a="dSwap"><span class="oic" style="background:#EEEAF6;color:#5A4A8C">' + ICON.spark + '</span><b style="flex:1;font-size:15px">Приготовить что-то вместо</b></button>';
  h += '<button class="opt3row" data-a="dDel"><span class="oic">' + ICON.x + '</span><b style="flex:1;font-size:15px;color:#A63B26">Убрать из меню</b></button>';
  return h;
}

/* ---------- «Спросить про блюдо»: своя история, отдельно от «Шефа» ---------- */
function dishAskSend(text) {
  const sh = ui.sheet; text = String(text || "").trim(); if (!sh || sh.type !== "dishAsk" || !text || sh.busy) return;
  const m = planMeal(sh.date, sh.slot); if (!m) return;
  if (!m.rec) { sh.pending = text; sh.draft = text; loadMealRec(sh.date, sh.slot); render(); return; }
  m.ask = m.ask || [];
  m.ask.push({ r: "u", t: text }); logEv("ask", "Спросила про «" + m.name + "»: " + text, { d: sh.date, s: sh.slot, ask: 1 }); sh.draft = ""; sh.busy = true; sh.err = ""; render(); dishAskScroll();
  const ctx = "Это блюдо из моего меню (" + dayLabel(sh.date) + ", " + slotName(sh.slot) + (m.her || m.him ? "; мне — " + (m.her || "—") + ", мужу — " + (m.him || "—") : "") + ").\n" + recipeText(m.rec) +
    "\n\nОтвечай только про это блюдо. Если я спрашиваю — ответь в reply, recipe = null. Если прошу что-то поменять в блюде или заменить его — пришли новый рецепт целиком в recipe, а в reply одно предложение, что поменяла.";
  const msgs = m.ask.slice(-8).map((x, i, arr) => ({ r: x.r, t: i === 0 ? ctx + "\n\nМой вопрос: " + x.t : x.t }));
  if (msgs[0].r !== "u") msgs.unshift({ r: "u", t: ctx });
  aiCall(Object.assign(aiFamily(), { task: "chat", msgs: msgs, codes: DICT_LIST.filter((d) => d.slot && !d.virtual).map((d) => [d.id, d.n]) })).then((r) => {
    const rec = r.recipe && Array.isArray(r.recipe.ings) && r.recipe.ings.length ? aiClean(r.recipe) : null;
    m.ask.push({ r: "a", t: String(r.reply || (rec ? "Вот новый вариант." : "…")).slice(0, 2000), rec: rec });
    sh.busy = false; commit(true); if (ui.sheet === sh) { render(); dishAskScroll(); }
  }, (e) => { sh.busy = false; sh.err = e.message; m.ask.pop(); sh.draft = text; if (ui.sheet === sh) render(); });
}
function dishAskScroll() { setTimeout(() => { const el = $("#sheet .sheet"); if (el) el.scrollTop = el.scrollHeight; }, 30); }
function shDishAsk(sh) {
  const m = planMeal(sh.date, sh.slot); if (!m) return "";
  let h = '<div class="between"><div style="display:flex;gap:12px;align-items:center;min-width:0">' + dishArt(m.rec ? m.rec.ings : [], 48) + '<div style="min-width:0"><p class="small" style="margin:0;font-weight:800;color:#5A4A8C;text-transform:uppercase;letter-spacing:.05em">Вопрос про блюдо</p><h2 style="margin:2px 0 0;font-size:17px;line-height:1.25">' + esc(m.name) + '</h2></div></div><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<p class="small muted" style="margin:0">Нейронка видит только это блюдо и его рецепт. Ответы остаются здесь, в «Шефа» не попадают.</p>';
  const ask = m.ask || [];
  if (!ask.length && !sh.busy && !sh.pending) h += '<div class="chips">' + ["Чем можно заменить?", "Можно приготовить заранее?", "Сделай проще", "Больше белка"].map((t) => '<button class="chip" data-a="dAskQuick" data-v="' + t + '">' + t + "</button>").join("") + "</div>";
  ask.forEach((x, i) => {
    if (x.r === "u") { h += '<div class="bub u">' + esc(x.t) + "</div>"; return; }
    h += '<div class="bub a">' + esc(x.t) + "</div>";
    if (x.rec) h += '<div class="card" style="gap:8px;padding:12px"><b style="font-size:15px">' + esc(x.rec.name) + '</b><span class="small muted">' + x.rec.ings.map((g) => g.n).slice(0, 8).join(", ") + "</span>" + (x.applied ? '<span class="small" style="color:#3F7D54;font-weight:800">Применено к блюду ✓</span>' : '<button class="btn acc" data-a="dApply" data-i="' + i + '">Применить к блюду</button>') + "</div>";
  });
  if (sh.pending) h += '<div class="bub u">' + esc(sh.pending) + '</div><div class="bub a muted">Сначала дописываю рецепт блюда, потом отвечу…</div>';
  if (sh.busy) h += '<div class="bub a muted">Думаю… обычно 10–30 секунд</div>';
  if (sh.err) h += '<p class="small" style="color:#B8432E;margin:0">' + esc(sh.err) + "</p>";
  h += '<div class="ask3 dish"><textarea class="in" id="dAskQ" data-in="dAskDraft" rows="1" placeholder="Спроси про блюдо…">' + esc(sh.draft || "") + '</textarea><button class="send3" data-a="dAskSend" aria-label="Отправить"' + (sh.busy ? " disabled" : "") + ">" + ICON.up + "</button></div>";
  if (ask.length && !sh.busy) h += '<button class="btn ghost" style="border:none;font-size:13px" data-a="dAskClear">Очистить вопросы</button>';
  return h;
}

/* ---------- страховка: вопрос про меню, написанный в «Шефа» ---------- */
function menuDishMentions(text) {
  const p = getPlan(); if (!p) return [];
  const t = text.toLowerCase(), out = [], live = p.days.filter((d) => d.date >= today());
  live.forEach((d) => slotsOf(d).forEach((k) => {
    const n = d[k].name.toLowerCase(), words = n.split(/[\s,()-]+/).filter((w) => w.length >= 5);
    if (t.indexOf(n) >= 0 || (words[0] && t.indexOf(words[0].slice(0, -1)) >= 0 && (words.length < 2 || t.indexOf(words[1].slice(0, -1)) >= 0))) out.push({ date: d.date, slot: k, name: d[k].name });
  }));
  if (!out.length && /в меню|из меню|по меню|меню на/.test(t)) { const d = live[0]; if (d) slotsOf(d).forEach((k) => out.push({ date: d.date, slot: k, name: d[k].name })); }
  return out.slice(0, 4);
}
function shChatGuard(sh) {
  let h = '<div class="between"><h2>Это про блюдо из меню?</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<p class="small muted" style="margin:0">Вопрос про блюдо лучше задать у самого блюда — там нейронка видит его рецепт и может сразу его поменять.</p>';
  h += sh.hits.map((x, i) => '<button class="opt3row" data-a="guardDish" data-i="' + i + '"><span class="oic" style="background:#EEEAF6;color:#5A4A8C">' + ICON.spark + '</span><span style="flex:1;display:flex;flex-direction:column;gap:1px"><b style="font-size:15px">Спросить у «' + esc(x.name) + '»</b><span class="small muted">' + esc(dayLabel(x.date)) + " · " + slotName(x.slot) + "</span></span></button>").join("");
  h += '<button class="btn" data-a="guardChat">Нет, это общий вопрос — спросить Повара</button>';
  return h;
}


/* ---------- история разговоров с «Шефом» ---------- */
const CHAT_KEEP = 20;
/* ---------- «Что было»: события вне окна Шефа (последние 50) ---------- */
const EV_KEEP = 50;
function evStore() { let u = S.udict.find((x) => x.id === "events"); if (!u) { u = { id: "events", kind: "events", list: [] }; S.udict.push(u); } return u.list; }
function logEv(k, text, ref) {
  try {
    const L = evStore(), t = Date.now(); text = String(text || "").replace(/\s+/g, " ").trim().slice(0, 160); if (!text) return;
    if (L[0] && L[0].text === text && t - L[0].t < 120000) { L[0].t = t; return; }
    L.unshift({ t: t, k: k, text: text, ref: ref || null }); if (L.length > EV_KEEP) L.length = EV_KEEP;
  } catch (e) {}
}
const EV_IC = { rec: "✨", save: "📖", plan: "🗓", menu: "🍽", del: "✕", ask: "💬", edit: "✎", cook: "🍳", chef: "👩‍🍳" };
function evRow(e, i) {
  const can = e.ref && ((e.ref.r && S.recs.some((r) => r.id === e.ref.r)) || (e.ref.d && planDay(e.ref.d)));
  return '<button class="row3 ev3" data-a="evOpen" data-i="' + i + '"' + (can ? "" : " disabled") + '><span aria-hidden="true" style="width:28px;height:28px;border-radius:9px;background:rgba(255,255,255,.75);display:flex;align-items:center;justify-content:center;font-size:14px;flex:none">' + (EV_IC[e.k] || "•") + '</span><span class="nm3"><span class="nmt" style="font-size:13px;font-weight:700;line-height:1.35">' + esc(e.text) + '</span><span class="small muted">' + chatWhen(e.t) + "</span></span>" + (can ? ICON.chev : "") + "</button>";
}
function chatStore() { let u = S.udict.find((x) => x.id === "chats"); if (!u) { u = { id: "chats", kind: "chats", list: [] }; S.udict.push(u); } return u.list; }
function chatEnsure() {
  const L = chatStore(); let c = ui.chat.cid && L.find((x) => x.id === ui.chat.cid);
  if (!c) { c = { id: uid(), t: Date.now(), msgs: ui.chat.msgs }; L.unshift(c); ui.chat.cid = c.id; }
  c.msgs = ui.chat.msgs; c.t = Date.now(); c.title = (ui.chat.msgs.find((m) => m.r === "u") || {}).t || "Разговор";
  L.sort((a, b) => b.t - a.t); if (L.length > CHAT_KEEP) L.length = CHAT_KEEP;
}
function chatWhen(ts) { const d = new Date(ts), iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); const n = diffDays(iso, today()); return n === 0 ? "сегодня, " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : n === 1 ? "вчера" : fmtD(iso); }
function chatRow(c) {
  const recs = c.msgs.filter((m) => m.rec).length;
  return '<div class="row3 hist3"><button class="shn3" data-a="chatOpen" data-v="' + c.id + '"><span class="oic" style="background:#EEEAF6;color:#5A4A8C">' + ICON.chat + '</span><span class="nm3"><span class="nmt" style="font-size:14px">' + esc(shortName(c.title || "Разговор", 60)) + '</span><span class="small muted">' + chatWhen(c.t) + (recs ? " · " + recs + " " + plural(recs, "рецепт", "рецепта", "рецептов") : "") + "</span></span>" + ICON.chev + '</button><button class="x3" data-a="chatDelHist" data-v="' + c.id + '" aria-label="Удалить разговор">' + ICON.x + "</button></div>";
}
function shChatHist(sh) {
  const L = chatStore().filter((c) => c.msgs && c.msgs.length), E = evStore(), tab = sh.tab || "chats";
  let h = '<div class="between"><h2>История</h2><button class="ibtn" data-a="close" aria-label="Закрыть">' + ICON.x + "</button></div>";
  h += '<div class="seg3" role="tablist"><button role="tab" class="' + (tab === "chats" ? "on" : "") + '" data-a="histTab" data-v="chats">Разговоры · ' + L.length + '</button><button role="tab" class="' + (tab === "ev" ? "on" : "") + '" data-a="histTab" data-v="ev">Что было · ' + E.length + "</button></div>";
  if (tab === "ev") {
    if (!E.length) return h + '<p class="p muted">Пока пусто. Сюда попадает то, что ты делаешь вне разговора: придуманные и сохранённые рецепты, изменения меню, вопросы про блюда, «Приготовила».</p>';
    return h + '<p class="small muted" style="margin:0">Последние ' + EV_KEEP + ' событий. Шеф их тоже видит — можно спросить «что я меняла вчера?».</p><div class="gbox">' + E.map(evRow).join("") + "</div>";
  }
  if (!L.length) return h + '<p class="p muted">Пока пусто. Разговоры с Шефом сохраняются сами — здесь будут последние ' + CHAT_KEEP + ".</p>";
  h += '<p class="small muted" style="margin:0">Храню последние ' + CHAT_KEEP + " — старые удаляются сами.</p>";
  return h + '<div class="gbox">' + L.map(chatRow).join("") + "</div>";
}


/* ---------- готовлю на несколько раз: остатки и простые приёмы пищи ---------- */
function sizeText(m) {
  const n = m.portions || 1, two = m.eaters !== "me";
  return n > 1 || !two ? " Готовлю сразу на " + n + " " + plural(n, "приём пищи", "приёма пищи", "приёмов пищи") + (two ? " на двоих (мне и мужу)" : " только для меня") + " — количества в ингредиентах на весь объём, в шагах скажи, как хранить и разогревать остатки." : "";
}
function leftsOf(key) { const p = getPlan(), out = []; if (p) p.days.forEach((d) => slotsOf(d).forEach((k) => { if (d[k].kind === "left" && d[k].from === key) out.push([d.date, k]); })); return out; }
/* разложить остатки блюда на ближайшие свободные обеды и ужины */
function syncLeftovers(date, slot, noExtend) {
  const key = date + ":" + slot, src = planMeal(date, slot); if (!src) return;
  leftsOf(key).forEach((x) => { planDay(x[0])[x[1]] = null; });
  if (src.kind !== "cook" || (src.portions || 1) < 2) return;
  let need = src.portions - 1, d = date, guard = 0;
  const order = ["b", "l", "d"], from = order.indexOf(slot[0]);
  while (need > 0 && guard++ < 10) {
    if (noExtend && !planDay(d)) break;
    const day = ensurePlanDay(d);
    ["l", "d"].forEach((b) => {
      if (need <= 0) return; if (d === date && order.indexOf(b) <= from) return;
      if (slotsOf(day).some((k) => k[0] === b)) return;
      day[b] = { kind: "left", name: src.name, from: key, eaters: src.eaters, time: 5, kcal: 0, p: 0, uses: [], portions: 1, her: "", him: "", items: "", done: false, rec: null }; need--;
    });
    d = addDays(d, 1);
  }
}
function leftCard(date, slot, m) {
  const src = m.from ? planMeal(m.from.split(":")[0], m.from.split(":")[1]) : null;
  let h = '<article class="meal3 small3 left3' + (m.done ? " done" : "") + '"><div class="mhead">' + dishArt(src && src.rec ? src.rec.ings : [], 44);
  h += '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><div style="display:flex;align-items:center;gap:6px"><span class="mtag" style="background:#E3EEF6">' + slotName(slot) + " · доедаешь</span><span style=\"flex:1\"></span><button class=\"mini3\" data-a=\"dMore\" data-v=\"" + date + '" data-s="' + slot + '" aria-label="Ещё">' + ICON.more + '</button></div><h2 class="mname" style="font-size:16px">' + esc(m.name) + '</h2><span class="mmeta">' + (m.from ? "приготовлено в " + esc(dayLabel(m.from.split(":")[0])) + " · " : "") + "разогреть 3–5 мин" + (m.eaters === "me" ? " · только ты" : " · вдвоём") + "</span></div></div>";
  h += '<div class="mfoot"><button class="btn ' + (m.done ? "green" : "acc") + '" data-a="mAte" data-v="' + date + '" data-s="' + slot + '"' + (m.done ? " disabled" : "") + ">" + (m.done ? "Съели ✓" : "Съела") + '</button><button class="btn" data-a="mEat2" data-v="' + date + '" data-s="' + slot + '">' + (m.eaters === "me" ? "Миша тоже ест" : "Ем только я") + '</button></div></article>';
  return h;
}
function simpleCard(date, slot, m) {
  let h = '<article class="meal3 small3' + (m.done ? " done" : "") + '"><div class="mhead"><span class="oic" style="width:44px;height:44px;border-radius:50%;background:#F3ECE2;color:#9A6412;font-size:20px">' + foodEmo(m.items || m.name, "") + "</span>";
  h += '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><div style="display:flex;align-items:center;gap:6px"><span class="mtag" style="background:#F3ECE2">' + slotName(slot) + ' · простое</span><span style="flex:1"></span><button class="mini3" data-a="dMore" data-v="' + date + '" data-s="' + slot + '" aria-label="Ещё">' + ICON.more + '</button></div><h2 class="mname" style="font-size:16px">' + esc(m.name) + '</h2><span class="mmeta">' + esc(m.items || "собрать из того, что есть") + " · " + m.time + " мин</span></div></div>";
  h += '<div class="mfoot"><button class="btn ' + (m.done ? "green" : "acc") + '" data-a="mAte" data-v="' + date + '" data-s="' + slot + '"' + (m.done ? " disabled" : "") + ">" + (m.done ? "Съела ✓" : "Съела") + "</button></div></article>";
  return h;
}

/* ---------- запуск ---------- */
(async function boot() {
  let st = null; try { st = await idbGet("state"); } catch (e) {}
  S = st && st.v ? Object.assign(freshState(), st) : freshState();
  registerAI();
  if (!st) idbPut("state", S);
  ready = true; render();
  syncBoot();
})();
window.__kl = { get S() { return S; }, ui: ui, A: A, render: render };
})();

