// Put your media beside index.html and enter the filenames here.
const media = {
  // Photo keys match the data-photo attributes in index.html.
  question: "photos/are-you-01.webp",
  yes: "photos/yay-02.webp",
  maybe: "photos/ay-ganon-03.webp",
  "memory.jpg": "photos/polaroid-01.webp",
  "new-year.jpg": "photos/polaroid-02.webp",
  "seal.jpg": "seal.jpg",
};

const pages = [...document.querySelectorAll("[data-page]")];
const back = document.querySelector("#back");
const restart = document.querySelector("#restart");
const visitedPages = [0];

function showPage(index) {
  if (index !== 6) stopLetterAnimation();
  stopCardTyping();
  for (const [position, page] of pages.entries()) {
    page.hidden = position !== index;
  }
  back.hidden = index === 0;
  restart.hidden = index === 0;
  pages[index].querySelector("h1, h2").focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (pages[index].matches("[data-type-card]")) startCardTyping(pages[index]);
  const photoMode = pages[index].matches(".finale-note") ? "outro"
    : pages[index].matches(".letter-step") ? "letter" : "";
  updatePhotoPopups(photoMode);
  if (canvasSize) refreshFireworks();
  if (index >= 7) launchFireworks();
}

for (const button of document.querySelectorAll("[data-go]")) {
  button.addEventListener("click", () => {
    const index = Number(button.dataset.go);
    sparkleFrom(button);
    visitedPages.push(index);
    showPage(index);
  });
}

function goBack() {
  visitedPages.pop();
  showPage(visitedPages.at(-1));
}

back.addEventListener("click", goBack);

restart.addEventListener("click", () => {
  visitedPages.splice(1);
  resetLetter();
  showPage(0);
});

const newYear = Date.parse("2027-01-01T00:00:00+08:00");
const units = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };
const countdown = Object.entries(units).map(([id, size]) => [document.getElementById(id), size]);

function updateCountdown() {
  let remaining = Math.max(0, Math.ceil((newYear - Date.now()) / 1000));
  for (const [element, size] of countdown) {
    element.textContent = String(Math.floor(remaining / size)).padStart(2, "0");
    remaining %= size;
  }
}

updateCountdown();
window.setInterval(updateCountdown, 250);

for (const slot of document.querySelectorAll("[data-photo]")) {
  const source = media[slot.dataset.photo];
  if (!source) continue;
  const photo = new Image();
  photo.alt = slot.dataset.alt || "";
  photo.addEventListener("load", () => slot.replaceChildren(photo), { once: true });
  photo.src = source;
}

const canvas = document.querySelector("#fireworks");
const context = canvas.getContext("2d");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const letterPopups = document.querySelector("#letter-popups");
const outroHint = document.querySelector("#outro-hint");
const letterPhotoIds = [
  9607, 9608, 9609, 9610, 9611, 9612, 9613, 9614, 9616, 9620,
  9622, 9623, 9624, 9625, 9626, 9628, 9629, 9630, 9631, 9634,
  9635, 9636, 9638, 9639, 9640,
];
const couplePhotoIds = [
  9607, 9614, 9616, 9620, 9622, 9623, 9624, 9625,
  9626, 9628, 9629, 9630, 9631, 9634, 9636,
];
const tileColumns = 6;
const tileRows = 7;
const tileCount = tileColumns * tileRows;
const coupleTileWidths = [18, 24, 21, 27, 20];
const smallTileWidths = [8, 11, 9, 12, 10];
const outroPile = [
  [50, 50, 37], [23, 44, 35], [77, 56, 35],
  [78, 43, 35], [22, 57, 35], [50, 39, 32], [50, 61, 32],
];
const photoTiles = [];
let popupTimer;
let nextPhotoTile = 0;
let photoTileRun = 0;
let activePhotoMode = "";
let draggedPhoto;
let topPhotoLayer = 100;

