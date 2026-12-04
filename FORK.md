# RS3 Quest Helper: Assist fixes

An unofficial fork of [Kiddsh9331/rs3-quest-helper](https://github.com/Kiddsh9331/rs3-quest-helper). Current patch version: **4.16**.

## Changes

- v4.16: the full Ironman pathway now recognises synced quest completions and explicit training targets. Mixed quest/errand rows show partial quest progress; shopping, travel and unlocks remain manual. Manual unticks override inferred completion and persist. Old pathway cache entries refresh without invalidating other quest caches or progress.

- v4.15: add a separate Ironman pathway quest order from the wiki Efficient Ironman Pathway Guide. Read quest icons from main activity cells only, ignore training rows/notes/miniguides, deduplicate quests, and place unlisted quests last. Cache independently for one day. The pinned full guide retains the training and gathering steps.

- v4.14: extend location/activity groups to all 619 tasks across all 13 areas, with NPC directions and existing in-helper information links. Multi-location tasks, mobile NPCs and generated dungeon rooms are labelled explicitly; wiki order remains available.

- v4.13: audit all 52 tier tables and 620 individual task pages after the
  2 December 2026 update. Exclude the retired Herald the Dawn entry, leaving
  619 tasks. Its replacement is A Brief Beef; previous completion and notes
  migrate automatically and old backups map to the replacement. Clarify that
  only the cow field east of the River Lum counts.
- Catalogue builds now check source pages for historical/deleted-content flags
  instead of trusting aggregate table membership. Use
  `python tools/build-area-tasks.py --refresh` to bypass the build cache.

- v4.13: local OCR of visible task-completion chat messages while Area Tasks is
  open. Exact catalogue-name matching, replay suppression, undo, left/right
  bottom chat selection, an automatic-watch toggle and a manual Scan now button.

- v4.13: add a manual Area Tasks tracker with 620 tasks across 13 areas and
  52 tiers, descriptions, requirements, wiki notes, personal notes, search,
  completion filters, confirmed whole-tier completion and undo.

### Area Tasks

Choose **Area Tasks** beside Quests. Pick an area and difficulty, then tick
tasks you have completed in game. **Mark tier complete** needs a second click
and can be undone. **Hide completed** only hides your marked tasks; this version
does not scan achievement lists or call WikiSync. Quest syncing stays separate.

**Auto-mark from chat** is on by default. Keep Area Tasks open and the game's
chat visible in the selected bottom corner. Only a complete system message
matching a single catalogue task is accepted. Completion popups are not needed.
Use **Scan now** for a one-off scan or disable the toggle for manual-only
tracking. Recognition is local; screenshots are not uploaded. The first scan
loads the OCR worker. This reads visible recent messages, not completion history.

Task progress and personal notes are saved locally. Use **Import / export task
progress** for task backups; the existing quest backup does not contain them.
Import adds completion and preserves existing notes. Wiki text is adapted from
the RuneScape Wiki under CC BY-NC-SA 3.0, with source links in the tracker and
each task's full guide. Refresh the bundled catalogue with Python's standard
library using `python tools/build-area-tasks.py`.

- v4.13: migrate quest syncing to Jagex's Adventurer's Log API, accepting its
  quest-ID map and eligibility fields; retain local completion overrides.
- v4.13: read changed dialogue fonts with local Tesseract OCR when the original
  bitmap font reader fails. Pixel-keyed results prevent stale menu evidence.

- Modern dialogue-option detection when the original frame reader fails.
- NPC/player portrait replies and explicit quest-offer tracking for dialogue Auto.
- Reward-window text recognition that matches the open quest and completes its remaining steps independently of dialogue Auto.
- A real quest-point reward requirement for Hazeel Cult to reject its fake finish.
- Visible version label, reload button and Auto diagnostics.
- Local reward OCR that also works when Alt1 caches the page under a file address.

Walking, combat and item interactions remain manual. Dialogue Auto was confirmed
in live Alt1 on the tested setup. The latest v4.13 worker fix passes browser tests
from HTTP and file-backed origins, but live Alt1 confirmation is pending.

## Hosted installation

Open https://mcgowanandrew1993.github.io/rs3-quest-helper-assist-fix/index.html
in Alt1's browser and use the Add to Alt1 banner. The installed app is named
**RS3 Quest Helper - Assist Fix** and displays **Assist Fix v4.13**.
No local server is required for the hosted installation.

Before switching from the local app, export progress in its settings. Import
that backup in the hosted app and restore your preferred settings, then remove
the old Dialogue Test app from Alt1. Settings do not transfer automatically.

## Optional local installation

1. Install [Alt1 Toolkit](https://runeapps.org/alt1) and [Node.js LTS](https://nodejs.org/).
2. Download the repository with **Code → Download ZIP** and extract it.
3. Run **Start helper.cmd**, or run `node server.cjs` in the repository folder.
4. In Alt1's browser open **http://127.0.0.1:8765/index.html**, then use the Add to Alt1 banner.
5. Open **RS3 Quest Helper - Dialogue Test** and allow pixel/overlay permissions. Keep the local server running while using it.

Use RuneScape interface scaling at 100%. Turn on Assist for highlighting and
reward detection, and Auto for dialogue-step progression. Recognition stays on
your computer; screenshots are not sent to an external OCR service.

Progress/settings are saved locally. When moving between website addresses,
export progress from the previous app and import it into this one. Website
origins do not share saved progress automatically.

GitHub Pages is not enabled as part of creating this fork. The upstream Pages
workflow remains owner-restricted; use the local installation above for now.

## Credits and licensing

The original code, commit history and README credits are retained. Quest content
comes from the RuneScape Wiki; screen-reading libraries are Skillbert's Alt1
libraries. Tesseract.js, Tesseract.js-core and the English tessdata_fast model
have their notices in [ocr/THIRD-PARTY.md](ocr/THIRD-PARTY.md).

The upstream snapshot had no top-level licence file. This fork does not assign
a new licence to upstream code; component-specific notices continue to apply.

See [CHANGES.md](CHANGES.md) for the patch history and [tests](tests/README.md)
for the regression checks.

Area Tasks v4.13: Lumbridge location groups, NPC directions and in-helper wiki information. Requirements badges compare structured wiki levels/quests with the combined Jagex player-data sync. Unknown, alternative and boost conditions remain explicitly unconfirmed. Use Quests → Sync to refresh levels and quests. Task progress and notes remain separate.
