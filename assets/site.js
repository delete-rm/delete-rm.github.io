(() => {
const themeStorageKey = "delete-rm-theme";
const themeToggle = document.querySelector("[data-theme-toggle]");
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/*
 * WeChat's WebView can tear a page down and reload it without firing a single
 * page error, so the symptom looks like "the site randomly reloaded". A
 * heartbeat written while the page is alive tells the next load how the
 * previous one ended: a clean navigation, a background kill, or a foreground
 * kill. Without this the cause is unobservable from inside the page.
 */
const sessionKey = "delete-rm-session";
const sessionLogKey = "delete-rm-session-log";
const diagFlagKey = "delete-rm-diag";
const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be unavailable in locked-down WebViews; diagnostics only. */
  }
};
const readFlag = (key) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const writeFlag = (key, value) => {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    /* Ignore unavailable storage. */
  }
};
const markSession = (state) => writeJson(sessionKey, { t: Date.now(), state });

/*
 * The flag survives the very reload we are chasing: a reload drops the query
 * string, so `?diag=1` is persisted instead. `?diag=0` turns it back off.
 * Visitors who never opt in pay nothing - no timer, no storage writes.
 */
const diagParam = new URLSearchParams(location.search).get("diag");
if (diagParam !== null) writeFlag(diagFlagKey, diagParam !== "0" && diagParam !== "off");
const diagnosticsEnabled = readFlag(diagFlagKey);

const previousSession = readJson(sessionKey);
if (
  diagnosticsEnabled &&
  previousSession &&
  previousSession.state !== "exited" &&
  Date.now() - previousSession.t > 20000
) {
  const sessionLog = readJson(sessionLogKey) || [];
  sessionLog.push({ t: previousSession.t, state: previousSession.state });
  writeJson(sessionLogKey, sessionLog.slice(-8));
}

if (diagnosticsEnabled) {
  markSession("active");
  window.setInterval(() => {
    if (document.visibilityState === "visible") markSession("active");
  }, 5000);
  window.addEventListener("pagehide", () => markSession("exited"));
  document.addEventListener("visibilitychange", () => {
    markSession(document.visibilityState === "visible" ? "active" : "hidden");
  });

  const describe = (entry) => {
    const seconds = Math.round((Date.now() - entry.t) / 1000);
    if (entry.state === "exited") return `正常离开 · ${seconds}s 前`;
    if (seconds < 20) return `仍在运行 · ${seconds}s 前`;
    return entry.state === "hidden"
      ? `后台被杀 · ${seconds}s 前`
      : `前台被杀 · ${seconds}s 前`;
  };
  const panel = document.createElement("div");
  panel.setAttribute("role", "status");
  panel.setAttribute("data-session-diag", "");
  panel.style.cssText =
    "position:fixed;left:8px;bottom:8px;z-index:9999;max-width:78vw;padding:8px 10px;" +
    "border-radius:10px;font:11px/1.5 ui-monospace,monospace;white-space:pre-wrap;" +
    "background:rgba(8,16,20,.9);color:#9fe8c8;border:1px solid rgba(159,232,200,.45)";
  const sessionLog = readJson(sessionLogKey) || [];
  panel.textContent =
    `会话诊断 v1\n上次: ${previousSession ? describe(previousSession) : "无记录"}\n` +
    `历史异常: ${sessionLog.length ? sessionLog.map(describe).join("\n        ") : "暂无"}`;
  document.body.append(panel);
}

const syncUnavailableControls = () => {
  document.querySelectorAll("button, input, select, textarea, a[href]").forEach((control) => {
    if (control.dataset.explicitTabindex !== undefined) return;
    const style = window.getComputedStyle(control);
    const rect = control.getBoundingClientRect();
    const unavailable =
      style.display === "none" ||
      style.visibility === "hidden" ||
      rect.width < 1 ||
      rect.height < 1;
    if (unavailable) {
      if (control.dataset.managedHidden !== "true") {
        control.dataset.tabindexOriginal = control.getAttribute("tabindex") ?? "";
        control.dataset.managedHidden = "true";
      }
      control.tabIndex = -1;
      control.setAttribute("aria-hidden", "true");
      return;
    }
    if (control.dataset.managedHidden === "true") {
      const original = control.dataset.tabindexOriginal;
      if (original === "") control.removeAttribute("tabindex");
      else control.setAttribute("tabindex", original);
      delete control.dataset.tabindexOriginal;
      delete control.dataset.managedHidden;
      control.removeAttribute("aria-hidden");
    }
  });
};

const syncThemeControls = () => {
  const dark = root.dataset.theme === "dark";
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", String(dark));
    themeToggle.setAttribute("aria-label", dark ? "切换到浅色主题" : "切换到深色主题");
  }
  if (themeColor) {
    themeColor.setAttribute("content", dark ? "#080a0c" : "#f2eee7");
  }
};

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = nextTheme;
    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch (error) {
      /* The visual choice still applies when storage is unavailable. */
    }
    syncThemeControls();
    window.dispatchEvent(new CustomEvent("delete-rm:theme"));
  });
}

