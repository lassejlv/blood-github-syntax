const form = document.querySelector("form");
const input = document.querySelector("#url");
const list = document.querySelector("ul");
const statusLine = document.querySelector('[role="status"]');

function render(instances) {
  list.replaceChildren();
  for (const base of instances) {
    const row = document.createElement("li");
    const address = document.createElement("span");
    address.textContent = base.slice(0, -1);
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + address.textContent);
    remove.onclick = () => update("remove", base);
    row.append(address, remove);
    list.append(row);
  }
}

async function update(action, base) {
  for (const button of document.querySelectorAll("button")) button.disabled = true;
  try {
    if (action === "add") {
      const granted = await chrome.permissions.request({ origins: [hostPattern(base)] });
      if (!granted) {
        statusLine.textContent = "Access denied. The URL was not added.";
        return;
      }
    }
    const result = await chrome.runtime.sendMessage({ action, base });
    if (result.error) throw new Error();
    render(result.instances);
    if (action === "add") input.value = "";
    statusLine.textContent = action === "add" ? "Saved. Refresh open Forgejo tabs." : "Instance removed.";
  } catch {
    statusLine.textContent = "Couldn’t update instances. Please try again.";
  } finally {
    for (const button of document.querySelectorAll("button")) button.disabled = false;
    input.focus();
  }
}

form.onsubmit = event => {
  event.preventDefault();
  const base = instanceURL(input.value);
  if (base) update("add", base);
  else statusLine.textContent = "Enter a Forgejo URL like https://git.example.com.";
};

chrome.storage.local.get({ instances: [] }).then(({ instances }) => render(instances));
