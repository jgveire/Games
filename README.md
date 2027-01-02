# Games

Classic games for your phone: one installable web app that also works offline, in Dutch and English.

| Folder | Contents |
| --- | --- |
| `index.html`, `menu/` | The menu |
| `tic-tac-toe/` | Tic-tac-toe, against the computer or with two players |
| `dots-and-boxes/` | Dots and Boxes (Kamertjes verhuren), against the computer or with two players |
| `space-rocks/` | Space Rocks: shoot the rocks before they hit your ship |
| `star-patrol/` | Star Patrol: fly over ever stranger worlds, with a boss at the end of each mission |
| `shared/` | Look, settings dialog, language, sound and storage for all games |
| `deploy/` | Runs the published image on the Statler server |

## Commands

```bash
npm install
npm run dev              # http://localhost:5173
npm run dev -- --host    # also reachable from a phone on the same Wi-Fi
npm run check            # types
npm test
npm run build            # into dist/
npm run preview          # serves dist/, including offline support
```

Installing the app and playing offline need HTTPS (or localhost), so they don't work over Wi-Fi with `--host`.

## Adding a game

1. Create a folder with its own `index.html`; the build finds it by itself.
2. Add a link to it in `index.html` and its name to `menu/texts.ts`.
3. Add its icon to `public/icons/`, as an SVG for the browser tab and a PNG of 512×512 for the preview of a shared
   link, and name both in the head of its page, like the other games do.