const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const syncSystemTheme = () => {
  if (new URLSearchParams(location.search).has("theme")) return;
  try {
    const savedTheme = localStorage.getItem(themeStorageKey);
    if (savedTheme === "dark" || savedTheme === "light") return;
  } catch (error) {
    /* Fall through when storage is unavailable. */
  }
  const nextTheme = systemTheme.matches ? "dark" : "light";
  if (root.dataset.theme === nextTheme) return;
  root.dataset.theme = nextTheme;
  syncThemeControls();
  window.dispatchEvent(new CustomEvent("delete-rm:theme"));
};

if (typeof systemTheme.addEventListener === "function") {
  systemTheme.addEventListener("change", syncSystemTheme);
}

syncThemeControls();
syncUnavailableControls();
const idleAfterMs = 8000;
let idleTimer = 0;
let idleDeadline = 0;
let isIdle = false;
const setIdle = (nextIdle) => {
  if (isIdle === nextIdle && (root.dataset.idle === "true") === nextIdle) return;
  isIdle = nextIdle;
  if (nextIdle) {
    root.dataset.idle = "true";
  } else {
    delete root.dataset.idle;
  }
  window.dispatchEvent(new CustomEvent("delete-rm:idle", { detail: { idle: nextIdle } }));
};
const checkIdle = () => {
  idleTimer = 0;
  if (document.hidden) return;
  const remaining = idleDeadline - performance.now();
  if (remaining > 16) {
    idleTimer = window.setTimeout(checkIdle, remaining);
    return;
  }
  setIdle(true);
};
const scheduleIdle = () => {
  window.clearTimeout(idleTimer);
  if (document.hidden) return;
  idleDeadline = performance.now() + idleAfterMs;
  idleTimer = window.setTimeout(checkIdle, idleAfterMs);
};
const markPageActive = () => {
  if (document.hidden) return;
  setIdle(false);
  const nextDeadline = performance.now() + idleAfterMs;
  idleDeadline = nextDeadline;
  if (!idleTimer) {
    idleTimer = window.setTimeout(checkIdle, idleAfterMs);
  }
};
["pointerdown", "pointermove", "touchstart", "touchmove", "wheel", "scroll", "keydown", "focusin", "click"].forEach((name) => {
  window.addEventListener(name, markPageActive, { passive: true });
});
const syncPageVisibility = () => {
  root.dataset.pageHidden = String(document.hidden);
  if (document.hidden) {
    window.clearTimeout(idleTimer);
    idleTimer = 0;
    return;
  }
  markPageActive();
};
syncPageVisibility();
scheduleIdle();
document.addEventListener("visibilitychange", syncPageVisibility);
window.addEventListener("resize", () => {
  window.requestAnimationFrame(syncUnavailableControls);
}, { passive: true });
window.addEventListener("load", syncUnavailableControls, { once: true });

const navToggle = document.querySelector("[data-nav-toggle]");
const navLinks = document.querySelector("[data-nav-links]");
const navWrap = document.querySelector("[data-nav-wrap]");

if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const open = navLinks.dataset.open !== "true";
    navLinks.dataset.open = String(open);
    navToggle.setAttribute("aria-expanded", String(open));
  });

  navLinks.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      navLinks.dataset.open = "false";
      navToggle.setAttribute("aria-expanded", "false");
    }
  });
}

if (navWrap) {
  let navFrame = 0;
  let lastScrolled = null;
  let lastPageScroll = -1;
  const scrollDecorNodes = document.querySelectorAll(".glass-world, .hero-stage");
  const syncNav = () => {
    navFrame = 0;
    const scrollY = Math.round(window.scrollY);
    const pageScroll = Math.round(scrollY / 16) * 16;
    if (pageScroll !== lastPageScroll) {
      lastPageScroll = pageScroll;
      scrollDecorNodes.forEach((node) => {
        node.style.setProperty("--page-scroll", String(pageScroll));
      });
    }
    const scrolled = scrollY > 24;
    if (scrolled === lastScrolled) return;
    lastScrolled = scrolled;
    navWrap.dataset.scrolled = String(scrolled);
  };
  syncNav();
  window.addEventListener("scroll", () => {
    if (!navFrame) navFrame = requestAnimationFrame(syncNav);
  }, { passive: true });
}

const clockNodes = document.querySelectorAll("[data-clock]");
if (clockNodes.length) {
  let clockTimer = 0;
  const updateClock = () => {
    const now = new Date();
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(now);
    clockNodes.forEach((node) => {
      node.textContent = time;
    });
  };
  updateClock();
  const startClock = () => {
    if (clockTimer || document.hidden) return;
    clockTimer = window.setInterval(() => {
      if (!document.hidden) updateClock();
    }, 1000);
  };
  const stopClock = () => {
    if (!clockTimer) return;
    window.clearInterval(clockTimer);
    clockTimer = 0;
  };
  startClock();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopClock();
      return;
    }
    updateClock();
    startClock();
  });
  window.addEventListener("delete-rm:idle", (event) => {
    if (event.detail.idle) {
      stopClock();
      return;
    }
    updateClock();
    startClock();
  });
}

const sceneElement = document.querySelector(".scene");
const liquidFieldElement = document.querySelector(".liquid-field");
const ambientElement = document.querySelector(".ambient");
const sceneAssetBase = new URL("./", document.currentScript?.src || document.baseURI);
const sceneProbe = new Image();
sceneProbe.decoding = "async";
sceneProbe.src = new URL("scene.svg", sceneAssetBase).href;
const darkSceneProbe = new Image();
darkSceneProbe.decoding = "async";
darkSceneProbe.src = new URL("scene-dark.svg", sceneAssetBase).href;

