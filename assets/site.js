(() => {
const themeStorageKey = "delete-rm-theme";
const themeToggle = document.querySelector("[data-theme-toggle]");
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
  });
}

syncThemeControls();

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
  const syncNav = () => {
    navWrap.dataset.scrolled = String(window.scrollY > 24);
    document.documentElement.style.setProperty("--page-scroll", String(Math.round(window.scrollY)));
  };
  syncNav();
  window.addEventListener("scroll", syncNav, { passive: true });
}

const clockNodes = document.querySelectorAll("[data-clock]");
if (clockNodes.length) {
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
  setInterval(updateClock, 1000);
}

const glassSurfaces = document.querySelectorAll(".glass");
glassSurfaces.forEach((surface) => {
  surface.addEventListener("pointermove", (event) => {
    const rect = surface.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    surface.style.setProperty("--mx", `${x * 100}%`);
    surface.style.setProperty("--my", `${y * 100}%`);
    surface.style.setProperty("--lg-local-x", `${x * 100}%`);
    surface.style.setProperty("--lg-local-y", `${y * 100}%`);
    surface.style.setProperty("--lg-pointer-near", "1");
    surface.style.setProperty("--lg-parallax-x", ((x - 0.5) * 1.4).toFixed(2));
    surface.style.setProperty("--lg-parallax-y", ((y - 0.5) * 1.1).toFixed(2));
    if (!reducedMotion.matches) {
      surface.style.setProperty("--lg-tilt-x", `${((x - 0.5) * 2.6).toFixed(2)}deg`);
      surface.style.setProperty("--lg-tilt-y", `${((y - 0.5) * 2.2).toFixed(2)}deg`);
    }
    surface.classList.add("is-tracking");
  });

  surface.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    surface.classList.add("is-pressed");
  });

  surface.addEventListener("pointerleave", () => {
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
  if (ambientFrame || reducedMotion.matches) return;
  ambientFrame = requestAnimationFrame(() => {
    ambientFrame = 0;
    const x = event.clientX / Math.max(1, window.innerWidth);
    const y = event.clientY / Math.max(1, window.innerHeight);
    root.style.setProperty("--lg-cursor-x-px", `${((x - 0.5) * 44).toFixed(2)}px`);
    root.style.setProperty("--lg-cursor-y-px", `${((y - 0.5) * 32).toFixed(2)}px`);
  });
}, { passive: true });

const revealItems = document.querySelectorAll(".reveal");
if (revealItems.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px" }
  );
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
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
    { app: "wechat-macos-bot", foot: "3 DEMOS · CLIENT-SIDE", href: "./lab/wechat.html", label: "打开微信机器人", kicker: "01 / SEE", scene: "SCENE 01 / SEE", caption: "VISION / LOCAL MEMORY", copy: "图片、表情、语音不是噪声。微信机器人在本机完成理解，把杂乱输入变成一条有上下文的回复。" },
    { app: "ios-locator", foot: "LOCAL SESSION · DVT", href: "./lab/locator.html", label: "打开 iOS 定位", kicker: "02 / MOVE", scene: "SCENE 02 / MOVE", caption: "ROUTE / DVT SESSION", copy: "地图选点、一键传送、按真实配速回放路线。每次建立新会话，界面诚实地显示状态与边界。" },
    { app: "ncmdump-gui", foot: "NCM → MP3 / FLAC", href: "./lab/ncmdump.html", label: "打开 ncmdump GUI", kicker: "03 / CONVERT", scene: "SCENE 03 / CONVERT", caption: "QUEUE / FAIL-SAFE", copy: "拖入、排队、转换、重试。只有目标音频真的出现，才允许删源；每一步都留在本地。" }
  ];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopStory = window.matchMedia("(min-width: 901px)");
  let activeChapter = -1;
  let switchTimer;
  let lastProgress = -1;
  let frame = 0;

  const setActiveChapter = (index, syncStage = true) => {
    if (index === activeChapter && chapters[index]?.classList.contains("is-active")) return;
    if (reducedMotion.matches) {
      sceneRoot.classList.remove("is-switching");
      stageNode.classList.remove("is-switching");
    }
    const changed = activeChapter !== -1;
    activeChapter = index;
    chapters.forEach((chapter, chapterIndex) => {
      chapter.classList.toggle("is-active", chapterIndex === index);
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
    const rect = story.getBoundingClientRect();
    const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
    const distance = Math.max(1, story.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, (stickyTop - rect.top) / distance));
    if (Math.abs(progress - lastProgress) < 0.0002) return;
    lastProgress = progress;
    const enter = Math.min(1, progress / 0.16);
    const eased = 1 - Math.pow(1 - Math.min(1, progress / 0.28), 3);
    story.style.setProperty("--p", eased.toFixed(4));
    story.style.setProperty("--enter", enter.toFixed(4));
    story.style.setProperty("--enter-offset", (1 - enter).toFixed(4));
    story.style.setProperty("--scroll", progress.toFixed(4));
    sceneRoot.style.setProperty("--camera-drift", ((progress - 0.5) * 2).toFixed(4));
    progressBar.style.transform = `scaleX(${0.04 + progress * 0.96})`;

    const chapterProgress = Math.min(0.9999, Math.max(0, (progress - 0.18) / 0.76));
    setActiveChapter(Math.min(2, Math.floor(chapterProgress * 3)));
  };

  const updateStory = () => {
    if (!frame) frame = requestAnimationFrame(renderStory);
  };

  const syncStory = () => {
    if (!desktopStory.matches) {
      story.style.setProperty("--p", "1");
      story.style.setProperty("--enter", "1");
      story.style.setProperty("--scroll", "1");
      sceneRoot.style.setProperty("--camera-drift", "0");
      progressBar.style.transform = "scaleX(1)";
      return;
    }
    if (reducedMotion.matches) {
      story.style.setProperty("--p", "1");
      story.style.setProperty("--enter", "1");
      story.style.setProperty("--scroll", "1");
      sceneRoot.style.setProperty("--camera-drift", "0");
      progressBar.style.transform = "scaleX(1)";
      setActiveChapter(0);
      return;
    }
    updateStory();
  };

  setActiveChapter(0);
  syncStory();
  window.addEventListener("scroll", syncStory, { passive: true });
  window.addEventListener("resize", syncStory);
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
