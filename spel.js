"use strict";
// Dit spel wordt door BEIDE versies gebruikt: de Windows-app en de browser.

// Tien levels van elk 3 beurten. Level 1 begint met 1 kleur, level 2 met 2 kleuren, enzovoort; elke beurt komt er één bij.
// start = lengte van de eerste reeks, doel = lengte waarmee het level gehaald is (0 = geen einde)
// denktijd = seconden bedenktijd per druk
const PLATEN = ["1-amsterdam.webp", "2-pc.webp", "3-ps4-ps5-xbox.webp", "4-ps1-ps2-ps3.webp", "5-arcade.webp"];
const LEVELS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 20].map((denktijd, n, alle) =>
  ({ img: PLATEN[n % PLATEN.length], start: n + 1, doel: n + 1 < alle.length ? n + 3 : 0, denktijd }));
// Hoe lang een kleur brandt en de pauze erna (ms). Bewust in elk level gelijk: het gaat om onthouden, niet om snelheid.
const TEMPO = { aan: 650, uit: 300 };
// d = de vorm van de knop, opgemeten in de afbeelding (op alle platen gelijk)
const KLEUREN = [
  { naam: "rood",  toets: "q", toon: 310, d: "M417 526.2Q417 510.2 401 511.3A238 238 0 0 0 190.6 710Q188.5 726 204.5 726L291.9 726Q307.9 726 311 710A123.5 123.5 0 0 1 401 621.1Q417 618.2 417 602.2Z" },
  { naam: "blauw", toets: "w", toon: 415, d: "M446.5 527.2Q446.5 510.2 463.5 511.4A238 238 0 0 1 672.8 709Q675 726 658 726L573 726Q556 726 552.7 709A124 124 0 0 0 463.5 621.3Q446.5 618.2 446.5 601.2Z" },
  { naam: "groen", toets: "a", toon: 209, d: "M416 960.8Q416 978.8 398 977.3A238 238 0 0 1 190.7 773Q188.9 755 206.9 755L288.5 755Q306.5 755 310.7 773A123 123 0 0 0 398 855.3Q416 858.4 416 876.4Z" },
  { naam: "geel",  toets: "s", toon: 252, d: "M446 962.3Q446 979.3 463 978A241 241 0 0 0 674.7 771.5Q676.5 754.5 659.5 754.5L572.8 754.5Q555.8 754.5 552.2 771.5A123 123 0 0 1 463 857Q446 859.9 446 876.9Z" }
];

const $ = id => document.getElementById(id);
const wacht = ms => new Promise(r => setTimeout(r, ms));
const onthoud = {
  lees(k) { try { return localStorage.getItem(k); } catch { return null; } },
  zet(k, v) { try { localStorage.setItem(k, v); } catch { /* privévenster */ } },
  wis(k) { try { localStorage.removeItem(k); } catch { /* privévenster */ } }
};

// ---------- Bord ----------
$("bord").innerHTML = `
  <defs>
    <linearGradient id="vBoven" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07121b"/><stop offset="1" stop-color="#07121b" stop-opacity="0"/></linearGradient>
    <linearGradient id="vRechts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#07121b" stop-opacity="0"/><stop offset="1" stop-color="#07121b"/></linearGradient>
  </defs>
  <image class="plaat" width="864" height="1152"/>
  <rect id="fadeBoven" x="-1" y="-1" width="866" height="130" fill="url(#vBoven)"/>
  <rect id="fadeRechts" x="735" y="-1" width="130" height="1154" fill="url(#vRechts)"/>
  ${KLEUREN.map((k, i) => `<g class="kleur" role="button" tabindex="0" aria-label="${k.naam}">
    <clipPath id="c${i}"><path d="${k.d}"/></clipPath>
    <path class="dof" d="${k.d}"/>
    <g class="licht"><g clip-path="url(#c${i})"><image class="plaat" width="864" height="1152"/></g></g>
    <path class="rand" d="${k.d}"/></g>`).join("")}
  <g id="start" role="button" tabindex="0" aria-label="Start"><circle cx="433" cy="739" r="94" fill="#1d1e21"/>
    <text x="433" y="724" text-anchor="middle" font-size="54">Sara</text>
    <text x="433" y="770" text-anchor="middle" font-size="54">Quest</text>
    <text id="startTekst" x="433" y="806" text-anchor="middle" font-size="24">START</text>
    <text id="tijd" x="433" y="808" text-anchor="middle" font-size="28"></text></g>
  <text id="level" x="32" y="56" font-size="38"></text>
  <text id="score" x="832" y="56" text-anchor="end" font-size="38"></text>
  <text id="melding" x="432" y="1086" text-anchor="middle" font-size="32" aria-live="polite"></text>
  <g id="stippen"></g>`;