const environmentCanvas = document.createElement("canvas");
const environmentContext = environmentCanvas.getContext("2d", { willReadFrequently: true });
let environmentPixels = null;
let environmentWidth = 0;
let environmentHeight = 0;
let environmentScaleX = 1;
let environmentScaleY = 1;
let environmentReady = false;
let environmentPixelsWidth = 0;
let environmentPixelsHeight = 0;
let environmentProbeDirty = true;
const sampleCache = new Map();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const radialPaint = (context, x, y, radius, color) => {
  const gradient = context.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
};

/*
 * One palette drives both the visible light and the canvas the glass samples
 * from. If the two ever disagree the glass refracts a colour that is not on
 * screen, which reads as a tint bug rather than as material.
 */
const chapterLight = [
  { id: "top", a: [140, 208, 222, 0.54], b: [246, 212, 176, 0.38] },
  { id: "story", a: [126, 168, 246, 0.48], b: [150, 214, 236, 0.34] },
  { id: "work", a: [244, 196, 146, 0.52], b: [150, 206, 222, 0.34] },
  { id: "field-notes", a: [178, 158, 236, 0.46], b: [240, 198, 170, 0.34] },
  { id: "process", a: [140, 206, 206, 0.46], b: [244, 200, 160, 0.32] },
  { id: "contact", a: [242, 176, 168, 0.5], b: [240, 206, 150, 0.38] }
];
const chapterLightById = new Map(chapterLight.map((entry) => [entry.id, entry]));
const rgba = (channels) => `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${channels[3]})`;
const chapterLightElement = document.createElement("div");
chapterLightElement.className = "chapter-light";
chapterLightElement.setAttribute("aria-hidden", "true");
const chapterLightLayers = new Map();
chapterLight.forEach((entry) => {
  const layer = document.createElement("i");
  layer.style.background =
    `radial-gradient(70% 60% at 78% 4%, ${rgba(entry.a)}, transparent 72%),` +
    `radial-gradient(64% 56% at 12% 94%, ${rgba(entry.b)}, transparent 74%)`;
  chapterLightElement.append(layer);
  chapterLightLayers.set(entry.id, layer);
});
document.body.append(chapterLightElement);

let activeChapterLight = chapterLight[0];
const setChapterLight = (id) => {
  const next = chapterLightById.get(id);
  if (!next || next === activeChapterLight) return;
  activeChapterLight = next;
  chapterLightLayers.forEach((layer, key) => {
    layer.classList.toggle("is-on", key === id);
  });
  environmentProbeDirty = true;
  scheduleEnvironment(true);
};
chapterLightLayers.get("top").classList.add("is-on");

const chapterTargets = document.querySelectorAll("[data-chapter]");
if (chapterTargets.length && "IntersectionObserver" in window) {
  const chapterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setChapterLight(entry.target.dataset.chapter);
      });
    },
    { rootMargin: "-42% 0px -42% 0px", threshold: 0 }
  );
  chapterTargets.forEach((target) => chapterObserver.observe(target));
}

const drawLightEnvironment = () => {
  const context = environmentContext;
  const width = environmentCanvas.width;
  const height = environmentCanvas.height;
  context.fillStyle = "#f1ece4";
  context.fillRect(0, 0, width, height);

  const sceneSource = root.dataset.theme === "dark" ? darkSceneProbe : sceneProbe;
  if (!sceneSource.complete || !sceneSource.naturalWidth) return;

  const rect = {
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    right: window.innerWidth,
    bottom: window.innerHeight
  };
  const imageRatio = sceneSource.naturalWidth / sceneSource.naturalHeight;
  const boxRatio = rect.width / rect.height;
  let drawWidth = rect.width;
  let drawHeight = rect.height;
  if (imageRatio > boxRatio) {
    drawWidth = rect.height * imageRatio;
  } else {
    drawHeight = rect.width / imageRatio;
  }
  const drawX = rect.left + (rect.width - drawWidth) / 2;
  const drawY = rect.top + (rect.height - drawHeight) / 2;
  context.drawImage(
    sceneSource,
    drawX * environmentScaleX,
    drawY * environmentScaleY,
    drawWidth * environmentScaleX,
    drawHeight * environmentScaleY
  );

  const veil = context.createLinearGradient(0, rect.top * environmentScaleY, 0, rect.bottom * environmentScaleY);
  veil.addColorStop(0, "rgba(255, 255, 255, 0.1)");
  veil.addColorStop(0.34, "rgba(255, 255, 255, 0)");
  veil.addColorStop(1, "rgba(120, 132, 126, 0.12)");
  context.fillStyle = veil;
  context.fillRect(
    rect.left * environmentScaleX,
    rect.top * environmentScaleY,
    rect.width * environmentScaleX,
    rect.height * environmentScaleY
  );

  // Mirror the chapter light so the glass refracts what is actually on screen.
  radialPaint(
    context,
    (rect.left + rect.width * 0.76) * environmentScaleX,
    (rect.top + rect.height * 0.06) * environmentScaleY,
    rect.width * 0.58 * environmentScaleX,
    rgba(activeChapterLight.a)
  );
  radialPaint(
    context,
    (rect.left + rect.width * 0.14) * environmentScaleX,
    (rect.top + rect.height * 0.92) * environmentScaleY,
    rect.width * 0.54 * environmentScaleX,
    rgba(activeChapterLight.b)
  );

  if (liquidFieldElement) {
    const field = liquidFieldElement.getBoundingClientRect();
    radialPaint(
      context,
      (field.left + field.width * 0.8) * environmentScaleX,
      (field.top + field.height * 0.18) * environmentScaleY,
      Math.max(width, height) * 0.42,
      "rgba(255, 255, 255, 0.2)"
    );
    radialPaint(
      context,
      (field.left + field.width * 0.2) * environmentScaleX,
      (field.top + field.height * 0.78) * environmentScaleY,
      Math.max(width, height) * 0.34,
      "rgba(186, 230, 232, 0.14)"
    );
  }
};

