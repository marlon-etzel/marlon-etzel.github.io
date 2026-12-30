// Ohne JavaScript bleibt die Seite deutsch und die Karten öffnen das Video direkt.

// Sprache: Deutsch steht im HTML, Englisch in data-en bzw. data-en-alt.
const langButton = document.querySelector(".lang");
const texts = [...document.querySelectorAll("[data-en]")].map((el) => ({ el, de: el.textContent, en: el.dataset.en }));
const alts = [...document.querySelectorAll("[data-en-alt]")].map((el) => ({ el, de: el.alt, en: el.dataset.enAlt }));
const mapImage = document.querySelector(".home svg");
const mapLabel = { de: mapImage.getAttribute("aria-label"), en: mapImage.dataset.enLabel };
const covers = [...document.querySelectorAll("[data-en-src]")].map((el) => ({ el, de: el.getAttribute("src"), en: el.dataset.enSrc }));

function setLanguage(lang) {
  document.documentElement.lang = lang;
  texts.forEach((t) => { t.el.textContent = t[lang]; });
  alts.forEach((a) => { a.el.alt = a[lang]; });
  mapImage.setAttribute("aria-label", mapLabel[lang]);
  covers.forEach((c) => { if (c.el.getAttribute("src") !== c[lang]) c.el.src = c[lang]; });
  langButton.querySelector("span").textContent = lang === "de" ? "EN" : "DE";
  langButton.lang = lang === "de" ? "en" : "de";
  langButton.title = lang === "de" ? "Switch to English" : "Auf Deutsch wechseln";
  langButton.setAttribute("aria-label", langButton.title);
  labelStage();
}

// Bühne im Einstieg
const dialog = document.getElementById("player");
const hero = document.querySelector(".hero");
const stage = hero.querySelector(".stage");
const cards = [...document.querySelectorAll(".card")];
const slides = [...stage.querySelectorAll(".slide")];
const tabs = [...hero.querySelectorAll(".tabs button")];
const now = hero.querySelector(".now");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const loops = !calm && !navigator.connection?.saveData;
let current = 0;
let away = false; // Bühne nicht im Bild oder Video-Dialog offen
const visibleCards = new Set();
const COVER_MS = 2000; // so lange steht bei den Projekten das Cover, bevor der Loop einblendet
const waiting = new Map();

// Name des Projekts, das gerade auf der Bühne läuft
function labelStage() {
  for (const part of ["b", "span"]) now.querySelector(part).textContent = tabs[current].querySelector(part).textContent;
}

// Lädt den Loop eines Use Case erst, wenn er gebraucht wird.
function loopOf(item) {
  let clip = item.querySelector("video");
  if (!clip) {
    clip = document.createElement("video");
    Object.assign(clip, { muted: true, loop: true, playsInline: true, preload: "auto", src: item.dataset.loop });
    clip.setAttribute("aria-hidden", "true");
    clip.addEventListener("playing", () => clip.classList.add("runs"));
    item.querySelector("img").after(clip);
  }
  return clip;
}

// Projekte: erst das Cover, dann der Loop. Auf der Bühne und wenn er schon läuft, geht es sofort los.
function play(item, on) {
  if (!on) {
    clearTimeout(waiting.get(item));
    waiting.delete(item);
    item.querySelector("video")?.pause();
    return;
  }
  const clip = loopOf(item);
  if (slides.includes(item) || clip.classList.contains("runs")) clip.play().catch(() => {});
  else if (!waiting.has(item)) waiting.set(item, setTimeout(() => { waiting.delete(item); clip.play().catch(() => {}); }, COVER_MS));
}

// Zurück zum Startbild, der nächste Durchlauf beginnt von vorn.
function rewind(item) {
  play(item, false);
  const clip = item.querySelector("video");
  if (!clip) return;
  clip.classList.remove("runs");
  clip.currentTime = 0;
}

