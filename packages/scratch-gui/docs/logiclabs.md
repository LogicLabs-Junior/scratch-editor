# LogicLabs build of the editor

This copy of `scratch-gui` is branded for LogicLabs. It differs from upstream only in what is listed here.

- Name, logo, favicon and default character are LogicLabs placeholders. The six Scratch characters named in `TRADEMARK`
  (Cat, Gobo, Pico, Nano, Tera, Giga) are removed from the sprite and costume libraries.
- The text-to-speech and translate extensions are removed, because they send what the student types to the
  Scratch Foundation's servers. Links to scratch.mit.edu are removed. The compatibility test and site
  maintenance pages are removed.
- Library assets are served from the build's own host, not the Foundation's. Fill a folder with
  `npm run library-assets -- <folder>` and serve it at `library-assets/` beside the editor, or set
  `LIBRARY_ASSET_HOST` at build time to another address.
- `src/playground/logiclabs-bridge.js` answers the web app's `postMessage` messages
  (logiclabs-app `docs/scratch-editor.md`). It talks only to the app's origin, `https://learn.logiclabsjc.com` unless
  `LOGICLABS_APP_ORIGIN` is set at build time. When the editor is framed with no referrer it assumes that origin;
  when the referrer names another origin the bridge stays off.
- `static/about.html` is the About page.

## Releases and upgrades

- `release/v16.1.0` is Scratch's `v16.1.0` release (commit `d980fd7`) and nothing else. LogicLabs changes are
  pull requests into it.
- Each build of ours is tagged on that branch as `v16.1.0-ll.1`, then `ll.2` and so on. The web app and the deploy
  pin to our tag, so the live code is always known.
- To move to a new Scratch release such as v16.2.0, cut `release/v16.2.0` from Scratch's tag, cherry-pick the
  LogicLabs commits onto it, and tag the result `v16.2.0-ll.1`. Keeping our changes small keeps this easy.