const drawDarkEnvironment = () => {
  const context = environmentContext;
  const width = environmentCanvas.width;
  const height = environmentCanvas.height;
  const rect = {
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight
  };
  context.fillStyle = "#080a0c";
  context.fillRect(0, 0, width, height);
  radialPaint(
    context,
    (rect.left + rect.width * 0.72) * environmentScaleX,
    (rect.top + rect.height * 0.1) * environmentScaleY,
    Math.max(width, height) * 0.42,
    "rgba(43, 79, 112, 0.38)"
  );
  radialPaint(
    context,
    (rect.left + rect.width * 0.2) * environmentScaleX,
    (rect.top + rect.height * 0.38) * environmentScaleY,
    Math.max(width, height) * 0.34,
    "rgba(52, 67, 84, 0.24)"
  );
  radialPaint(
    context,
    (rect.left + rect.width * 0.58) * environmentScaleX,
    (rect.top + rect.height * 0.92) * environmentScaleY,
    Math.max(width, height) * 0.3,
    "rgba(41, 72, 64, 0.23)"
  );
  const source = darkSceneProbe.complete && darkSceneProbe.naturalWidth ? darkSceneProbe : null;
  if (source) {
    const rect = {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
      right: window.innerWidth,
      bottom: window.innerHeight
    };
    const imageRatio = source.naturalWidth / source.naturalHeight;
    const boxRatio = rect.width / rect.height;
    let drawWidth = rect.width;
    let drawHeight = rect.height;
    if (imageRatio > boxRatio) {
      drawWidth = rect.height * imageRatio;
    } else {
      drawHeight = rect.width / imageRatio;
    }
    const drawX = rect.left + (rect.width - drawWidth) / 2;
    const drawY = rect.top + (rect.height - drawHeight) / 2;
    context.globalAlpha = 0.74;
    context.drawImage(
      source,
      drawX * environmentScaleX,
      drawY * environmentScaleY,
      drawWidth * environmentScaleX,
      drawHeight * environmentScaleY
    );
    context.globalAlpha = 1;
  }
  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(5, 7, 9, 0.02)");
  shade.addColorStop(1, "rgba(5, 7, 9, 0.42)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
};

const refreshEnvironmentProbe = () => {
  const targetWidth = clamp(Math.round(window.innerWidth * 0.27), 240, 420);
  const targetHeight = Math.max(160, Math.round(targetWidth * window.innerHeight / Math.max(1, window.innerWidth)));
  const sizeChanged =
    environmentCanvas.width !== targetWidth ||
    environmentCanvas.height !== targetHeight;
  if (!environmentProbeDirty && !sizeChanged) return;
  environmentProbeDirty = false;
  if (sizeChanged) {
    environmentCanvas.width = targetWidth;
    environmentCanvas.height = targetHeight;
  }
  sampleCache.clear();
  environmentWidth = targetWidth;
  environmentHeight = targetHeight;
  environmentScaleX = targetWidth / Math.max(1, window.innerWidth);
  environmentScaleY = targetHeight / Math.max(1, window.innerHeight);
  environmentContext.setTransform(1, 0, 0, 1, 0, 0);
  environmentContext.clearRect(0, 0, targetWidth, targetHeight);
  if (root.dataset.theme === "dark") {
    drawDarkEnvironment();
  } else {
    drawLightEnvironment();
  }
  // Re-read on every redraw. Reading only when the buffer was missing or the
  // size changed meant the canvas was repainted but the samples stayed frozen
  // at the first frame, so neither a chapter light nor a theme switch could
  // ever reach the glass.
  environmentPixels = environmentContext.getImageData(0, 0, targetWidth, targetHeight).data;
  environmentPixelsWidth = targetWidth;
  environmentPixelsHeight = targetHeight;
  environmentReady = true;
};

const readEnvironment = (x, y) => {
  if (!environmentReady) return root.dataset.theme === "dark" ? [24, 37, 45] : [235, 239, 236];
  const centerX = Math.round(clamp(x, 0, 1) * (environmentWidth - 1));
  const centerY = Math.round(clamp(y, 0, 1) * (environmentHeight - 1));
  const key = `${centerX},${centerY}`;
  const cached = sampleCache.get(key);
  if (cached) return cached;
  const radius = 2;
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
    const py = clamp(centerY + offsetY, 0, environmentHeight - 1);
    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      const px = clamp(centerX + offsetX, 0, environmentWidth - 1);
      const index = (py * environmentWidth + px) * 4;
      red += environmentPixels[index];
      green += environmentPixels[index + 1];
      blue += environmentPixels[index + 2];
      count += 1;
    }
  }
  const sample = [red / count, green / count, blue / count];
  sampleCache.set(key, sample);
  return sample;
};