async function addPhotoTile() {
  const index = nextPhotoTile++;
  const run = photoTileRun;
  const isOutro = activePhotoMode === "outro";
  const position = isOutro ? index % tileCount : index * 17 % tileCount;
  const column = position % tileColumns;
  const row = Math.floor(position / tileColumns);
  const cycle = Math.floor(index / tileCount);
  const isPilePhoto = isOutro && position < outroPile.length;
  const backgroundIndex = isOutro ? index - (cycle + 1) * outroPile.length : index;
  const id = isPilePhoto ? couplePhotoIds[(cycle * outroPile.length + position) % couplePhotoIds.length]
    : letterPhotoIds[backgroundIndex % letterPhotoIds.length];
  const widths = couplePhotoIds.includes(id) ? coupleTileWidths : smallTileWidths;
  let left = (column + .5) / tileColumns * 100 + (position % 3 - 1) * 2.4;
  let top = (row + .5) / tileRows * 100 + (position % 4 - 1.5) * 1.4;
  let width = widths[position % widths.length];
  if (isOutro) {
    if (isPilePhoto) {
      [left, top, width] = outroPile[position];
    } else {
      const edgeSlot = (position - outroPile.length) * 13 % (tileCount - outroPile.length);
      const edgeRow = Math.floor(edgeSlot / tileColumns);
      left = (edgeSlot % tileColumns + .5) / tileColumns * 100;
      top = edgeRow < 3 ? 9 + edgeRow * 9 : 74 + (edgeRow - 3) * 8;
    }
  }
  const photo = new Image();
  photo.alt = isOutro ? "memory photo " + (letterPhotoIds.indexOf(id) + 1) : "";
  photo.decoding = "async";
  photo.draggable = false;
  photo.className = "photo-tile";
  if (isOutro) {
    photo.tabIndex = 0;
    photo.setAttribute("aria-describedby", "photo-keyboard-help");
  }
  photo.style.setProperty("--tile-left", left + "%");
  photo.style.setProperty("--tile-top", top + "%");
  photo.style.setProperty("--tile-width", width + "cqw");
  photo.style.setProperty("--tile-tilt", (position % 7 - 3) * 2 + "deg");
  photo.style.zIndex = width;
  photo.src = "photos/letter/" + id + ".webp";
  try {
    await photo.decode();
  } catch {
    return;
  }
  if (run !== photoTileRun) return;
  const previous = photoTiles[position];
  if (previous?.classList.contains("is-moved") || previous === document.activeElement) return;
  if (previous) previous.replaceWith(photo);
  else letterPopups.append(photo);
  photoTiles[position] = photo;
}

function updatePhotoPopups(mode) {
  window.clearInterval(popupTimer);
  activePhotoMode = mode;
  photoTileRun++;
  nextPhotoTile = 0;
  topPhotoLayer = 100;
  draggedPhoto = undefined;
  photoTiles.length = 0;
  letterPopups.replaceChildren();
  letterPopups.hidden = !mode;
  letterPopups.classList.toggle("is-outro", mode === "outro");
  letterPopups.setAttribute("aria-hidden", String(mode !== "outro"));
  outroHint.hidden = mode !== "outro";
  if (!mode) return;

  if (reducedMotion.matches) {
    for (let position = 0; position < tileCount; position++) addPhotoTile();
    return;
  }
  addPhotoTile();
  popupTimer = window.setInterval(addPhotoTile, 180);
}

reducedMotion.addEventListener("change", () => {
  if (activePhotoMode) updatePhotoPopups(activePhotoMode);
});

function raisePhoto(photo) {
  photo.classList.add("is-moved");
  photo.style.zIndex = topPhotoLayer++;
}

function movePhoto(photo, x, y) {
  const { clientWidth: width, clientHeight: height } = letterPopups;
  const left = Math.min(width - 14, Math.max(14, x));
  const top = Math.min(height - 14, Math.max(14, y));
  photo.style.setProperty("--tile-left", left / width * 100 + "%");
  photo.style.setProperty("--tile-top", top / height * 100 + "%");
}

