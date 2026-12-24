# Blood Syntax for GitHub

A Manifest V3 extension that colors `.blood` files in GitHub's file viewer, blame view, pull requests and commit diffs. It uses the syntax colors of your current GitHub theme.

## Install

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension` directory. If you downloaded the ZIP, extract it first and select the folder containing `manifest.json`.
3. Refresh any open GitHub tabs and try [a Blood file](https://github.com/anomalyco/blood/blob/dev/examples/easyracer/src/main.blood).

Keep the folder in place. To pick up edits, click the extension's reload button and refresh GitHub.

## How it works

The content script is limited to `https://github.com/*` so it can follow GitHub's in-page navigation. It reads rendered code and paints text ranges with the CSS Custom Highlight API. There are no network requests, analytics, storage, runtime dependencies or build steps.

The tokenizer follows [Blood's editor grammar](https://github.com/anomalyco/blood/blob/dev/editors/textmate/blood.tmLanguage.json). It uses naming and punctuation to recognize functions and types. Each diff hunk starts with a fresh tokenizer, so a multiline string that starts in hidden context may be colored incorrectly.

## Development

Run `node --test` from the project root for the tokenizer tests. To package the extension, run the following command from the same directory.

```sh
(cd extension && zip -X ../blood-github-syntax.zip manifest.json blood.js github.js syntax.css icons/*.png)
```