const knoppen = [...document.querySelectorAll(".kleur")];

// ---------- Indeling: past het beeld aan het scherm aan ----------
// De knoppenschijf staat in de afbeelding rond (431, 758) en is 590 breed.
function zetTekst(id, x, y, anker, maat) {
  const t = $(id);
  t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("text-anchor", anker); t.setAttribute("font-size", maat);
}
function indeling() {
  const b = innerWidth, h = innerHeight;
  const liggend = h < 560 && b / h > 1.35, staand = !liggend && b < 600;
  document.body.classList.toggle("liggend", liggend);
  const vak = $("bord").getBoundingClientRect(), a = vak.width / Math.max(vak.height, 1);
  let x0 = 0, y0 = 0, vb = 864, vh = 1152;
  if (liggend) {            // telefoon op zijn kant: schijf links, tekst en knoppen rechts
    vh = 610; vb = vh * a; x0 = 126; y0 = 453;
    const m = (740 + x0 + vb) / 2;
    zetTekst("level", m, y0 + 85, "middle", 46);
    zetTekst("score", m, y0 + 145, "middle", 46);
    zetTekst("melding", m, y0 + 255, "middle", 28);
    $("stippen").setAttribute("transform", `translate(${m - 432} ${y0 + 305 - 1116})`);
  } else {
    if (staand) {           // telefoon rechtop: schijf zo breed als het scherm, zijkanten van de plaat vallen weg
      vh = Math.max(720, 610 / a); vb = vh * a; x0 = 431 - vb / 2; y0 = 1152 - vh;
    }
    const rand = staand ? 24 : 32;
    zetTekst("level", x0 + rand, y0 + 56, "start", 38);
    zetTekst("score", x0 + vb - rand, y0 + 56, "end", 38);
    zetTekst("melding", 432, 1086, "middle", 32);
    $("stippen").removeAttribute("transform");
  }
  $("fadeBoven").style.display = y0 < 0 ? "" : "none";
  $("fadeRechts").style.display = liggend ? "" : "none";
  $("bord").setAttribute("viewBox", `${x0} ${y0} ${vb} ${vh}`);
}
indeling();
addEventListener("resize", indeling);

const vooraf = LEVELS.map(l => { const i = new Image(); i.src = "img/" + l.img; return i; });

// ---------- Geluid ----------
let audio = null, geluid = onthoud.lees("sq-geluid") !== "uit";
// Telefoons staan geluid pas toe na een tik; daarom wordt dit bij START aangeroepen.
function geluidKlaar() {
  try {
    audio = audio || new AudioContext();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch { /* geen geluid beschikbaar */ }
}
function toon(hz, ms, vorm = "triangle") {
  if (!geluid) return;
  try {
    geluidKlaar();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime, eind = t + ms / 1000;
    o.type = vorm; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.22, t + .01);
    g.gain.setValueAtTime(.22, Math.max(t + .01, eind - .03));
    g.gain.linearRampToValueAtTime(0, eind);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(eind);
  } catch { /* zonder geluid kan het spel gewoon door */ }
}

// ---------- Opties ----------
// denktijd: "level" = per level verschillend, "0" = onbeperkt, anders seconden per druk
let denktijd = onthoud.lees("sq-denktijd") || "level", aftellen = onthoud.lees("sq-aftellen") !== "uit";
$("optTijd").value = denktijd;
if (!$("optTijd").value) $("optTijd").value = denktijd = "level";
$("optAftellen").checked = aftellen;
$("optGeluid").checked = geluid;
$("optTijd").onchange = e => { denktijd = e.target.value; onthoud.zet("sq-denktijd", denktijd); };
$("optAftellen").onchange = e => { aftellen = e.target.checked; onthoud.zet("sq-aftellen", aftellen ? "aan" : "uit"); };
$("optGeluid").onchange = e => { geluid = e.target.checked; onthoud.zet("sq-geluid", geluid ? "aan" : "uit"); };

