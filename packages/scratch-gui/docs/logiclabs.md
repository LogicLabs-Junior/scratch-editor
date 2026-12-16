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
  (logiclabs-app `docs/scratch-editor.md`).
- `static/about.html` is the About page.
