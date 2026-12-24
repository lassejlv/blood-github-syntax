importScripts("instances.js");

async function register(instances) {
  const id = "forgejo";
  const [current] = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (!instances.length) {
    if (current) await chrome.scripting.unregisterContentScripts({ ids: [id] });
    return;
  }
  const matches = [...new Set(instances.map(base => {
    const { protocol, hostname, pathname } = new URL(base);
    return protocol + "//" + hostname + pathname + "*";
  }))];
  const script = { id, matches, js: ["instances.js", "blood.js", "highlight.js"], css: ["syntax.css"] };
  if (current) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

// Restore dynamic registrations after extension updates.
chrome.runtime.onInstalled.addListener(async () => {
  const { instances } = await chrome.storage.local.get({ instances: [] });
  await register(instances);
});

async function changeInstance({ action, base }) {
  if (!base || instanceURL(base) !== base) throw new Error("Invalid instance");
  const { instances } = await chrome.storage.local.get({ instances: [] });
  const pattern = hostPattern(base);
  const remove = action === "remove";
  if (!remove && !await chrome.permissions.contains({ origins: [pattern] })) {
    throw new Error("Missing access");
  }
  const next = remove ? instances.filter(item => item !== base) : [...new Set([...instances, base])];
  await register(next);
  await chrome.storage.local.set({ instances: next });
  if (remove && !next.some(item => hostPattern(item) === pattern)) {
    await chrome.permissions.remove({ origins: [pattern] });
  }
  return next;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL("popup.html")) return;
  changeInstance(message).then(instances => respond({ instances }), error => {
    console.error(error);
    respond({ error: true });
  });
  return true;
});