letterPopups.addEventListener("pointerdown", event => {
  const photo = event.target.closest(".photo-tile");
  if (activePhotoMode !== "outro" || !photo || event.button !== 0 || draggedPhoto) return;
  raisePhoto(photo);
  photo.classList.add("is-dragging");
  photo.setPointerCapture(event.pointerId);
  draggedPhoto = {
    photo, pointerId: event.pointerId,
    x: photo.offsetLeft - event.clientX,
    y: photo.offsetTop - event.clientY,
  };
});

letterPopups.addEventListener("pointermove", event => {
  if (draggedPhoto?.pointerId !== event.pointerId) return;
  movePhoto(draggedPhoto.photo, event.clientX + draggedPhoto.x, event.clientY + draggedPhoto.y);
});

letterPopups.addEventListener("lostpointercapture", event => {
  if (draggedPhoto?.pointerId !== event.pointerId) return;
  draggedPhoto.photo.classList.remove("is-dragging");
  draggedPhoto = undefined;
});

const photoArrowOffsets = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
letterPopups.addEventListener("keydown", event => {
  const photo = event.target.closest(".photo-tile");
  const offset = photoArrowOffsets[event.key];
  if (activePhotoMode !== "outro" || !photo || !offset) return;
  event.preventDefault();
  raisePhoto(photo);
  movePhoto(photo, photo.offsetLeft + offset[0], photo.offsetTop + offset[1]);
});

const openLetter = document.querySelector("#open-letter");
const letter = document.querySelector("#letter");
const letterMessage = document.querySelector("#letter-message");
const letterLines = document.querySelector(".letter-lines");
const nextLetter = document.querySelector("#next-letter");
const [letterBody, letterSignature] = [...letterMessage.children].map(part => Array.from(part.textContent.trim()));
const letterLength = letterBody.length + letterSignature.length;
const typedLetter = document.createElement("div");
typedLetter.className = "typed-letter";
typedLetter.setAttribute("aria-hidden", "true");
typedLetter.hidden = true;
letterMessage.after(typedLetter);

let openingTimer;
let cancelLetterTyping;
let cancelCardTyping;
let activeCard;

for (const line of document.querySelectorAll("[data-type]")) {
  const original = document.createElement("span");
  original.className = "type-original";
  original.append(...line.childNodes);
  const typed = document.createElement("span");
  typed.className = "type-live";
  typed.setAttribute("aria-hidden", "true");
  typed.hidden = true;
  line.classList.add("typing-line");
  line.replaceChildren(original, typed);
}

function typeCharacters(characters, write, finish) {
  let timer;
  let count = 0;

  function tick() {
    const character = characters[count++];
    write(character);
    if (count === characters.length) {
      finish();
      return;
    }
    const pause = /[.!?…]/.test(character) ? 175 : /[,\n]/.test(character) ? 100 : 0;
    timer = window.setTimeout(tick, 19 + Math.random() * 23 + pause);
  }

  if (characters.length) timer = window.setTimeout(tick, 90);
  else finish();
  return () => window.clearTimeout(timer);
}

function showOriginalLine(line) {
  line.classList.remove("is-typing");
  const typed = line.querySelector(".type-live");
  typed.classList.remove("is-active");
  typed.hidden = true;
}

function stopCardTyping() {
  cancelCardTyping?.();
  activeCard?.querySelectorAll("[data-type]").forEach(showOriginalLine);
  activeCard = undefined;
}

function startCardTyping(card) {
  if (reducedMotion.matches) return;
  activeCard = card;
  const lines = [...card.querySelectorAll("[data-type]")];
  const text = lines.map(line => Array.from(line.querySelector(".type-original").innerText.trim()));
  for (const line of lines) {
    line.classList.add("is-typing");
    const typed = line.querySelector(".type-live");
    typed.textContent = "";
    typed.hidden = false;
  }

  function typeLine(index) {
    const line = lines[index];
    const typed = line.querySelector(".type-live");
    typed.classList.add("is-active");
    cancelCardTyping = typeCharacters(text[index], character => {
      typed.textContent += character;
    }, () => {
      showOriginalLine(line);
      if (index + 1 < lines.length) typeLine(index + 1);
    });
  }

  typeLine(0);
}

