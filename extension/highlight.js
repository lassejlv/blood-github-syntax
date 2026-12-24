(() => {
  const github = location.hostname === "github.com";
  const blobLines = github ? ".react-file-line, td.blob-code[id^=LC] .blob-code-inner"
    : ".non-diff-file-content .lines-code .code-inner";
  const diffLines = github ? ".diff-text .diff-text-inner, .blob-code-inner[data-code-marker]"
    : ".lines-code .code-inner";
  const diffTables = github ? "table[data-diff-anchor]" : ".diff-file-box table[data-path]";
  const hunks = github ? ".diff-hunk-cell, .blob-code-hunk" : ".tag-code .code-inner, .blob-hunk .code-inner";
  const active = new Set();

  // Diff views split changed words into nested spans. Walk their text in order so
  // a token can cross spans without replacing the page's markup.
  function paintLine(element, stack, colors) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    let offset = 0;
    bloodLine(element.textContent, stack, (kind, start, end) => {
      while (node && offset + node.length <= start) {
        offset += node.length;
        node = walker.nextNode();
      }
      const startContainer = node;
      const startOffset = start - offset;
      while (node && offset + node.length < end) {
        offset += node.length;
        node = walker.nextNode();
      }
      if (!colors.has(kind)) colors.set(kind, new Highlight());
      colors.get(kind).add(new StaticRange({
        startContainer, startOffset, endContainer: node, endOffset: end - offset,
      }));
    });
  }

  function paintDiff(table, colors) {
    const path = github
      ? table.closest("[data-file-type]")?.dataset.fileType ?? table.getAttribute("aria-label")
      : table.dataset.path;
    if (!/\.blood$/i.test(path)) return;

    const before = [];
    const after = [];
    for (const line of table.querySelectorAll(diffLines + ", " + hunks)) {
      if (line.matches(hunks)) {
        before.length = after.length = 0;
        continue;
      }
      const cell = line.parentElement;
      const row = line.closest("tr");
      if (line.dataset.codeMarker === "-" || cell.matches(".deletion, .lines-code-old, .del-code")) {
        paintLine(line, before, colors);
      } else if (line.dataset.codeMarker === "+" || cell.matches(".addition, .lines-code-new, .add-code")) {
        paintLine(line, after, colors);
      } else if (!github && row.matches(".del-code, .add-code")) {
        paintLine(line, row.matches(".del-code") ? before : after, colors);
      } else {
        const cells = row.querySelectorAll(diffLines);
        if (cells.length > 1) {
          paintLine(line, cells[0] === line ? before : after, colors);
        } else {
          // Unified context advances both sides, but only needs painting once.
          bloodLine(line.textContent, before, () => {});
          paintLine(line, after, colors);
        }
      }
    }
  }

  let pending = false;
  function refresh() {
    pending = false;
    const colors = new Map();
    if (view === "blob") {
      const stack = [];
      for (const line of document.querySelectorAll(blobLines)) paintLine(line, stack, colors);
    } else if (view === "diff") {
      for (const table of document.querySelectorAll(diffTables)) paintDiff(table, colors);
    }
    for (const key of active) CSS.highlights.delete(key);
    active.clear();
    for (const [kind, highlight] of colors) {
      const key = "blood-" + kind;
      CSS.highlights.set(key, highlight);
      active.add(key);
    }
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(refresh);
  }

  // Watch only file and diff routes, including GitHub's client-side transitions.
  let view;
  const observer = new MutationObserver(records => {
    if (pending) return;
    const selector = view === "blob" ? blobLines : diffLines;
    for (const record of records) {
      const target = record.target;
      const parent = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
      if (parent?.closest(selector)) return schedule();
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === Node.ELEMENT_NODE &&
            (node.matches(selector) || node.querySelector(selector))) return schedule();
      }
    }
  });

  let instances = [];
  function navigate() {
    observer.disconnect();
    view = null;
    if (github) {
      const path = location.pathname;
      if (/^\/[^/]+\/[^/]+\/(?:blob|blame)\/.+\.blood$/i.test(path)) view = "blob";
      else if (/^\/[^/]+\/[^/]+\/(?:commit|compare|pull)\//.test(path)) view = "diff";
    } else {
      view = forgejoView(location, instances);
    }
    if (view) observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    if (view || active.size) schedule();
  }

  navigation.addEventListener("currententrychange", navigate);
  if (github) {
    document.addEventListener("turbo:load", navigate);
    navigate();
  } else {
    chrome.storage.local.onChanged.addListener(changes => {
      if (changes.instances) {
        instances = changes.instances.newValue ?? [];
        navigate();
      }
    });
    chrome.storage.local.get({ instances: [] }).then(saved => {
      instances = saved.instances;
      navigate();
    });
  }
})();
