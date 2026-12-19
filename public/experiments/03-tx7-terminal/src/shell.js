// A small simulated shell. Output goes into a role="log" region (polite live
// region), input comes from a real, labelled <textarea>.

const COMMANDS = {
  help: () => [
    ["hi", "AVAILABLE COMMANDS"],
    "help      this list",
    "hello     say hello",
    "about     about this terminal",
    "contact   how to reach us",
    "date      current date and time",
    "echo ...  print text",
    "whoami    current user",
    "clear     clear the screen",
  ],
  hello: () => [
    ["hi", "HELLO, OPERATOR."],
    "Good to see a human at the console again.",
    "The tube is warm and the link is stable.",
  ],
  about: () => [
    ["hi", "TX-7 // INTERACTIVE TERMINAL"],
    "Every glyph on this tube is live HTML, laid out by the browser and painted into a WebGL texture with HTML-in-Canvas.",
    "Select it, tab to it, and a screen reader can read it.",
    "---",
    [
      "dim",
      "Glass, dust and scratch maps: ambientCG (CC0). Studio light: Poly Haven (CC0).",
    ],
    "---",
  ],
  contact: () => [
    ["hi", "CONTACT"],
    { html: 'Mail   <a href="mailto:tibor@szasz.hu">tibor@szasz.hu</a>' },
    {
      html: 'Web    <a href="https://tibor.szasz.hu" target="_blank" rel="noopener">tibor.szasz.hu</a>',
    },
    ["dim", "Tab to a link, Enter to open."],
  ],
  date: () => [new Date().toLocaleString()],
  whoami: () => ["guest"],
  echo: (args) => [args.join(" ")],
};

export function createShell({ log, input, form, motion }) {
  const history = [];
  let historyIndex = 0;

  function line(content, cls) {
    const p = document.createElement("p");
    if (cls) p.className = cls;
    if (content && typeof content === "object" && "html" in content) {
      p.innerHTML = content.html; // static, authored above
    } else {
      p.textContent = content;
    }
    log.append(p);
    return p;
  }

  function print(lines) {
    for (const l of lines) {
      if (Array.isArray(l)) line(l[1], l[0]);
      else line(l);
    }
    scrollToEnd();
  }

  function scrollToEnd() {
    log.scrollTop = log.scrollHeight;
  }

  function run(raw, { clear = false } = {}) {
    if (clear) log.replaceChildren();
    const text = raw.trim();
    line(text || " ", "echo");
    if (!text) return scrollToEnd();
    history.push(text);
    historyIndex = history.length;

    const [name, ...args] = text.split(/\s+/);
    const cmd = name.toLowerCase();
    if (cmd === "clear") {
      log.replaceChildren();
      return;
    }
    const fn = COMMANDS[cmd];
    if (fn) print(fn(args));
    else print([["err", `${name}: command not found. Type help.`]]);
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
      return;
    }
    // History recall only when the caret is on the first / last line, so
    // multi-line editing still works.
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const atEnd = input.selectionStart === input.value.length;
    if (
      e.key === "ArrowUp" &&
      (atStart || !input.value.includes("\n")) &&
      history.length
    ) {
      e.preventDefault();
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = history[historyIndex] ?? "";
    } else if (
      e.key === "ArrowDown" &&
      (atEnd || !input.value.includes("\n")) &&
      history.length
    ) {
      e.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      input.value = history[historyIndex] ?? "";
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = input.value;
    input.value = "";
    run(value);
  });

  // Clicking empty log space puts you back at the prompt, unless the user is
  // selecting text.
  log.addEventListener("pointerup", () => {
    const sel = document.getSelection();
    if (sel && !sel.isCollapsed) return;
    input.focus({ preventScroll: true });
  });

  async function boot() {
    const lines = [
      ["dim", "TX-7 ROM v2.6  (c) 1979 TS LABS"],
      ["dim", "MEMORY TEST ........ 65536 OK"],
      ["dim", "WEBGL .............. ENABLED"],
      ["dim", "CANVAS ............. INITIALIZED"],
      "",
      ["hi", "READY."],
      "Type help, or use the controls on the right.",
    ];
    // Hold announcements until boot is done, then the screen reader gets
    // the whole block once.
    log.setAttribute("aria-busy", "true");
    for (const l of lines) {
      print([l]);
      if (motion()) await new Promise((r) => setTimeout(r, 140));
    }
    log.setAttribute("aria-busy", "false");
  }

  return { run, boot };
}