// Zolang een venster openstaat, staat het spel stil.
const vensterOpen = () => !!document.querySelector("dialog[open]");
function openVenster(id) { stopKlok(); if (!$(id).open) $(id).showModal(); }
document.querySelectorAll("dialog").forEach(d => d.addEventListener("close", () => { if (fase === "drukken") startKlok(); }));
$("knopOpties").onclick = () => openVenster("dlgOpties");

// ---------- Spel ----------
// fase: "klaar" (wacht op START/VERDER), "kijken", "drukken" of "bezig"
let fase = "klaar", levelNr = 0, reeks = [], pos = 0, score = 0, nieuwSpel = true, klok = 0, vanaf = 100;
let kans = true, scoreVoorBeurt = 0;    // per level één herkansing met dezelfde reeks

function teken() {
  const L = LEVELS[levelNr];
  document.querySelectorAll(".plaat").forEach(p => p.setAttribute("href", "img/" + L.img));
  $("level").textContent = "Level " + (levelNr + 1);
  $("score").textContent = "Score " + score;
  if (L.doel) {
    $("stippen").innerHTML = Array.from({ length: L.doel }, (_, k) =>
      `<circle class="stip${k < reeks.length ? " vol" : ""}" r="10" cy="1116" cx="${432 + (k - (L.doel - 1) / 2) * 34}"/>`).join("");
  } else {
    $("stippen").innerHTML = `<text x="432" y="1124" text-anchor="middle" font-size="26">Reeks: ${reeks.length}</text>`;
  }
}
const meld = t => { $("melding").textContent = t; };
function startknop(t) { $("startTekst").textContent = t; $("start").setAttribute("aria-label", t || "Bezig"); }

const uitTimers = [];
async function flits(i, ms) {
  clearTimeout(uitTimers[i]);
  knoppen[i].classList.add("aan");
  toon(KLEUREN[i].toon, ms);
  await new Promise(r => { uitTimers[i] = setTimeout(() => { knoppen[i].classList.remove("aan"); r(); }, ms); });
}

function stopKlok() { clearInterval(klok); $("tijd").textContent = ""; }
// De bedenktijd begint bij elke druk opnieuw.
function startKlok() {
  stopKlok();
  const sec = denktijd === "level" ? LEVELS[levelNr].denktijd : +denktijd;
  if (!sec) return;
  const eind = performance.now() + sec * 1000;
  const tik = () => {
    const over = Math.ceil((eind - performance.now()) / 1000);
    if (over <= 0) { fout("De tijd is om."); return; }
    const t = aftellen ? String(over) : "";
    if ($("tijd").textContent !== t) $("tijd").textContent = t;
  };
  klok = setInterval(tik, 100);
  tik();
}

// Willekeurige kleur, maar nooit drie keer dezelfde achter elkaar: dat is verwarrend.
function kleurErbij() {
  let i;
  do i = Math.floor(Math.random() * 4); while (i === reeks[reeks.length - 1] && i === reeks[reeks.length - 2]);
  reeks.push(i);
}
async function ronde(opnieuw = false) {
  fase = "kijken";
  if (opnieuw) score = scoreVoorBeurt;
  else { kleurErbij(); scoreVoorBeurt = score; }
  teken();
  meld("Kijk goed...");
  await wacht(1000);
  for (let n = 0; n < reeks.length; ) {
    if (vensterOpen()) {      // reeks niet missen: na het sluiten opnieuw laten zien
      while (vensterOpen()) await wacht(200);
      await wacht(700);
      n = 0;
    }
    await flits(reeks[n], TEMPO.aan);
    await wacht(TEMPO.uit);
    n = vensterOpen() ? 0 : n + 1;
  }
  pos = 0; fase = "drukken";
  meld("Jouw beurt!");
  if (!vensterOpen()) startKlok();
}

function start() {
  if (fase !== "klaar") return;
  geluidKlaar();
  if (nieuwSpel) { levelNr = 0; score = 0; nieuwSpel = false; }
  reeks = []; kans = true;
  while (reeks.length < LEVELS[levelNr].start - 1) kleurErbij();
  startknop("");
  ronde();
}