const rgbToHsl = (rgb) => {
  const red = rgb[0] / 255;
  const green = rgb[1] / 255;
  const blue = rgb[2] / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue;
  if (max === red) {
    hue = (green - blue) / delta + (green < blue ? 6 : 0);
  } else if (max === green) {
    hue = (blue - red) / delta + 2;
  } else {
    hue = (red - green) / delta + 4;
  }
  return [hue / 6, saturation, lightness];
};

const hslToRgb = (hsl) => {
  const hue = ((hsl[0] % 1) + 1) % 1;
  const saturation = clamp(hsl[1], 0, 1);
  const lightness = clamp(hsl[2], 0, 1);
  if (saturation === 0) {
    const value = Math.round(lightness * 255);
    return [value, value, value];
  }
  const q = lightness < 0.5
    ? lightness * (1 + saturation)
    : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const channel = (offset) => {
    let value = hue + offset;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  return [channel(1 / 3), channel(0), channel(-1 / 3)].map((value) => Math.round(value * 255));
};

const refineEnvironment = (rgb, theme) => {
  const hsl = rgbToHsl(rgb);
  hsl[1] = clamp(hsl[1] * (theme === "dark" ? 1.55 : 1.62) + 0.045, 0, 0.82);
  hsl[2] = theme === "dark"
    ? clamp(hsl[2] * 1.38 + 0.075, 0.2, 0.62)
    : clamp(hsl[2] * 0.94 + 0.012, 0.48, 0.96);
  return hslToRgb(hsl);
};

const splitEnvironment = (rgb, direction, theme) => {
  const hsl = rgbToHsl(rgb);
  const hueShift = theme === "dark" ? 0.04 : 0.06;
  hsl[0] += direction * hueShift;
  hsl[1] = clamp(Math.max(hsl[1] * 2.35, theme === "dark" ? 0.46 : 0.4), 0, 0.96);
  hsl[2] = theme === "dark" ? clamp(hsl[2] * 1.34 + 0.06, 0.2, 0.74) : clamp(hsl[2] + 0.07, 0.6, 0.99);
  return hslToRgb(hsl);
};

const environmentSurfaces = [...document.querySelectorAll(".glass")];
const surfaceRects = new WeakMap();
let surfaceRectsDirty = true;

const invalidateSurfaceRects = () => {
  surfaceRectsDirty = true;
};

const getSurfaceRect = (surface) => {
  if (surfaceRectsDirty || !surfaceRects.has(surface)) {
    surfaceRects.set(surface, surface.getBoundingClientRect());
  }
  return surfaceRects.get(surface);
};

const setSurfaceEnvironment = (surface) => {
  const rect = getSurfaceRect(surface);
  const theme = root.dataset.theme === "dark" ? "dark" : "light";
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const left = rect.left / width;
  const right = rect.right / width;
  const top = rect.top / height;
  const bottom = rect.bottom / height;
  const centerX = (rect.left + rect.width / 2) / width;
  const centerY = (rect.top + rect.height / 2) / height;
  const points = [
    [centerX, top],
    [right, top],
    [right, centerY],
    [right, bottom],
    [centerX, bottom],
    [left, bottom],
    [left, centerY],
    [left, top]
  ];

  const insetX = Math.min(0.03, 24 / width);
  const insetY = Math.min(0.04, 18 / height);
  const center = refineEnvironment(readEnvironment(centerX, centerY), theme);
  const values = {
    local: [],
    red: [],
    blue: [],
    wash: center.join(" ")
  };

  points.forEach(([x, y], index) => {
    const inwardX = centerX + (x - centerX) * (1 - insetX * 8);
    const inwardY = centerY + (y - centerY) * (1 - insetY * 8);
    const base = refineEnvironment(readEnvironment(x, y), theme);
    const inner = refineEnvironment(readEnvironment(inwardX, inwardY), theme);
    const neighbour = points[(index + 1) % points.length];
    const previous = points[(index + points.length - 1) % points.length];
    const redSplit = splitEnvironment(
      refineEnvironment(readEnvironment((inner[0] * 2 + neighbour[0]) / 3, (inner[1] * 2 + neighbour[1]) / 3), theme),
      1,
      theme
    );
    const blueSplit = splitEnvironment(
      refineEnvironment(readEnvironment((inner[0] * 2 + previous[0]) / 3, (inner[1] * 2 + previous[1]) / 3), theme),
      -1,
      theme
    );
    const mixed = base.map((channel, channelIndex) => Math.round(channel * 0.68 + inner[channelIndex] * 0.32));
    values.local.push(mixed.join(" "));
    values.red.push(redSplit.join(" "));
    values.blue.push(blueSplit.join(" "));
  });

  const nextKey = [
    theme,
    Math.round(rect.left),
    Math.round(rect.top),
    Math.round(rect.width),
    Math.round(rect.height),
    ...values.local,
    ...values.red,
    ...values.blue,
    values.wash
  ].join("|");
  if (surface.dataset.envKey === nextKey) return;
  const previousKey = surface.dataset.envKey;
  if (previousKey !== undefined) {
    const previous = previousKey.split("|");
    const offset = 5;
    values.local.forEach((value, index) => {
      if (previous[offset + index] !== value) surface.style.setProperty(`--lg-env-local-${index}`, value);
    });
    values.red.forEach((value, index) => {
      if (previous[offset + 8 + index] !== value) surface.style.setProperty(`--lg-split-red-${index}`, value);
    });
    values.blue.forEach((value, index) => {
      if (previous[offset + 16 + index] !== value) surface.style.setProperty(`--lg-split-blue-${index}`, value);
    });
    if (previous[offset + 24] !== values.wash) surface.style.setProperty("--lg-env-wash", values.wash);
  } else {
    values.local.forEach((value, index) => surface.style.setProperty(`--lg-env-local-${index}`, value));
    values.red.forEach((value, index) => surface.style.setProperty(`--lg-split-red-${index}`, value));
    values.blue.forEach((value, index) => surface.style.setProperty(`--lg-split-blue-${index}`, value));
    surface.style.setProperty("--lg-env-wash", values.wash);
  }
  surface.dataset.envKey = nextKey;
};

let environmentFrame = 0;
let environmentTicking = false;
let environmentDirty = true;
let lastEnvironmentScroll = -Infinity;
let lastScrollActivity = -Infinity;
const viewportMargin = 160;

const isNearViewport = (surface) => {
  const rect = getSurfaceRect(surface);
  return rect.bottom >= -viewportMargin && rect.top <= window.innerHeight + viewportMargin;
};

const syncSurfaceEnvironment = () => {
  environmentFrame = 0;
  environmentTicking = false;
  if (!environmentDirty) return;
  environmentDirty = false;
  surfaceRectsDirty = true;
  refreshEnvironmentProbe();
  environmentSurfaces.forEach((surface) => getSurfaceRect(surface));
  surfaceRectsDirty = false;
  environmentSurfaces.forEach((surface) => {
    if (isNearViewport(surface)) setSurfaceEnvironment(surface);
  });
};

const scheduleEnvironment = (immediate = false) => {
  environmentDirty = true;
  if (environmentTicking) return;
  environmentTicking = true;
  if (immediate) {
    environmentFrame = requestAnimationFrame(syncSurfaceEnvironment);
    return;
  }
  environmentFrame = requestAnimationFrame(() => {
    environmentFrame = requestAnimationFrame(syncSurfaceEnvironment);
  });
};

sceneProbe.addEventListener("load", () => {
  environmentProbeDirty = true;
  scheduleEnvironment(true);
});
sceneProbe.addEventListener("error", () => {
  environmentProbeDirty = true;
  scheduleEnvironment(true);
});
darkSceneProbe.addEventListener("load", () => {
  environmentProbeDirty = true;
  if (root.dataset.theme === "dark") scheduleEnvironment(true);
});
darkSceneProbe.addEventListener("error", () => {
  environmentProbeDirty = true;
  if (root.dataset.theme === "dark") scheduleEnvironment(true);
});
scheduleEnvironment(true);
window.addEventListener("resize", () => {
  invalidateSurfaceRects();
  environmentProbeDirty = true;
  scheduleEnvironment();
});
window.addEventListener("scroll", () => {
  invalidateSurfaceRects();
  const now = performance.now();
  lastScrollActivity = now;
  if (now - lastEnvironmentScroll < 420) return;
  lastEnvironmentScroll = now;
  scheduleEnvironment();
}, { passive: true });
const cancelPendingEnvironment = () => {
  environmentDirty = false;
  environmentTicking = false;
  if (environmentFrame) cancelAnimationFrame(environmentFrame);
  environmentFrame = 0;
};
window.addEventListener("pagehide", cancelPendingEnvironment, { once: true });
window.addEventListener("delete-rm:theme", () => {
  environmentProbeDirty = true;
  scheduleEnvironment(true);
});
window.addEventListener("delete-rm:idle", (event) => {
  if (event.detail.idle) {
    cancelPendingEnvironment();
    return;
  }
  invalidateSurfaceRects();
  environmentProbeDirty = true;
  scheduleEnvironment(true);
});

const glassSurfaces = document.querySelectorAll(".glass");
glassSurfaces.forEach((surface) => {
  if (!surface.querySelector(":scope > .lg-refraction")) {
    const refraction = document.createElement("span");
    refraction.className = "lg-refraction";
    refraction.setAttribute("aria-hidden", "true");
    surface.prepend(refraction);
  }
  let pointerFrame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let hoverTimer = 0;
  surface.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || document.hidden) return;
    window.clearTimeout(hoverTimer);
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      const rect = getSurfaceRect(surface);
      const x = Math.min(1, Math.max(0, (pointerX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (pointerY - rect.top) / rect.height));
      surface.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      surface.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      surface.style.setProperty("--lg-local-x", `${(x * 100).toFixed(1)}%`);
      surface.style.setProperty("--lg-local-y", `${(y * 100).toFixed(1)}%`);
      surface.style.setProperty("--lg-pointer-near", "1");
      surface.style.setProperty("--lg-parallax-x", ((x - 0.5) * 1.4).toFixed(2));
      surface.style.setProperty("--lg-parallax-y", ((y - 0.5) * 1.1).toFixed(2));
      if (!reducedMotion.matches) {
        surface.style.setProperty("--lg-tilt-x", `${((x - 0.5) * 2.6).toFixed(2)}deg`);
        surface.style.setProperty("--lg-tilt-y", `${((y - 0.5) * 2.2).toFixed(2)}deg`);
      }
      surface.classList.add("is-tracking");
      hoverTimer = window.setTimeout(() => {
        surface.classList.remove("is-tracking");
      }, 1400);
    });
  }, { passive: true });

  surface.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    surface.classList.add("is-pressed");
  });

  surface.addEventListener("pointerleave", () => {
    window.clearTimeout(hoverTimer);
    if (pointerFrame) {
      cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
    }
    surface.style.setProperty("--lg-local-x", "50%");
    surface.style.setProperty("--lg-local-y", "16%");
    surface.style.setProperty("--lg-pointer-near", "0");
    surface.style.setProperty("--lg-parallax-x", "0");
    surface.style.setProperty("--lg-parallax-y", "0");
    surface.style.setProperty("--lg-tilt-x", "0deg");
    surface.style.setProperty("--lg-tilt-y", "0deg");
    surface.classList.remove("is-tracking", "is-pressed");
  });

  surface.addEventListener("pointerup", () => {
    surface.classList.remove("is-pressed");
  });

  surface.addEventListener("pointercancel", () => {
    surface.classList.remove("is-pressed");
  });
});

