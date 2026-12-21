// Reveal-on-scroll
(() => {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
  );
  els.forEach((el, i) => {
    el.style.transitionDelay = `${(i % 3) * 70}ms`;
    io.observe(el);
  });
})();

// Grid / Index toggle for projects
(() => {
  const tabs = document.querySelectorAll(".view-toggle [data-view]");
  const panels = document.querySelectorAll("[data-panel]");
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      const view = tab.dataset.view;
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      panels.forEach((p) => {
        p.hidden = p.dataset.panel !== view;
        if (!p.hidden) p.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-in"));
      });
    })
  );
})();

// Copy email
(() => {
  document.querySelectorAll("[data-copy]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = "Copied";
        btn.classList.add("is-copied");
        setTimeout(() => {
          btn.textContent = "Copy";
          btn.classList.remove("is-copied");
        }, 1600);
      } catch {
        window.location.href = `mailto:${btn.dataset.copy}`;
      }
    })
  );
})();

// Footer: year + live Columbus time
(() => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
  const clock = document.getElementById("clock");
  if (!clock) return;
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
  const tick = () => (clock.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 15000);
})();

// Tekky tile: scatter "players" on the pitch
(() => {
  const g = document.querySelector(".art--tekky .players");
  if (!g) return;
  const ns = "http://www.w3.org/2000/svg";
  // simple 4-4-2 vs 4-3-3 shapes, mirrored
  const home = [[60,150],[110,80],[110,125],[110,175],[110,220],[160,70],[160,125],[160,175],[160,230],[190,130],[190,170]];
  const away = [[340,150],[290,80],[290,125],[290,175],[290,220],[250,100],[250,150],[250,200],[215,80],[220,150],[215,220]];
  const add = (x, y, r, filled) => {
    const c = document.createElementNS(ns, "circle");
    c.setAttribute("cx", x);
    c.setAttribute("cy", y);
    c.setAttribute("r", r);
    if (filled) c.setAttribute("fill", "#F1EFEC");
    else {
      c.setAttribute("fill", "none");
      c.setAttribute("stroke", "#F1EFEC");
      c.setAttribute("stroke-width", "1.2");
    }
    g.appendChild(c);
  };
  home.forEach(([x, y]) => add(x, y, 4, true));
  away.forEach(([x, y]) => add(x, y, 4, false));
  add(206, 158, 2.5, true); // ball
})();

// Fiber tile: draw a Sylvester-construction Hadamard matrix (16×16)
(() => {
  const canvas = document.querySelector(".hadamard");
  if (!canvas) return;
  const n = 16;
  let H = [[1]];
  while (H.length < n) {
    H = [
      ...H.map((r) => [...r, ...r]),
      ...H.map((r) => [...r, ...r.map((v) => -v)]),
    ];
  }
  const ctx = canvas.getContext("2d");
  const s = canvas.width / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = H[i][j] > 0 ? "#161616" : "#e9e8e3";
      ctx.fillRect(j * s, i * s, s, s);
    }
})();
