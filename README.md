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
js/live.js             sends her screen to the watch page (live view)
js/vendor/             PeerJS and rrweb, the two free libraries the live view uses

watch/                 the family's watch page: open this on the laptop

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
| `?live=off` | Stop this device from sending to the watch page, remembered on this device. Use it on your own phone while testing. `?live=on` undoes it. |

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

## Live view for the family

Open `https://north-pole-workshop.github.io/watch/` on your laptop and leave it open. As soon as
she opens the quest on her phone, her screen appears in a phone frame: every card flip, tap,
win dialog and unwrap, with confetti on the laptop and a running "so far" list next to it.
Connect the laptop to a TV if you can.

While the watch page is connected, her screen shows a small "Live with the family" badge,
so she knows. Only the quest's own pages are shared, never the rest of her phone.

**How it works.** Her page and the watch page connect directly with WebRTC through
[PeerJS](https://peerjs.com). PeerJS's free cloud service only introduces the two devices.
If a direct connection isn't possible, it relays through PeerJS's free TURN server. Nothing
passes through a server you'd need to sign up for, and nothing is stored. [rrweb](https://github.com/rrweb-io/rrweb)
sends the page's HTML and each change to it, and the watch page rebuilds it, so it's sharp at
any size and uses very little data. New games you add are watchable automatically.

The connection name is `live.room` in `js/config.js`. Only one watch page can hold it at a time.

**Practice before the day:**

1. On the laptop, open the watch page in one window and the quest in another. Resize the quest
   window narrow like a phone. Your play should show up in the watch page.
2. Then try your phone on **mobile data** (Wi-Fi off) with the laptop on Wi-Fi. That's the
   hardest case for the connection. If it works there, it'll work from her house.
3. Afterwards, open `?reset` on your phone, and `?live=off` if you'll keep playing on it.

**If the phone never connects** on some network, add a free TURN relay in `js/config.js`.
For example, sign up at [ExpressTURN](https://www.expressturn.com) (free tier), then:

```js
iceServers: [
  { urls: "stun:stun.l.google.com:19302" },
  {
    urls: [
      "turn:relay1.expressturn.com:3478?transport=udp",
      "turns:relay1.expressturn.com:443?transport=tcp",
    ],
    username: "YOUR_USERNAME",
    credential: "YOUR_PASSWORD",
  },
],
```

**Plan B on the day:** if anything acts up, she can share her screen in a WhatsApp, FaceTime
or Google Meet video call instead.

**Testing the live view without the internet** (optional): run your own PeerJS server with
`npx peer --port 9000`, and add `server: { host: "localhost", port: 9000, path: "/", secure: false }`
to the `live` block in `js/config.js`. Remove it again before pushing.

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
- PeerJS and rrweb are MIT licensed (see `js/vendor/LICENSES.txt`).
