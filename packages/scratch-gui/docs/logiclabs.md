# LogicLabs build of the editor

This copy of `scratch-gui` is branded for LogicLabs. It differs from upstream only in what is listed here.

- The name, logo, icons, favicon, default character and default sound are ours. No mark listed in `TRADEMARK` is shown:
  the Cat, Gobo, Pico, Nano, Tera and Giga are out of the sprite and costume libraries, the loading messages and the
  icons, the cat blocks theme is off, and two sounds with Scratch in their name are renamed.
- 15 of the 30 tutorials are kept, as pictures. The others show those characters or the Scratch logo, need a removed
  extension, or need a camera or microphone, which our server blocks. The videos are removed because they play from
  another company's website. `add-sprite.png`, `add-backdrop.png` and `pong-select-ball.png` in
  `src/lib/libraries/decks/steps/` are our own screenshots of this editor.
- The text-to-speech and translate extensions are out of the extension library, because they send what the student types
  to the Scratch Foundation's servers. An opened project can still contain their blocks, so `scratch-vm` sends nothing
  either: speak is silent and translate returns the same words.
- Links to scratch.mit.edu and the compatibility test and site maintenance pages are removed.
- Library assets are served from the build's own host, not the Foundation's. Fill a folder with
  `npm run library-assets -- <folder>` and serve it at `library-assets/` beside the editor, or set
  `LIBRARY_ASSET_HOST` at build time to another address.
- `src/playground/logiclabs-bridge.js` answers the web app's `postMessage` messages
  (logiclabs-app `docs/scratch-editor.md`).
- `static/old-browsers.js` adds the functions Chrome 90 does not have. It runs before the editor, because without it the
  editor stops with an error while it starts.
- `src/playground/start-screen.html` and `start-screen.js` are what a student sees while the editor downloads: a few
  words, a small jumping game, and "Try again" when the download fails. The build writes both into `index.html` itself,
  so they show before anything else arrives. They go as soon as the editor is on the page. The loading screen
  (`src/components/loader/loader.css`) has the same darker blue.
- `static/about.html` is the About page. It opens from the About menu, also when a project is read only. Its list of
  changes and logiclabs-app `docs/scratch-editor.md` must say the same thing.

`test/unit/util/trademarks.test.js` checks the libraries, the messages, the theme and the tutorials. A test cannot see
what a picture shows, so look at every new picture that comes with a Scratch release.

## Licence files

The build puts these in `static/licences/`, and the About page links to them:

| File | Where it comes from |
| --- | --- |
| `AGPL-3.0-only.txt`, `Apache-2.0.txt` | `LICENSES/` |
| `TRADEMARK.txt` | `TRADEMARK` |
| `changes.txt` | `LOGICLABS-CHANGES.md`, written by `npm run logiclabs-changes` |
| `third-party.txt` | `scripts/third-party-licences.js`, from the packages in that build |

The build also puts the commit, and the release tag if there is one, in the About page's source link. So build a release
from its tag, in a clean clone.

## What the build downloads

`npm ci` takes packages from the npm registry, and one file from `downloads.scratch.mit.edu`: the micro:bit program
`scratch-microbit-1.2.0.hex` (`scripts/prepare.mjs`). Its SHA-256 is
`6a0cc7c2927ef53c8a8e8e26b8df06778f0a9896af49a98b285f51fff58c53e2`. Everything else is in this repository.

## Releases and upgrades

- `release/v16.1.0` is Scratch's `v16.1.0` release (commit `d980fd7`) and nothing else. LogicLabs changes are
  pull requests into it.
- Each build of ours is tagged on that branch as `v16.1.0-ll.1`, then `ll.2` and so on. The web app and the deploy
  pin to our tag, so the live code is always known.
- To move to a new Scratch release such as v16.2.0, cut `release/v16.2.0` from Scratch's tag, cherry-pick the
  LogicLabs commits onto it, and tag the result `v16.2.0-ll.1`. Keeping our changes small keeps this easy.

### Making a release

1. In the pull request, run `npm run logiclabs-changes` and commit `LOGICLABS-CHANGES.md`.
2. After the merge, tag the release branch, clone the repository fresh at that tag, and run `npm ci`.
3. Build the packages in the order the root `package.json` lists them, with `NODE_ENV=production`. For this package run
   `NODE_ENV=production npm run build:dev`, which writes the editor to `build/`.
4. Pack `build/` without `standalone.html`, `blocks-only.html`, `player.html` and their scripts (`guistandalone.*`,
   `blocksonly.*`, `player.*`). They are pages for testing and have no About menu.
5. Run `npx playwright test logiclabs-bridge start-screen` on that build. The first opens, changes, saves and reopens a
   project the way the web app does. The second holds back and cuts the download.
6. Open the About page from the packed files and check that it names the new tag and that every link opens.
