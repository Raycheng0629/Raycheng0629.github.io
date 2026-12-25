import { getDocument, GlobalWorkerOptions } from "/pdf.js";
GlobalWorkerOptions.workerSrc = "/pdf-worker.js";
const find = (s) => document.querySelector(s);
const sheet = find("#paper"),
  status = find("#pdfStatus"),
  area = find("#reader");
const zh = document.documentElement.lang === "zh-TW";
let page,
  serial = 0,
  zoom = 1,
  paint = 0;
async function draw() {
  if (!page) return;
  const token = ++paint;
  const original = page.getViewport({ scale: 1 });
  const width = area.clientWidth * zoom;
  const scale =
    Math.min(3200, width * Math.max(2, devicePixelRatio)) / original.width;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport })
    .promise;
  if (token !== paint) return;
  const ann = await page.getAnnotations();
  if (token !== paint) return;
  const nodes = [canvas];
  for (const link of ann) {
    if (!link.url || !/^(https?:|mailto:)/i.test(link.url)) continue;
    const [x, y, u, v] = viewport.convertToViewportRectangle(link.rect);
    const a = document.createElement("a");
    a.href = link.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.setAttribute("aria-label", link.url);
    Object.assign(a.style, {
      left: (Math.min(x, u) * 100) / viewport.width + "%",
      top: (Math.min(y, v) * 100) / viewport.height + "%",
      width: (Math.abs(u - x) * 100) / viewport.width + "%",
      height: (Math.abs(v - y) * 100) / viewport.height + "%",
    });
    nodes.push(a);
  }
  sheet.style.aspectRatio = original.width + "/" + original.height;
  sheet.replaceChildren(...nodes);
  status.textContent = "";
}
function fail() {
  status.textContent = zh
    ? "預覽未載入，請使用新分頁開啟 PDF。"
    : "Open the PDF in a new tab to view it.";
}
async function load(btn) {
  const id = ++serial;
  ++paint;
  page = null;
  sheet.replaceChildren();
  for (const el of document.querySelectorAll("[data-pdf]"))
    el.setAttribute("aria-pressed", el === btn);
  const url = btn.dataset.pdf;
  find("#pdfOpen").href = find("#pdfSave").href = url;
  find("#pdfSave").download = "Bo-Ren-Cheng-" + url.slice(1);
  sheet.setAttribute("aria-label", btn.textContent);
  status.textContent = zh ? "正在載入 PDF…" : "Loading PDF…";
  setZoom(1);
  try {
    const doc = await getDocument({ url, isEvalSupported: false }).promise;
    const first = await doc.getPage(1);
    if (id !== serial) return;
    page = first;
    await draw();
  } catch {
    if (id === serial) fail();
  }
}
function setZoom(n) {
  zoom = n;
  sheet.style.width = zoom * 100 + "%";
  find("#zoomOut").disabled = n <= 1;
  find("#zoomIn").disabled = n >= 3;
  find("#zoomValue").textContent = Math.round(n * 100) + "%";
  area.scrollTo(0, 0);
  draw().catch(fail);
}
find("#zoomOut").onclick = () => setZoom(zoom - 0.5);
find("#zoomIn").onclick = () => setZoom(zoom + 0.5);
for (const b of document.querySelectorAll("[data-pdf]"))
  b.onclick = () => {
    if (b.getAttribute("aria-pressed") !== "true") load(b);
  };
let last = area.clientWidth,
  delay;
new ResizeObserver(() => {
  if (last !== area.clientWidth) {
    last = area.clientWidth;
    clearTimeout(delay);
    delay = setTimeout(() => draw().catch(fail), 120);
  }
}).observe(area);
load(find("[data-pdf][aria-pressed=true]"));

const full = find("#expandPoster");
if (full) {
  const desk = full.closest(".posterDesk");
  function feedback() {
    const active =
      !!document.fullscreenElement || desk.classList.contains("maximized");
    full.setAttribute(
      "aria-label",
      active
        ? zh
          ? "退出全螢幕"
          : "Exit full screen"
        : zh
          ? "全螢幕"
          : "Full screen",
    );
    full.setAttribute("aria-pressed", String(active));
  }
  function fallback() {
    desk.classList.toggle("maximized");
    feedback();
  }
  full.onclick = async () => {
    if (desk.classList.contains("maximized")) return fallback();
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await desk.requestFullscreen();
    } catch {
      fallback();
    }
  };
  document.addEventListener("fullscreenchange", feedback);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && desk.classList.contains("maximized")) fallback();
  });
  sheet.addEventListener("click", (e) => {
    if (e.target.closest("a") || !page) return;
    const r = sheet.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    const offset = e.clientY - area.getBoundingClientRect().top;
    setZoom(zoom >= 3 ? 1 : zoom + 1 > 3 ? 3 : zoom + 1);
    area.scrollTo(
      x * sheet.clientWidth - area.clientWidth / 2,
      y * sheet.clientHeight - offset,
    );
  });
}
