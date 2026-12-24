const test = require("node:test");
const assert = require("node:assert/strict");
const { instanceURL, hostPattern, forgejoView } = require("../extension/instances.js");

test("normalize instance URLs without losing the port or install path", () => {
  assert.equal(instanceURL(" Git.Example.com "), "https://git.example.com/");
  assert.equal(instanceURL("https://git.example.com:443///"), "https://git.example.com/");
  assert.equal(instanceURL("http://localhost:3000/git"), "http://localhost:3000/git/");
  assert.equal(instanceURL("git.example.com/Forgejo/"), "https://git.example.com/Forgejo/");
});

test("reject wildcards, credentials, malformed URLs and the built-in host", () => {
  for (const input of [
    "", "not a url", "https://", "ftp://example.com", "file:///tmp", "javascript:alert(1)",
    "https://*.example.com", "https://%2A.example.com", "https://user:pass@git.example",
    "github.com", "https://github.com/", "https://example.com/?key=value", "example.com/#fragment",
  ]) assert.equal(instanceURL(input), null, input);
});

test("the permission is host-wide but highlighting respects scheme, port and path", () => {
  const base = "http://localhost:3000/git/";
  const path = "owner/project/src/branch/main/file.blood";
  assert.equal(hostPattern(base), "http://localhost/*");
  assert.equal(forgejoView(new URL(base + path), [base]), "blob");
  for (const other of [
    "https://localhost:3000/git/", "http://localhost:3001/git/", "http://localhost:3000/git2/",
    "http://localhost:3000/", "http://other:3000/git/",
  ]) assert.equal(forgejoView(new URL(other + path), [base]), null, other);
});

test("handle source, blame and diff routes on multiple instances", () => {
  const instances = ["https://first.example/", "https://second.example/git/"];
  const view = path => forgejoView(new URL("owner/project/" + path, instances[1]), instances);
  assert.equal(view("src/commit/abc/src/hello.BLOOD?display=source#L1"), "blob");
  assert.equal(view("blame/branch/main/test.blood"), "blob");
  assert.equal(view("src/branch/main/test.blood.md"), null);
  assert.equal(view("issues/1"), null);
  assert.equal(view("pulls/7/files"), "diff");
  assert.equal(view("commit/abc"), "diff");
  assert.equal(view("compare/main...feature"), "diff");
});