function druk(i) {
  if (fase !== "drukken") return;
  if (i !== reeks[pos]) { fout("Verkeerde kleur!"); return; }
  flits(i, 220);
  score += 10 * (levelNr + 1);
  $("score").textContent = "Score " + score;
  if (++pos < reeks.length) { startKlok(); return; }
  stopKlok();
  if (reeks.length === LEVELS[levelNr].doel) levelGehaald(); else ronde();
}

async function levelGehaald() {
  fase = "bezig";
  meld(`Level ${levelNr + 1} gehaald!`);
  await wacht(350);
  for (const hz of [262, 330, 392, 523]) { toon(hz, 130); await wacht(140); }
  await wacht(900);
  levelNr++; reeks = [];
  teken();
  meld("Klaar voor het volgende level?");
  startknop("VERDER");
  fase = "klaar";
}

async function fout(tekst) {
  const goed = reeks[pos];
  fase = "bezig";
  stopKlok();
  meld(`${tekst} Het was ${KLEUREN[goed].naam}.`);
  toon(140, 500);
  await wacht(700);
  knoppen[goed].classList.add("aan"); await wacht(1500); knoppen[goed].classList.remove("aan");
  if (kans) {
    kans = false;
    meld("Geeft niet, kijk nog een keer.");
    await wacht(1800);
    ronde(true);
    return;
  }
  nieuwSpel = true;
  meld(`Einde spel. Je score is ${score}.`);
  startknop("OPNIEUW");
  if (score >= vanaf) {
    const s = { score, level: levelNr + 1 };
    onthoud.zet("sq-open", JSON.stringify(s));      // blijft bewaard tot de score is opgeslagen
    vraagNaam(s);
  }
  fase = "klaar";
}

knoppen.forEach((k, i) => k.addEventListener("pointerdown", e => { if (e.button === 0) druk(i); }));
$("start").addEventListener("click", start);
document.addEventListener("keydown", e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return;
  const i = KLEUREN.findIndex(k => k.toets === e.key.toLowerCase());
  if (i >= 0) { druk(i); return; }
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = document.activeElement, k = knoppen.indexOf(el);
  if (k >= 0 && fase === "drukken") { e.preventDefault(); druk(k); }
  else if (!el || el.tagName !== "BUTTON") { e.preventDefault(); start(); }
});

// ---------- Scores ----------
// Online (GitHub Pages) draait er geen SaraQuest.exe: dan bewaart elk apparaat zijn eigen scorelijst.
const ONLINE = location.hostname.endsWith(".github.io");
function apparaatScores(pad, inhoud) {
  let scores = [];
  try { scores = JSON.parse(onthoud.lees("sq-scores")) || []; } catch { /* beschadigd: opnieuw beginnen */ }
  if (pad === "info") return { vanaf };
  if (pad === "scores") return { scores };
  const naam = inhoud.naam.trim().replace(/\s+/g, " ");
  if (!naam) throw new Error("Vul een naam in van 1 tot 20 tekens.");
  let s = scores.find(x => x.naam.toLowerCase() === naam.toLowerCase());
  const record = !s || inhoud.score > s.score;
  if (!s) scores.push(s = { naam });
  if (record) { s.score = inhoud.score; s.level = inhoud.level; }
  scores.sort((a, b) => b.score - a.score);
  onthoud.zet("sq-scores", JSON.stringify(scores.slice(0, 10)));
  return { naam: s.naam, record, beste: s.score };
}
if (ONLINE) {
  $("knopBrowser").hidden = true;
  $("wachtwoord").required = false;
  $("wachtwoord").closest("label").hidden = true;
  $("naamUitleg").textContent = "Vul je naam in. De scorelijst wordt op dit apparaat bewaard.";
}

async function api(pad, inhoud) {
  if (ONLINE) return apparaatScores(pad, inhoud);
  let r;
  for (let poging = 1; !r; poging++) {
    try {
      r = await fetch("api/" + pad, inhoud && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(inhoud) });
    } catch {
      if (poging === 3) throw new Error("SaraQuest is op de pc afgesloten. Je score is bewaard: start SaraQuest opnieuw en je kunt hem alsnog opslaan.");
      await wacht(700);
    }
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.fout || "Er ging iets mis. Probeer het opnieuw.");
  return data;
}