function completeTyping() {
  cancelLetterTyping?.();
  letter.classList.remove("is-typing");
  letterLines.style.removeProperty("min-height");
  typedLetter.hidden = true;
  nextLetter.disabled = false;
}

function stopLetterAnimation() {
  window.clearTimeout(openingTimer);
  if (letter.hidden) {
    openLetter.classList.remove("is-opening");
    openLetter.disabled = false;
  } else {
    openLetter.hidden = true;
    letter.classList.remove("is-emerging");
    completeTyping();
  }
}

function resetLetter() {
  stopLetterAnimation();
  letter.hidden = true;
  openLetter.hidden = false;
  openLetter.disabled = false;
  openLetter.classList.remove("is-opening");
}

function revealLetter() {
  letter.hidden = false;
  letterLines.scrollTop = 0;
  if (reducedMotion.matches) finishReveal();
  else letter.classList.add("is-emerging");
}

function finishReveal() {
  letter.classList.remove("is-emerging");
  openLetter.hidden = true;
  letterLines.focus({ preventScroll: true });
  if (reducedMotion.matches) return;

  letterLines.style.minHeight = letterLines.clientHeight + "px";
  letter.classList.add("is-typing");
  nextLetter.disabled = true;
  typedLetter.hidden = false;
  const body = document.createElement("p");
  const signature = document.createElement("p");
  signature.className = "letter-signature";
  const bodyText = body.appendChild(document.createTextNode(""));
  const signatureText = signature.appendChild(document.createTextNode(""));
  typedLetter.replaceChildren(body);
  const startedAt = performance.now();
  const bodyDuration = Math.min(8100, letterBody.length * 24);
  const signatureDuration = Math.min(450, letterSignature.length * 24);
  let count = 0;
  let lastUpdate = 0;
  let typingFrame;

  function renderLetter(now) {
    const elapsed = Math.max(0, now - startedAt);
    const finished = elapsed >= bodyDuration + signatureDuration;
    if (now - lastUpdate >= 32 || finished) {
      const nextCount = elapsed < bodyDuration
        ? Math.floor(elapsed / bodyDuration * letterBody.length)
        : Math.min(letterLength, letterBody.length + Math.floor((elapsed - bodyDuration) / signatureDuration * letterSignature.length));
      if (count < letterBody.length) bodyText.appendData(letterBody.slice(count, nextCount).join(""));
      if (nextCount > letterBody.length) {
        if (!signature.parentElement) typedLetter.append(signature);
        signatureText.appendData(letterSignature.slice(Math.max(0, count - letterBody.length), nextCount - letterBody.length).join(""));
      }
      count = nextCount;
      lastUpdate = now;
    }
    if (finished) completeTyping();
    else typingFrame = requestAnimationFrame(renderLetter);
  }

  typingFrame = requestAnimationFrame(renderLetter);
  cancelLetterTyping = () => cancelAnimationFrame(typingFrame);
}

letter.addEventListener("animationend", event => {
  if (event.target === letter && event.animationName === "letter-emerge") finishReveal();
});

openLetter.addEventListener("click", () => {
  if (reducedMotion.matches) {
    revealLetter();
    return;
  }
  sparkleFrom(openLetter);
  openLetter.disabled = true;
  openLetter.classList.add("is-opening");
  openingTimer = window.setTimeout(revealLetter, 175);
});

reducedMotion.addEventListener("change", () => {
  if (!reducedMotion.matches) return;
  stopCardTyping();
  if (letter.classList.contains("is-emerging")) {
    finishReveal();
  } else if (openLetter.classList.contains("is-opening") && !openLetter.hidden) {
    window.clearTimeout(openingTimer);
    revealLetter();
  } else if (!letter.hidden) {
    completeTyping();
  }
});

let burstStart = null;
let tapBurst = null;
let frame = 0;
let canvasSize;

const ambientSparks = Array.from({ length: 26 }, (_, index) => ({
  x: ((index * 37 + 11) % 101) / 101,
  y: ((index * 61 + 9) % 103) / 103,
  phase: index * 2.4,
  size: 1 + index % 4 * .34,
}));

