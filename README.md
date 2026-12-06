# A Secret Santa quest

A small static site: a shelf of wrapped presents, each unlocked by winning a minigame.
No build step, no frameworks, just HTML, CSS and JavaScript modules served by GitHub Pages.

## What's where

```
index.html             the hub with the presents
404.html               shown for any address that doesn't exist
manifest.webmanifest   name and icon if she adds it to her home screen
.nojekyll              tells GitHub Pages to serve files as-is (keep it)

css/style.css          shared look: colors, fonts, buttons, presents, dialogs
js/config.js           <- the file you edit: her name, presents, games, reveals
js/hub.js              draws the presents and plays the unwrap moment
js/progress.js         saves progress in the browser (localStorage)
js/game-kit.js         what every game imports: setupGame(), win(), shuffle()
js/confetti.js         the confetti burst

games/memory/          a finished example game
games/template/        a starter to copy for each new game

assets/                icons, link preview image, fonts (+ their licenses)
```

## Run it on your computer

JavaScript modules don't load when you double-click `index.html`, so use a tiny local server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

**Trying it on your phone or tablet before pushing:** connect to the same Wi-Fi, run

```bash
python3 -m http.server 8000 --bind 0.0.0.0
```

and open `http://<your-computer's-local-IP>:8000` on the phone. Or just push and open the live site.

## Handy URL extras

| Add to the URL | What it does |
| --- | --- |
| `?dev` | Dev mode for this tab: a **Win now** button in games, plus **Reset progress** and **Unwrap all** on the hub. It also lets you open locked games. |
| `?dev=off` | Leave dev mode. |
| `?reset` | Clear all progress on this device. |

## Setting up the quest

Everything is in `js/config.js`:

- `recipientName` and `fromName` fill in the greeting and sign-off.
- `sequential: true` means present 2 unlocks after present 1, and so on.
- Each present has an `id`, a tag `title`, a wrapping `color`, a `game` folder
  (or `null` while you're still building it) and the `reveal` note she reads.

Don't rename a present's `id` once she's started, or that present locks again.

## Adding a game

1. Copy `games/template/` to a new folder, e.g. `games/snowball/`.
2. In the new `game.js`, set `GAME_ID` to a present's `id` from `config.js`.
3. In `config.js`, set that present's `game` to `"games/snowball/"`.
4. Build the game. When she wins, call:

   ```js
   game.win({ heading: "You did it!", message: "Any line you like." });
   ```

   That saves progress, shows the win dialog with confetti, and its button takes her
   back to the hub, where the present unwraps and the reveal note opens.

Tips for phone-friendly games:

- Use `<button>`s or `pointerdown` events. Both work for touch and mouse.
- Size things with `%`, `vw`/`vh`, or `min()`/`clamp()` so they fit any screen.
  `games/memory/memory.css` shows a board that always fits without scrolling.
- `.game-page` already stops accidental text selection and double-tap zoom on buttons.
- For drawing or physics games, a `<canvas>` sized to its container works well.

## Publishing changes

```bash
git add .
git commit -m "Add snowball game"
git push
```

GitHub Pages updates a minute or two after each push (check the **Actions** tab).
Browsers may keep the old version for up to 10 minutes, so test in a private tab if
a change doesn't show up.

## Good to know

- Progress lives in the browser on her device. If she switches from phone to laptop,
  she starts over there. Dev mode's **Unwrap all** can help catch her up.
- The link preview image URL in `index.html` (`og:image`) includes the site address.
  Update it if the organization name changes.
- Fonts are Grandstander and Caveat from Google Fonts, self-hosted under the
  SIL Open Font License (see `assets/fonts/`).
