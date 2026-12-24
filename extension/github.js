(() => {
  const blobLines = ".react-file-line, td.blob-code[id^=LC] .blob-code-inner";
  const diffLines = ".diff-text .diff-text-inner, .blob-code-inner[data-code-marker]";
  const active = new Set();

  // GitHub splits changed words into nested spans. Walk their text in order so
  // a token can cross spans without replacing any of GitHub's markup.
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
    const path = table.closest("[data-file-type]")?.dataset.fileType ?? table.getAttribute("aria-label");
    if (!/\.blood$/i.test(path)) return;

    const before = [];
    const after = [];
    for (const line of table.querySelectorAll(diffLines + ", .diff-hunk-cell, .blob-code-hunk")) {
      if (line.matches(".diff-hunk-cell, .blob-code-hunk")) {
        before.length = after.length = 0;
      } else if (line.dataset.codeMarker === "-" || line.parentElement.matches(".deletion")) {
        paintLine(line, before, colors);
      } else if (line.dataset.codeMarker === "+" || line.parentElement.matches(".addition")) {
        paintLine(line, after, colors);
      } else {
        const cells = line.closest("tr").querySelectorAll(diffLines);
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
      for (const table of document.querySelectorAll("table[data-diff-anchor]")) paintDiff(table, colors);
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

  function navigate() {
    observer.disconnect();
    const path = location.pathname;
    if (/^\/[^/]+\/[^/]+\/(?:blob|blame)\/.+\.blood$/i.test(path)) view = "blob";
    else if (/^\/[^/]+\/[^/]+\/(?:commit|compare|pull)\//.test(path)) view = "diff";
    else view = null;
    if (view) observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    if (view || active.size) schedule();
  }

  navigation.addEventListener("currententrychange", navigate);
  document.addEventListener("turbo:load", navigate);
  navigate();
})();
