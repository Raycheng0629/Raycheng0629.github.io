const $ = (s) => document.querySelector(s);
const lang = $(".language"),
  menu = $("#menu"),
  nav = $("nav");
function languageLink() {
  lang.hash = location.hash;
}
languageLink();
addEventListener("hashchange", languageLink);
try {
  if (localStorage.locale === lang.pathname.startsWith("/zh-TW/").toString())
    location.replace(lang.href);
  lang.onclick = () => {
    localStorage.locale = lang.pathname.startsWith("/zh-TW/").toString();
  };
} catch {}
function toggle(on) {
  menu.setAttribute("aria-expanded", on);
  nav.classList.toggle("open", on);
}
menu.onclick = () => toggle(!nav.classList.contains("open"));
nav.onclick = () => toggle(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});
const dialog = $("dialog");
document.querySelectorAll(".photo").forEach(
  (b) =>
    (b.onclick = () => {
      const im = b.querySelector("img");
      $("dialog img").src = im.src;
      $("dialog img").alt = im.alt;
      $("dialog p").textContent = b.textContent + " " + b.dataset.story;
      dialog.showModal();
    }),
);
dialog.onclick = (e) => {
  if (e.target === dialog || e.target.closest("button")) dialog.close();
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia("(max-width:720px)");
const doc = document.documentElement;
addEventListener("keydown", () => doc.classList.add("keyboard"), true);
addEventListener("pointerdown", () => doc.classList.remove("keyboard"), true);
const zh = doc.lang === "zh-TW";
lang.setAttribute(
  "aria-label",
  zh ? "切換為英文" : "Switch to Traditional Chinese",
);
lang.hreflang = zh ? "en" : "zh-TW";
const limited =
  navigator.connection?.saveData ||
  navigator.hardwareConcurrency <= 2 ||
  navigator.deviceMemory <= 2;
const canvas = $(".art canvas");
if (canvas) {
  const art = canvas.parentElement;

  const ctx = canvas.getContext("2d");
  const { sin, cos, exp } = Math;
  let w = 0,
    h = 0,
    time = 0,
    last = 0,
    bands = [];
  let px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    hover = 0,
    power = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (last && elapsed < (limited ? 48 : mobile.matches ? 31 : 21)) return;
    const dt = last ? Math.min(0.065, elapsed / 1000) : 0;
    last = now;
    time += dt;
    const follow = 1 - exp(-dt * 15);
    px += (tx - px) * follow;
    py += (ty - py) * follow;
    power += (hover - power) * (1 - exp(-dt * (hover ? 11 : 5)));
    draw();
  }
  function draw() {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const radius = Math.min(w * 0.29, 175),
      t = time;
    for (const [band, { rows, color }] of bands.entries()) {
      ctx.fillStyle = ctx.strokeStyle = color;
      for (const { v, phase, speed, points, line } of rows) {
        // Each streamline advances independently on the deforming surface.
        const offset = (speed * t) % 1;
        const bend = 0.38 * sin(t * 0.96 + v * 2 + band);
        const base = 316 + (v - 0.5) * 104 + (band - 1) * 52;
        if (line) ctx.beginPath();
        for (const point of points) {
          const u = (point.start + offset) % 1;
          let x = w * u;
          let y =
            ((base +
              (54 + 105 * u) * sin(6.8 * u + phase - 2.42 + bend) +
              65 *
                sin(10 * u - phase * 0.7 + 0.6 - 0.58 * sin(t * 1.1 + 4 * u)) +
              27 * cos(14 * u + v * 2.1 + band * 0.4 - t * 1.28) +
              19 * sin(9 * u - t * 1.8 + phase)) *
              h) /
            600;
          // Compact falloff leaves the rest of the sheet undisturbed.
          const dx = x - px,
            dy = y - py;
          const q =
            power *
            Math.max(0, 1 - (dx * dx + dy * dy) / (radius * radius)) ** 2;
          x += q * dx * 0.62;
          y +=
            q *
            (dy * 0.64 +
              radius * (0.15 * sin((6 * dx) / radius - 3 * t + phase) - 0.19));
          if (line) {
            if (point.start === 0 || u < 1 / points.length) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          const pulse = Math.max(0, cos(u * 12 - t * 2.5 + phase)) ** 6;
          const size = point.size * (1 + 0.28 * pulse + 0.7 * q);
          ctx.globalAlpha = Math.min(
            1,
            point.alpha * (1 + 0.55 * pulse) + 0.6 * q,
          );
          ctx.fillRect(x - size / 2, y + point.dust - size / 2, size, size);
        }
        if (line) {
          ctx.globalAlpha = 0.23;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }
  }
  const control = $("#waveControl");
  let paused = false,
    visible =
      art.getBoundingClientRect().bottom > 82 &&
      art.getBoundingClientRect().top < innerHeight,
    frame = 0;
  function syncWave() {
    const fixed = reduced.matches;
    doc.classList.toggle("quiet", limited || fixed || paused);
    const run =
      visible && !document.hidden && !fixed && !paused && !dialog.open;
    control.hidden = fixed;
    control.setAttribute(
      "aria-label",
      paused
        ? zh
          ? "播放粒子動畫"
          : "Play particle animation"
        : zh
          ? "暫停粒子動畫"
          : "Pause particle animation",
    );
    control.title = control.getAttribute("aria-label");
    control.classList.toggle("paused", paused);
    art.classList.toggle("flowing", run);
    art.classList.toggle("still", fixed);

    if (run && !frame) frame = requestAnimationFrame(tick);
    if (!run) {
      cancelAnimationFrame(frame);
      frame = last = hover = 0;
    }
  }
  function resetPointer() {
    hover = 0;
  }
  control.onclick = () => {
    paused = !paused;
    syncWave();
  };
  art.onpointermove = (e) => {
    if (!art.classList.contains("flowing")) return;

    tx = e.offsetX;
    ty = e.offsetY;
    if (power < 0.01) {
      px = tx;
      py = ty;
    }
    hover = 1;
  };
  art.onpointerdown = art.onpointermove;
  art.onpointercancel = resetPointer;
  art.onpointerup = (e) => {
    if (e.pointerType !== "mouse") resetPointer();
  };
  art.onpointerleave = resetPointer;
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio > 0;
      syncWave();
    },
    { rootMargin: "-82px 0px 0px 0px", threshold: 0.001 },
  ).observe(art);
  new MutationObserver(syncWave).observe(dialog, {
    attributes: true,
    attributeFilter: ["open"],
  });
  document.addEventListener("visibilitychange", syncWave);
  for (const query of [reduced, mobile])
    query.addEventListener("change", syncWave);
  syncWave();
  new ResizeObserver(() => {
    w = art.clientWidth;
    h = art.clientHeight;
    if (!w || !h) return;
    const d = Math.min(limited ? 1 : 1.5, devicePixelRatio);
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.scale(d, d);
    ctx.globalCompositeOperation = "lighter";
    let seed = 27;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const small = limited || mobile.matches;
    const count = small ? 20 : 39,
      columns = Math.min(small ? 78 : 155, Math.ceil(w / 5));
    bands = [
      ["#254674", "#4d8fff", "#5186f6"],
      ["#3462c2", "#58e5e1", "#488dff"],
      ["#2582dd", "#91d5ff", "#3766fc"],
    ].map((colors, band) => {
      const color = ctx.createLinearGradient(0, 0, w, h / 3);
      colors.forEach((c, i) => color.addColorStop(i / 2, c));
      const rows = Array.from({ length: count }, (_, j) => {
        const v = j / (count - 1),
          phase = v * 1.52 + band * 0.98;
        const points = Array.from({ length: columns }, (_, i) => {
          const dust = random() ** 8;
          return {
            start: i / columns,
            dust: (random() - 0.5) * (1 + dust * h * 0.16),
            size: (0.85 + random() * 1.25) * (small ? 0.78 : 1),
            alpha: (0.24 + 0.54 * random()) * (1 - 0.6 * dust),
          };
        });
        return {
          v,
          phase,
          points,
          line: j % 5 === 0,
          speed: 0.048 + 0.026 * v + 0.012 * band + 0.007 * sin(phase * 4),
        };
      });
      return { rows, color };
    });
    draw();
  }).observe(art);
}

// Cache section positions when the layout changes. Scrolling only reads the scroll offset.
const links = [...nav.querySelectorAll("a")];
const indicator = document.createElement("span");
indicator.className = "navLine";
indicator.setAttribute("aria-hidden", "true");
nav.append(indicator);
let selected,
  positions = [],
  bottom = 0,
  scheduled = false;
function select(a, force = false) {
  if (!a || (!force && a === selected)) return;
  if (selected) {
    selected.classList.remove("active");
    selected.removeAttribute("aria-current");
  }
  selected = a;
  a.classList.add("active");
  a.setAttribute("aria-current", "location");
  indicator.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth})`;
  indicator.hidden = false;
}
function track() {
  scheduled = false;
  if (!positions.length) return;
  const y = scrollY + Math.min(160, innerHeight * 0.28);
  select(
    scrollY >= bottom - 2
      ? links.at(-1)
      : positions.findLast((v) => v.top <= y)?.link || links[0],
  );
}
function measure() {
  if ($("#about")) {
    positions = links.map((link) => ({
      link,
      top: $(link.hash || "#about").getBoundingClientRect().top + scrollY,
    }));
    bottom = doc.scrollHeight - innerHeight;
    track();
  } else {
    if (location.pathname.endsWith("/resume/")) {
      indicator.style.display = "none";
      $(".resume").setAttribute("aria-current", "page");
      return;
    }
    const group = location.pathname.includes("/experience/")
      ? "#experience"
      : location.pathname.includes("/research/")
        ? "#research"
        : "#work";
    select(links.find((a) => a.hash === group));
  }
  select(selected, true);
}
measure();
new ResizeObserver(measure).observe(document.body);
new ResizeObserver(measure).observe(nav);
document.fonts.ready.then(measure);
addEventListener(
  "scroll",
  () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(track);
    }
  },
  { passive: true },
);
addEventListener("pageshow", measure);
if ($(".pcTop,.caseGo")) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".pcTop,.caseGo,.stageVisual");
    if (
      !a ||
      e.detail === 0 ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      doc.classList.contains("quiet") ||
      reduced.matches
    )
      return;
    try {
      sessionStorage.projectEntry = JSON.stringify([a.pathname, Date.now()]);
    } catch {}
  });
}
try {
  const [path, when] = JSON.parse(sessionStorage.projectEntry || "[]");
  sessionStorage.removeItem("projectEntry");
  if (
    path === location.pathname &&
    Date.now() - when < 3500 &&
    !reduced.matches
  )
    $("main .detail")?.classList.add("arriving");
} catch {}

if ($("#search")) {
  const input = $("#search"),
    filter = $("#filter"),
    out = $("output");
  const params = new URLSearchParams(location.search);
  input.value = params.get("q") || "";
  filter.value = params.get("category") || "";
  function update() {
    let count = 0;
    for (const card of document.querySelectorAll(".pc")) {
      const match =
        (!filter.value || card.dataset.cat === filter.value) &&
        (card.dataset.key + " " + card.textContent)
          .toLowerCase()
          .includes(input.value.trim().toLowerCase());
      card.hidden = !match;
      if (match) count++;
    }
    out.textContent =
      document.documentElement.lang === "en"
        ? count + " projects"
        : count + " 項作品";
    const q = new URLSearchParams();
    if (input.value) q.set("q", input.value);
    if (filter.value) q.set("category", filter.value);
    lang.search = q.toString();
    history.replaceState(null, "", location.pathname + lang.search);
  }
  input.oninput = filter.onchange = update;
  update();
}

const scenes = document.querySelectorAll(".stage");
if (scenes.length) {
  const reveal = new IntersectionObserver(
    (items) => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        reveal.unobserve(item.target);
        if (
          !reduced.matches &&
          !limited &&
          !doc.classList.contains("quiet") &&
          !doc.classList.contains("keyboard")
        ) {
          item.target.classList.add("seen");
          setTimeout(() => item.target.classList.remove("seen"), 480);
        }
      }
    },
    { threshold: 0.09 },
  );
  scenes.forEach((s) => reveal.observe(s));
}
