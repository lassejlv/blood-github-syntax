# Blood Syntax for GitHub and Forgejo

A Chrome extension that highlights `.blood` files in source and blame views, pull requests, comparisons and commit diffs. GitHub.com works out of the box. You can add multiple Forgejo instances from the toolbar.

## Install

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the repository's `extension` directory.
3. Refresh any open GitHub tabs and try [a Blood file](https://github.com/anomalyco/blood/blob/dev/examples/easyracer/src/main.blood).

Keep the folder in place. To pick up edits, click the extension's reload button and refresh the affected tabs.

## Add a Forgejo instance

1. Open **Blood Syntax** from Chrome’s Extensions menu.
2. Enter the instance’s base URL, such as `https://git.example.com`, `https://example.com/git` or `http://localhost:3000`. Leave off the repository name. Bare hostnames use HTTPS.
3. Click **Add**, approve site access and refresh any open Forgejo tabs.

The popup saves URLs locally in your Chrome profile. Click **Remove** next to a URL to stop highlighting there. Chrome grants access by scheme and host, across ports and paths. Highlighting checks the saved port and base path too. Removing the last URL for that scheme and host releases its permission.

## How it works

The extension reads rendered code and paints text ranges with the CSS Custom Highlight API. It uses GitHub’s theme colors and adapts to Forgejo’s light and dark color schemes. There are no network requests, analytics, runtime dependencies or build steps.

The tokenizer follows [Blood's editor grammar](https://github.com/anomalyco/blood/blob/dev/editors/textmate/blood.tmLanguage.json). It uses naming and punctuation to recognize functions and types. Each diff hunk starts with a fresh tokenizer, so a multiline string that starts in hidden context may be colored incorrectly.

## Development

Run `node --test` from the project root for the tokenizer and instance tests. To package the extension, run the following command from the same directory.

```sh
(cd extension && zip -X ../blood-github-syntax.zip manifest.json *.js *.css popup.html icons/*.png)
```