function sparkleFrom(button) {
  if (!canvasSize || reducedMotion.matches) return;
  const bounds = canvas.getBoundingClientRect();
  const target = button.getBoundingClientRect();
  tapBurst = {
    x: target.left + target.width / 2 - bounds.left,
    y: target.top + target.height / 2 - bounds.top,
    start: performance.now(),
  };
}

function burst(x, y, radius, rotation, opacity, color) {
  context.strokeStyle = color;
  context.fillStyle = color;
  context.globalAlpha = opacity;
  for (let ray = 0; ray < 13; ray++) {
    const angle = ray / 13 * Math.PI * 2 + rotation;
    const length = radius * (0.72 + (ray % 4) / 11);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    context.lineWidth = Math.max(0.8, radius / 66);
    context.beginPath();
    context.moveTo(x + dx * radius * .16, y + dy * radius * .16);
    context.lineTo(x + dx * length, y + dy * length);
    context.stroke();
    context.beginPath();
    context.arc(x + dx * length * 1.12, y + dy * length * 1.12, context.lineWidth, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawSparks(width, height, time) {
  context.fillStyle = "#ffe9af";
  for (const spark of ambientSparks) {
    const glow = Math.sin(time * 2.4 + spark.phase) * .5 + .5;
    const x = spark.x * width + Math.sin(time + spark.phase) * 5;
    const y = spark.y * height + Math.cos(time * .7 + spark.phase) * 8;
    context.globalAlpha = .12 + glow * .56;
    context.fillRect(x - spark.size * 1.8, y - .5, spark.size * 3.6, 1);
    context.fillRect(x - .5, y - spark.size * 1.8, 1, spark.size * 3.6);
  }
  context.globalAlpha = 1;
}

function draw(now) {
  const { width, height } = canvasSize;
  const time = reducedMotion.matches ? 0 : now / 1000;
  context.clearRect(0, 0, width, height);
  drawSparks(width, height, time);
  const shimmer = Math.sin(time * 2);
  burst(width * .22, height - width * .39, width * (.12 + shimmer * .012), .22, .75 + shimmer * .15, "#ffd383");
  burst(width * .98, height - width * .25, width * (.12 - shimmer * .01), .12, .75 - shimmer * .13, "#ffcf72");
  burst(width * .44, height + width * .046, width * (.4 + shimmer * .024), .05, .82 + shimmer * .12, "#ffb649");
  burst(width * .69, height - width * .46, width * .027, .35, .48, "#c4dfb4");

  if (tapBurst) {
    const progress = Math.max(0, (now - tapBurst.start) / 620);
    if (progress >= 1) tapBurst = null;
    else burst(tapBurst.x, tapBurst.y, width * (.12 + progress * .33), .24, (1 - progress) * .85, "#ffe29a");
  }
  if (burstStart !== null) {
    const progress = Math.max(0, (now - burstStart) / 2100);
    if (progress >= 1) burstStart = null;
    else {
      const size = width * (.05 + progress ** .65 * .28);
      burst(width * .2, height * .23, size, .11, 1 - progress, "#ffcc6c");
      burst(width * .83, height * .3, size * .85, .29, 1 - progress, "#fcf2ce");
      burst(width * .52, height * .12, size * .68, .44, 1 - progress, "#ffc5c9");
    }
  }
  if (!reducedMotion.matches && activePhotoMode !== "letter") frame = requestAnimationFrame(draw);
}

function refreshFireworks() {
  cancelAnimationFrame(frame);
  if (reducedMotion.matches) {
    tapBurst = null;
    burstStart = null;
  }
  draw(performance.now());
}

if (context) {
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvasSize = { width, height };
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    refreshFireworks();
  }).observe(canvas);
  reducedMotion.addEventListener("change", () => {
    if (canvasSize) refreshFireworks();
  });
}

function launchFireworks() {
  if (!canvasSize || reducedMotion.matches) return;
  burstStart = performance.now();
}
