# Regression checks

Run from the repository root with Node.js:

```sh
node tests/auto-evidence.cjs
node tests/dialogue-integration.cjs
node tests/completion-integration.cjs
```

These cover the fallback conversation state machine and actual assist-loop
progress updates, including quest offers and definitive completion evidence.

The Area Tasks browser checks run with Playwright and Chromium installed:

```sh
node tests/area-tasks-browser.cjs
```

Optional environment variables: `PLAYWRIGHT_MODULE_PATH` for a bundled Playwright
module, `CHROME_PATH` for an existing Chrome executable, and `TEST_OUTPUT_DIR` for
preview screenshots (otherwise the OS temporary folder is used). The test serves
the app on a temporary loopback port, uses isolated browser storage, blocks wiki
requests and checks manual progress, filters, notes, reload persistence, tier
completion, undo, separate backups, quest-data preservation and narrow layouts.

Additional image-reader and browser-worker checks were performed against
private user-supplied screenshots. Those full screenshots contain player/chat
information and are deliberately not included. Small generic interface anchors
used by the readers are included in dialog-frame.js and completion-frame.js.

Dialogue Auto was confirmed in live Alt1 on the tested 100% interface setup.
The v4.3 worker fix was tested in browsers from HTTP and file-backed origins;
live Alt1 verification of that latest worker fix is still pending.

Ironman order: `node tests/ironman-order.cjs` covers table parsing, notes/miniguide exclusion, duplicate suppression, unlisted quests and independent cache expiry. `node tests/ironman-order-browser.cjs` verifies the option, displayed order, persisted selection and explanatory note. Uses the same Playwright/Chrome environment as the Area Tasks browser checks.

Pathway sync: `node tests/pathway-sync.cjs` checks quest/level metadata and conservative completion. An optional wiki-file argument validates the live source. `node tests/pathway-sync-browser.cjs` checks inferred ticks, errands, displayed levels and persisted manual unticks.
