// One stack per file (or side of a diff). Offsets are UTF-16 DOM text offsets.
const bloodLine = (() => {
  const keywords = new Set((
    "namespace pub priv fn struct enum trait impl type service layer bundle test prop " +
    "mut move view linear shareable extern default dyn let const requires ensures needs " +
    "fails where from is assert fail quote if else match loop while for in continue " +
    "return break try catch defer errdefer provide"
  ).split(" "));
  const builtins = /^(?:bool|str|[ui](?:8|16|32|64)|f(?:16|32|64)|true|false|self)$/;

  // Keep the alternatives ordered: comments before division, raw strings
  // before identifiers, and prefixed numbers before decimal numbers.
  const code = new RegExp([
    /\/\/[^\r\n]*/,
    /@#?\w+(?:\.\w+)*/,
    /r#*"|[bc]"|"""(?=\s*$)|"/,
    /'(?:\\(?:x[\da-fA-F]{2}|u\{\+?[\da-fA-F]+\}|.)|[^'\\])'/,
    /\$\w+|\$\{/,
    /(?:r#)?[a-zA-Z_]\w*/,
    /0(?:[xX][\da-fA-F_]+|[bB][01_]+|[oO][0-7_]+)(?:[ui](?:8|16|32|64))?/,
    /\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?[\d_]+)?(?:[ui](?:8|16|32|64)|f(?:32|64))?/,
    /[{}]|\.\.[.=]?|->|=>|>>=?|<<=?|&&|\|\||\?\?|[-+*/%&|^!~=<>?]=?/,
  ].map(pattern => pattern.source).join("|"), "gu");
  const stringPart = /\\(?:x[\da-fA-F]{2}|u\{\+?[\da-fA-F]+\}|.)|\$\$|\$\{|\$[a-zA-Z_]\w*|"|[^"\\$]+|./gu;
  const literalPart = /\\(?:x[\da-fA-F]{2}|u\{\+?[\da-fA-F]+\}|.)|"|[^"\\]+|./gu;

  function wordKind(word, line, start, end) {
    const member = line[start - 1] === ".";
    if (!member && keywords.has(word)) return "keyword";
    if (!member && builtins.test(word)) return "constant";
    if (/^[A-Z]/.test(word)) return "type";

    const next = line.slice(end).trimStart();
    if (!member && (
      (/^(scope|all|race|race_ok|fork)$/.test(word) && next.startsWith("{")) ||
      (word === "scope" && /^\(\s*max_concurrency\s*=/.test(next)) ||
      (word === "with_timeout" && next.startsWith("("))
    )) return "keyword";
    if (/^(simd|buf)$/.test(word) && next.startsWith("<")) return "constant";
    if (next.startsWith("(") || /^<[\w., <>\[\]]{1,256}>\s*\(/.test(next)) return "function";
    if (next.startsWith(":") && !next.startsWith("::")) return "type";
    return null;
  }

  return function bloodLine(line, stack, emit) {
    let pos = 0;
    if (!stack.length && line.startsWith("#!")) {
      emit("comment", 0, line.length);
      return;
    }
    while (pos < line.length) {
      const mode = stack.at(-1);
      // A raw string stores its exact closing delimiter, including the hashes.
      if (mode?.startsWith('"')) {
        const close = line.indexOf(mode, pos);
        if (close === -1) {
          emit("string", pos, line.length);
          return;
        }
        emit("string", pos, close + mode.length);
        pos = close + mode.length;
        stack.pop();
        continue;
      }
      if (mode === "block" && pos === 0) {
        const close = /^[ \t]*"""(?!")/.exec(line);
        if (close) {
          pos = close[0].length;
          emit("string", 0, pos);
          stack.pop();
          continue;
        }
      }

      const inString = mode === "string" || mode === "block" || mode === "literal";
      const pattern = mode === "literal" ? literalPart : inString ? stringPart : code;
      pattern.lastIndex = pos;
      const match = pattern.exec(line);
      if (!match) break;
      const [token] = match;
      pos = pattern.lastIndex;
      let kind;

      if (mode !== "literal" && token === "${") {
        stack.push("interpolation");
        kind = "keyword";
      } else if (inString) {
        if (token === '"' && mode !== "block") stack.pop();
        const escape = token.startsWith("\\") || (mode !== "literal" && token.startsWith("$"));
        kind = escape ? "constant" : "string";
      } else if (token.startsWith("//")) {
        kind = "comment";
      } else if (token.endsWith('"')) {
        if (token.startsWith("r")) stack.push('"' + token.slice(1, -1));
        else if (token === '"""') stack.push("block");
        else stack.push(token === '"' ? "string" : "literal");
        kind = "string";
      } else if (token === "{" || token === "}") {
        if (!stack.length) continue;
        if (token === "{") stack.push("brace");
        else stack.pop();
        if (token !== "}" || mode !== "interpolation") continue;
        kind = "keyword";
      } else if (/^[0-9'$]/.test(token)) {
        kind = "constant";
      } else if (token.startsWith("@")) {
        kind = "function";
      } else if (/^[a-zA-Z_]/.test(token)) {
        kind = wordKind(token, line, match.index, pos);
      } else {
        kind = "keyword";
      }
      if (kind) emit(kind, match.index, pos);
    }
  };
})();

if (typeof module !== "undefined") module.exports = bloodLine;
