const test = require("node:test");
const assert = require("node:assert/strict");
const bloodLine = require("../extension/blood.js");

function scan(source) {
  const stack = [];
  const tokens = {};
  for (const line of source.split("\n")) {
    let previous = 0;
    bloodLine(line, stack, (kind, start, end) => {
      assert.ok(previous <= start && start < end && end <= line.length);
      previous = end;
      (tokens[kind] ??= []).push(line.slice(start, end));
    });
  }
  assert.deepEqual(stack, []);
  return tokens;
}

test("declarations, effects, attributes, and generic calls", () => {
  const tokens = scan("@derive(Eq)\npub fn get<T>(move x: T) -> u64 needs { Log } fails { Err } { read<T>(x)? }");
  assert.deepEqual(tokens.keyword, ["pub", "fn", "<", ">", "move", "->", "needs", "fails", "<", ">", "?"]);
  assert.deepEqual(tokens.function, ["@derive", "get", "read"]);
  assert.deepEqual(tokens.constant, ["u64"]);
});

test("comments, raw identifiers, contextual words and numbers", () => {
  const tokens = scan("#!/bin/blood\n/// 42\nlet r#fn = 0..=0xFFu8\nxs.all(1.2e-3f64, 0b110, 0o10, '⭐')// end\nrace { true }");
  assert.deepEqual(tokens.comment, ["#!/bin/blood", "/// 42", "// end"]);
  assert.deepEqual(tokens.keyword, ["let", "=", "..=", "race"]);
  assert.deepEqual(tokens.constant, ["0", "0xFFu8", "1.2e-3f64", "0b110", "0o10", "'⭐'", "true"]);
  assert.deepEqual(tokens.function, ["all"]);
});

test("nested expressions, escaped dollars, and UTF-16 offsets", () => {
  const tokens = scan('let msg = "🎯 $$ $name ${show(Item { v: "🧪 $n" })}\\n" // ok');
  assert.deepEqual(tokens.function, ["show"]);
  assert.deepEqual(tokens.keyword, ["let", "=", "${", "}"]);
  assert.deepEqual(tokens.constant, ["$$", "$name", "$n", "\\n"]);
  assert.deepEqual(tokens.comment, ["// ok"]);
});

test("multiline raw strings, block strings, byte and C literals", () => {
  const tokens = scan([
    'let s = r##"fn "$hidden"#',
    '// still raw"## // done',
    'let t = """',
    '  a "quote" and $visible',
    '  """',
    'let b = b"$plain" + c"$plain"',
  ].join("\n"));
  assert.deepEqual(tokens.constant, ["$visible"]);
  assert.deepEqual(tokens.comment, ["// done"]);
  assert.deepEqual(tokens.keyword, ["let", "=", "let", "=", "let", "=", "+"]);
});
