(() => {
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
    surface.style.setProperty("--mx", `${((event.clientX - rect.left) / rect.width) * 100}%`);
    surface.style.setProperty("--my", `${((event.clientY - rect.top) / rect.height) * 100}%`);
  });
});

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
