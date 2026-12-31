// Shared UI plumbing: dialog & popover fallbacks, toolbar roving tabindex fallback, dark-mode toggle, palette, background pause.

export function initPopoverPolyfill() {
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }
}

export function initDialogControls() {
  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    import("https://esm.run/invokers-polyfill").catch(() => {
      document.querySelectorAll("[commandfor][command]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = document.getElementById(btn.getAttribute("commandfor"));
          if (!target || !(target instanceof HTMLDialogElement)) return;
          const cmd = btn.getAttribute("command");
          if (cmd === "show-modal" && !target.open) target.showModal();
          else if (cmd === "close" && target.open) target.close();
        });
      });
    });
  }

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }
}

export function installToolbarFocusFallback(bar) {
  if (!bar || "focusGroup" in HTMLElement.prototype) return;
  const items = Array.from(bar.querySelectorAll("button.tb-btn"));
  if (!items.length) return;
  items.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
  });
  bar.addEventListener("focusin", ({ target }) => {
    if (items.includes(target)) {
      items.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    }
  });
  bar.addEventListener("keydown", (ev) => {
    const idx = items.indexOf(document.activeElement);
    if (idx === -1) return;
    const rtl = getComputedStyle(bar).direction === "rtl";
    let next = -1;
    if (ev.key === "ArrowRight") next = (idx + (rtl ? -1 : 1) + items.length) % items.length;
    else if (ev.key === "ArrowLeft") next = (idx + (rtl ? 1 : -1) + items.length) % items.length;
    else if (ev.key === "Home") next = 0;
    else if (ev.key === "End") next = items.length - 1;
    if (next !== -1) {
      ev.preventDefault();
      items[next].focus();
    }
  });
}

export function isDarkSchemeActive() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = meta?.content;
  if (content === "dark") return true;
  if (content === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function wireThemeToggle(btn, statusEl, onThemeChange) {
  if (!btn) return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const mql = window.matchMedia("(prefers-color-scheme: dark)");

  function getRenderedScheme() {
    const content = meta.content;
    if (content === "dark" || content === "light") return content;
    return mql.matches ? "dark" : "light";
  }

  btn.addEventListener("click", () => {
    const target = getRenderedScheme() === "dark" ? "light" : "dark";
    const sys = mql.matches ? "dark" : "light";
    try {
      if (target === sys) localStorage.removeItem("color-scheme");
      else localStorage.setItem("color-scheme", target);
    } catch {}
    meta.content = target === sys ? "light dark" : target;
    if (statusEl) {
      statusEl.textContent = `Switched to ${target === "dark" ? "Obsidian dark" : "Vellum light"} polarity`;
    }
    if (onThemeChange) onThemeChange();
  });

  window.addEventListener("storage", (ev) => {
    if (ev.key === "color-scheme") {
      meta.content = ev.newValue || "light dark";
      if (onThemeChange) onThemeChange();
    }
  });
  mql.addEventListener("change", () => {
    if (onThemeChange) onThemeChange();
  });
}

export function getMonochromePalette() {
  if (isDarkSchemeActive()) {
    return {
      isDark: true,
      paper: "#090909",
      paperElev: "#121210",
      landFill: "rgba(243, 242, 238, 0.045)",
      landFillHover: "rgba(243, 242, 238, 0.10)",
      ink: "#f3f2ee",
      inkMed: "rgba(243, 242, 238, 0.72)",
      inkSoft: "rgba(243, 242, 238, 0.40)",
      inkFaint: "rgba(243, 242, 238, 0.16)",
      inkWhisper: "rgba(243, 242, 238, 0.075)",
      halo: "rgba(9, 9, 9, 0.94)"
    };
  }
  return {
    isDark: false,
    paper: "#f6f5f0",
    paperElev: "#ebe8de",
    landFill: "rgba(13, 13, 13, 0.035)",
    landFillHover: "rgba(13, 13, 13, 0.085)",
    ink: "#0d0d0d",
    inkMed: "rgba(13, 13, 13, 0.72)",
    inkSoft: "rgba(13, 13, 13, 0.42)",
    inkFaint: "rgba(13, 13, 13, 0.16)",
    inkWhisper: "rgba(13, 13, 13, 0.075)",
    halo: "rgba(246, 245, 240, 0.94)"
  };
}

export function installBackgroundPause(stageEl, onPausedChange) {
  let stageSkipped = false;

  const notify = () => {
    onPausedChange(stageSkipped || document.hidden);
  };

  if ("contentVisibility" in document.documentElement.style) {
    stageEl.addEventListener("contentvisibilityautostatechange", (ev) => {
      stageSkipped = ev.skipped;
      notify();
    });
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        stageSkipped = !entries.some((e) => e.isIntersecting);
        notify();
      },
      { rootMargin: "200px" }
    );
    observer.observe(stageEl);
  }

  document.addEventListener("visibilitychange", notify);
}
