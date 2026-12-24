// Store a canonical base URL with a trailing slash so /git never matches /git2.
function instanceURL(input) {
  const value = input.trim();
  if (!value || /[\\*?#\s]/.test(value) || value.startsWith("/")) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : "https://" + value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.hostname === "github.com" || url.hostname.includes("*")) return null;
    return url.origin + url.pathname.replace(/\/+$/, "") + "/";
  } catch {
    return null;
  }
}

// Chrome grants host access across ports. Check the full base again in the tab.
function hostPattern(base) {
  const url = new URL(base);
  return url.protocol + "//" + url.hostname + "/*";
}

function forgejoView(location, instances) {
  const url = location.origin + location.pathname;
  for (const base of instances) {
    if (!url.startsWith(base)) continue;
    const path = url.slice(base.length);
    if (/^[^/]+\/[^/]+\/(?:src|blame)\/.+\.blood$/i.test(path)) return "blob";
    if (/^[^/]+\/[^/]+\/(?:commit|compare|pulls)\//.test(path)) return "diff";
  }
  return null;
}

if (typeof module !== "undefined") module.exports = { instanceURL, hostPattern, forgejoView };