let ambientFrame = 0;
window.addEventListener("pointermove", (event) => {
  if (ambientFrame || reducedMotion.matches || document.hidden || event.pointerType === "touch") return;
  ambientFrame = requestAnimationFrame(() => {
    ambientFrame = 0;
    const x = event.clientX / Math.max(1, window.innerWidth);
    const y = event.clientY / Math.max(1, window.innerHeight);
    root.style.setProperty("--lg-cursor-x-px", `${((x - 0.5) * 44).toFixed(2)}px`);
    root.style.setProperty("--lg-cursor-y-px", `${((y - 0.5) * 32).toFixed(2)}px`);
  });
}, { passive: true });

const revealItems = document.querySelectorAll(".reveal");
if (revealItems.length) {
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const item = entry.target;
          const delay = Number(item.dataset.revealDelay || 0);
          if (delay > 0 && !item.classList.contains("is-visible")) {
            item.style.setProperty("--reveal-delay", `${delay}ms`);
          }
          item.classList.add("is-visible");
          revealObserver.unobserve(item);
        });
      },
      { threshold: 0.02, rootMargin: "0px 0px -8% 0px" }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }
}

const renderSections = document.querySelectorAll(".deferred-section, .story");
if (renderSections.length && "IntersectionObserver" in window) {
  const renderObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle("is-rendered", entry.isIntersecting);
      });
    },
    { rootMargin: "180px 0px 180px 0px" }
  );
  renderSections.forEach((section) => renderObserver.observe(section));
} else {
  renderSections.forEach((section) => section.classList.add("is-rendered"));
}