// Loops laufen von selbst, aber nur dort, wo man gerade hinsieht.
function run() {
  hero.classList.toggle("paused", away);
  if (!loops) return;
  slides.forEach((slide, i) => play(slide, i === current && !away));
  cards.forEach((card) => play(card, visibleCards.has(card) && !dialog.open));
}

function show(index) {
  const n = slides.length;
  current = (index + n) % n;
  slides.forEach((slide, i) => {
    const offset = ((i - current + n + 2) % n) - 2; // -2 bis 3, damit die Reihe endlos wirkt
    slide.style.setProperty("--o", offset);
    slide.style.setProperty("--d", Math.abs(offset));
    slide.classList.toggle("on", offset === 0);
    slide.classList.toggle("off", Math.abs(offset) > 2);
    slide.tabIndex = offset === 0 ? 0 : -1;
    slide.setAttribute("aria-hidden", String(offset !== 0));
  });
  tabs.forEach((tab, i) => (i === current ? tab.setAttribute("aria-current", "true") : tab.removeAttribute("aria-current")));
  labelStage();
  slides.forEach(rewind);
  run();
}

const wanted = new URLSearchParams(location.search).get("lang");
const browser = navigator.language.toLowerCase().startsWith("de") ? "de" : "en";
setLanguage(wanted === "de" || wanted === "en" ? wanted : browser);
langButton.hidden = false;
langButton.addEventListener("click", () => setLanguage(document.documentElement.lang === "de" ? "en" : "de"));

// Filter
const grid = document.querySelector(".grid");
const filterBar = document.querySelector(".filter");
filterBar.hidden = false;
filterBar.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const kind = button.dataset.filter;
  filterBar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  cards.forEach((card) => { card.hidden = kind !== "alle" && card.dataset.kind !== kind; });
  layout();
});
function layout() {
  const shown = cards.filter((card) => !card.hidden);
  const odd = shown.length % 2 === 1 && shown.length > 1;
  cards.forEach((card) => card.classList.toggle("third", odd && shown.indexOf(card) >= shown.length - 3));
}
layout();

// Ganze Demo: startet im Vollbild, sonst im Dialog. Wird erst beim Klick geladen.
const video = dialog.querySelector("video");
function openVideo(card) {
  document.getElementById("player-title").textContent = card.querySelector("h3").textContent;
  document.getElementById("player-text").textContent = card.querySelector("p").textContent;
  video.src = card.getAttribute("href");
  dialog.showModal();
  run();
  video.play().catch(() => {});
  if (video.requestFullscreen) video.requestFullscreen().catch(() => {});
  else video.webkitEnterFullscreen?.(); // iPhone
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) dialog.close(); });
video.addEventListener("webkitendfullscreen", () => dialog.close());
cards.forEach((card) => card.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  openVideo(card);
}));
dialog.querySelector(".close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener("close", () => { video.pause(); video.removeAttribute("src"); video.load(); });

// Bühne starten
let stageVisible = true;
slides.forEach((slide, i) => {
  slide.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (i !== current) return show(i);
    away = true;
    openVideo(cards.find((card) => card.getAttribute("href") === slide.getAttribute("href")));
  });
});
dialog.addEventListener("close", () => { away = !stageVisible; run(); });
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => show(i));
  tab.addEventListener("animationend", () => {
    show(current + 1);
    if (loops) loopOf(slides[(current + 1) % slides.length]);
  });
});
new IntersectionObserver(([entry]) => {
  stageVisible = entry.isIntersecting;
  away = !stageVisible || dialog.open;
  run();
}, { threshold: 0.25 }).observe(stage);
const cardObserver = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) return visibleCards.add(target);
    visibleCards.delete(target);
    rewind(target);
  });
  run();
}, { threshold: 0.5 });
cards.forEach((card) => cardObserver.observe(card.querySelector(".shot").parentElement));
hero.querySelector(".stage-nav").hidden = false;
stage.classList.add("live");
show(0);