let opTeSlaan = null;
function vraagNaam(s) {
  opTeSlaan = s;
  $("naamKop").textContent = `Goed gedaan: ${s.score} punten!`;
  $("naamFout").textContent = "";
  $("naam").value = onthoud.lees("sq-naam") || "";
  $("wachtwoord").value = "";
  $("dlgNaam").showModal();
  ($("naam").value && !ONLINE ? $("wachtwoord") : $("naam")).focus();
}
$("dlgNaam").addEventListener("cancel", e => e.preventDefault());   // Esc mag een score niet weggooien
$("nietOpslaan").onclick = () => { onthoud.wis("sq-open"); $("dlgNaam").close(); };
$("frmNaam").onsubmit = async e => {
  e.preventDefault();
  const knop = e.target.querySelector(".hoofd");
  knop.disabled = true;
  $("naamFout").textContent = "";
  try {
    const r = await api("score", { naam: $("naam").value, wachtwoord: $("wachtwoord").value, ...opTeSlaan });
    onthoud.wis("sq-open");
    onthoud.zet("sq-naam", r.naam);
    $("dlgNaam").close();
    toonScores(r.record ? `Opgeslagen, ${r.naam}: ${r.beste} punten.` : `Je beste score blijft ${r.beste}, ${r.naam}.`, r.naam);
  } catch (x) { $("naamFout").textContent = x.message; }
  finally { knop.disabled = false; }
};

async function toonScores(tekst = "", ik = "") {
  const lijf = $("tabel").tBodies[0];
  lijf.replaceChildren();
  $("tabel").hidden = true;
  $("scoresTekst").textContent = tekst || "Laden...";
  openVenster("dlgScores");
  try {
    const { scores } = await api("scores");
    scores.forEach((s, n) => {
      const rij = lijf.insertRow();
      if (s.naam === ik) rij.className = "ik";
      for (const v of [n + 1 + ".", s.naam, s.level, s.score]) rij.insertCell().textContent = v;
    });
    $("tabel").hidden = !scores.length;
    $("scoresTekst").textContent = tekst || (scores.length ? "" : `Nog geen scores. Vanaf ${vanaf} punten kom je in de lijst.`);
  } catch (x) { $("scoresTekst").textContent = x.message; }
}
$("knopScores").onclick = () => toonScores();
$("knopBrowser").onclick = async () => {
  $("adressen").textContent = "Laden...";
  openVenster("dlgBrowser");
  try {
    const { adressen } = await api("info");
    $("adressen").textContent = adressen.join("\n") || "Geen netwerk gevonden.";
  } catch (x) { $("adressen").textContent = x.message; }
};
document.querySelectorAll(".sluit").forEach(b => { b.onclick = () => b.closest("dialog").close(); });

// ---------- Nieuwe versie ----------
// naar-online.ps1 zet het versienummer in index.html en versie.json. Lokaal is er geen nummer.
const VERSIE = document.querySelector("meta[name=versie]")?.content;
let nieuweVersie = "";
async function zoekNieuweVersie() {
  if (!VERSIE || !$("nieuw").hidden) return;
  try {
    const r = await fetch("versie.json?t=" + Date.now(), { cache: "no-store" });
    const { versie } = await r.json();
    if (versie === VERSIE) return;
    nieuweVersie = versie;
    $("nieuw").hidden = false;
    indeling();
  } catch { /* geen internet: later opnieuw */ }
}
// Met het nummer in het adres haalt de browser niet de oude pagina uit zijn geheugen.
$("knopNieuw").onclick = () => location.replace("?v=" + nieuweVersie);
zoekNieuweVersie();
setInterval(zoekNieuweVersie, 5 * 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) zoekNieuweVersie(); });

api("info").then(i => { vanaf = i.vanaf; }).catch(() => {});
teken();
meld("Onthoud de kleuren en druk ze na");
try {     // score van een vorige keer die nog niet is opgeslagen
  const s = JSON.parse(onthoud.lees("sq-open"));
  if (s && s.score > 0) vraagNaam(s);
} catch { onthoud.wis("sq-open"); }