const story = document.querySelector("[data-story]");
if (story) {
  const sceneRoot = story.closest(".story") || story;
  const sticky = story.querySelector(".story-sticky");
  const chapters = [...story.querySelectorAll("[data-story-chapter]")];
  const panes = [...story.querySelectorAll("[data-story-pane]")];
  const progressBar = story.querySelector("[data-story-progress]");
  const progressCount = story.querySelector("[data-story-count]");
  const appNode = story.querySelector("[data-story-app]");
  const footNode = story.querySelector("[data-story-foot]");
  const linkNode = story.querySelector("[data-story-link]");
  const linkLabelNode = story.querySelector("[data-story-link-label]");
  const stageNode = story.querySelector("[data-story-stage]");
  const sceneNode = story.querySelector("[data-story-scene]");
  const kickerNode = story.querySelector("[data-story-kicker]");
  const captionIndexNode = story.querySelector("[data-story-caption-index]");
  const captionNode = story.querySelector("[data-story-caption]");
  const mobileCopyNode = story.querySelector("[data-story-mobile-copy]");
  const storyMeta = [
    { app: "wechat-macos-bot", foot: "3 个演示 · 浏览器端", href: "./lab/wechat.html", label: "打开微信机器人", kicker: "01 · 图像理解", scene: "场景 01 · 图像理解", caption: "图像识别 · 本地记忆", copy: "图片、表情、语音不是噪声。微信机器人在本机完成理解，把杂乱输入变成一条有上下文的回复。" },
    { app: "ios-locator", foot: "本地会话 · DVT", href: "./lab/locator.html", label: "打开 iOS 定位", kicker: "02 · 定位与回放", scene: "场景 02 · 定位与回放", caption: "路线 · DVT 会话", copy: "地图选点、一键传送、按真实配速回放路线。每次建立新会话，界面诚实地显示状态与边界。" },
    { app: "ncmdump-gui", foot: "NCM → MP3 · FLAC", href: "./lab/ncmdump.html", label: "打开 ncmdump GUI", kicker: "03 · 音频转换", scene: "场景 03 · 音频转换", caption: "队列 · 失败可恢复", copy: "拖入、排队、转换、重试。只有目标音频真的出现，才允许删源；每一步都留在本地。" }
  ];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopStory = window.matchMedia("(min-width: 901px)");
  let stickyOffset = 0;
  let storyDistance = 1;
  let storyTop = 0;
  const supportsScrollTimeline =
    typeof CSS !== "undefined" &&
    CSS.supports("animation-timeline: view()");
  const measureStory = () => {
    stickyOffset = parseFloat(getComputedStyle(sticky).top) || 0;
    storyDistance = Math.max(1, story.offsetHeight - window.innerHeight);
    storyTop = story.getBoundingClientRect().top + window.scrollY;
  };
  let activeChapter = -1;
  let switchTimer;
  let lastProgress = -1;
  let lastDrift = Infinity;
  let lastStyleKey = "";
  let frame = 0;
  const setCameraDrift = (drift) => {
    if (drift === lastDrift) return;
    lastDrift = drift;
    sceneRoot.style.setProperty("--camera-drift", String(drift));
  };
  const resetStoryToStatic = () => {
    lastStyleKey = "static";
    lastProgress = 1;
    story.style.setProperty("--p", "1");
    story.style.setProperty("--enter", "1");
    story.style.setProperty("--enter-offset", "0");
    setCameraDrift(0);
    progressBar.style.transform = "scaleX(1)";
  };

  const setActiveChapter = (index, syncStage = true) => {
    if (index === activeChapter && chapters[index]?.classList.contains("is-active")) return;
    if (reducedMotion.matches) {
      sceneRoot.classList.remove("is-switching");
      stageNode.classList.remove("is-switching");
    }
    const changed = activeChapter !== -1;
    activeChapter = index;
    chapters.forEach((chapter, chapterIndex) => {
      const active = chapterIndex === index;
      chapter.classList.toggle("is-active", active);
      chapter.setAttribute("aria-pressed", String(active));
    });
    panes.forEach((pane, paneIndex) => {
      const active = paneIndex === index;
      pane.classList.toggle("is-active", active);
      if (!active) {
        pane.getAnimations({ subtree: true }).forEach((animation) => {
          animation.cancel();
        });
      }
    });
    const meta = storyMeta[index];
    sceneRoot.dataset.scene = String(index);
    appNode.textContent = meta.app;
    footNode.textContent = meta.foot;
    linkNode.href = meta.href;
    linkLabelNode.textContent = meta.label;
    sceneNode.textContent = meta.scene;
    if (kickerNode) kickerNode.textContent = meta.kicker;
    captionIndexNode.textContent = String(index + 1).padStart(2, "0");
    captionNode.textContent = meta.caption;
    if (mobileCopyNode) mobileCopyNode.textContent = meta.copy;
    progressCount.textContent = String(index + 1).padStart(2, "0");
    if (syncStage) {
      stageNode.dataset.stage = String(index);
    }
    if (changed && !reducedMotion.matches) {
      sceneRoot.classList.remove("is-switching");
      stageNode.classList.remove("is-switching");
      void stageNode.offsetWidth;
      sceneRoot.classList.add("is-switching");
      stageNode.classList.add("is-switching");
      window.clearTimeout(switchTimer);
      switchTimer = window.setTimeout(() => {
        sceneRoot.classList.remove("is-switching");
        stageNode.classList.remove("is-switching");
      }, 1000);
    }
  };

  const renderStory = () => {
    frame = 0;
    const progress = Math.min(1, Math.max(0, (window.scrollY + stickyOffset - storyTop) / storyDistance));
    if (Math.abs(progress - lastProgress) < 0.0002) return;
    lastProgress = progress;
    if (!supportsScrollTimeline) {
      const enter = Math.min(1, progress / 0.16);
      const eased = 1 - Math.pow(1 - Math.min(1, progress / 0.28), 3);
      const styleKey = `${eased.toFixed(3)}:${enter.toFixed(3)}`;
      if (styleKey !== lastStyleKey) {
        lastStyleKey = styleKey;
        story.style.setProperty("--p", eased.toFixed(4));
        story.style.setProperty("--enter", enter.toFixed(4));
        story.style.setProperty("--enter-offset", (1 - enter).toFixed(4));
      }
    }
    const drift = Math.round((progress - 0.5) * 200) / 100;
    setCameraDrift(drift);
    progressBar.style.transform = `scaleX(${(0.04 + Math.round(progress * 200) / 200 * 0.96).toFixed(4)})`;

    const chapterProgress = Math.min(0.9999, Math.max(0, (progress - 0.18) / 0.76));
    setActiveChapter(Math.min(2, Math.floor(chapterProgress * 3)));
  };

  const updateStory = () => {
    if (!sceneRoot.classList.contains("is-rendered")) return;
    if (!frame) frame = requestAnimationFrame(renderStory);
  };

  const syncStory = () => {
    if (!desktopStory.matches) {
      resetStoryToStatic();
      return;
    }
    if (reducedMotion.matches) {
      resetStoryToStatic();
      setActiveChapter(0);
      return;
    }
    updateStory();
  };

  measureStory();
  setActiveChapter(0);
  syncStory();
  window.addEventListener("scroll", () => {
    if (!frame) syncStory();
  }, { passive: true });
  window.addEventListener("resize", () => {
    measureStory();
    syncStory();
  });
  [reducedMotion, desktopStory].forEach((query) => {
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", syncStory);
    }
  });

  chapters.forEach((chapter, index) => {
    const activate = () => {
      if (desktopStory.matches) return;
      setActiveChapter(index);
    };
    chapter.addEventListener("click", activate);
    chapter.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });
  });
}

const toast = document.querySelector("[data-toast]");
let toastTimer;
window.showToast = (message) => {
  if (!toast) return;
  toast.textContent = message;
  toast.dataset.show = "true";
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.dataset.show = "false";
  }, 2600);
};
})();
