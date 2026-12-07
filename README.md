# A Secret Santa quest

A small static site: a cosy living room with presents hidden around it. She finds each one,
pulls it out of its hiding spot, and wins a minigame to unwrap it. The minigames are four
baking steps that together make a batch of gingerbread cookies.
No build step, no frameworks, just HTML, CSS and JavaScript modules served by GitHub Pages.

## What's where

```
index.html             the hub: the living room (the drawing is inline SVG in here)
404.html               shown for any address that doesn't exist
manifest.webmanifest   name and icon if she adds it to her home screen
.nojekyll              tells GitHub Pages to serve files as-is (keep it)

css/style.css          shared look: colors, fonts, buttons, dialogs
css/room.css           the living room: layout, animations, presents and their states
js/config.js           <- the file you edit: her name, presents, games, reveals
js/room.js             hiding spots (where each present hides and lands) and the present drawing
js/hub.js              the room's behaviour: grabbing, pulling out, unwrapping
js/photos.js           fills every photo spot from config.photos (and the album list)
js/memories.js         the photo album, snow globe, secret envelope and the cat
js/door.js             the front door she knocks on at the start of each visit
js/room-life.js        lamp, sleigh, fire, ornament notes, music box, stocking names
js/runaways.js         the five runaway gingerbread cookies
js/finale.js           the grand finale and the certificate (and saving it as a picture)
js/audio.js            all music and sound effects, made in the browser
js/cheers.js           the family's cheers popping up on her screen, and her hugs back
js/progress.js         saves progress in the browser (localStorage)
js/game-kit.js         what every game imports: setupGame(), win(), shuffle()
js/confetti.js         the confetti burst
js/live.js             sends her screen to the watch page (live view)
js/vendor/             PeerJS and rrweb, the two free libraries the live view uses

watch/                 the family's watch page: open this on the laptop

games/kitchen/         shared kitchen for the baking games: chef cat, cookies, utensils, helpers
games/mix/             1. Mix the dough (ingredients into the bowl, stir with the wooden spoon)
games/roll/            2. Roll and cut (rolling pin, then cookie cutters)
games/bake/            3. Bake (oven timing, then the wooden spatula and cooling rack)
games/decorate/        4. Decorate, the grand finale (icing, candy, sprinkles, the platter)
games/memory/          an extra game you can add back (see "The baking games")
games/template/        a starter to copy for each new game

assets/                icons, link preview image, fonts (+ their licenses)
photos/                <- her photos go here (see photos/README.txt for the file names)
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
| `?dev` | Dev mode for this tab: a **Win now** button in games, plus **Reset progress**, **Find all** and **Unwrap all** in the room. It also lets you open locked games. |
| `?dev=off` | Leave dev mode. |
| `?reset` | Clear all progress on this device. |
| `?door` | Show the front door again (normally once per visit). |
| `?live=off` | Stop this device from sending to the watch page, remembered on this device. Use it on your own phone while testing. `?live=on` undoes it. |

## Setting up the quest

Everything is in `js/config.js`:

- `recipientName` and `fromName` fill in the greeting and sign-off.
- `catName` is the cat on the armchair, who is also the chef in the baking games ("Nutmeg").
- `stockings` are the names on the three stockings; `"{name}"` is her name.
- `sequential: true` means present 2 unlocks after present 1, and so on.
- Each present has an `id`, a tag `title`, a wrapping `color`, a hiding `spot`, a `game`
  folder (or `null` while you're still building it) and the `reveal` note she reads.

Don't rename a present's `id` once she's started, or that present locks again.

## The living room

The room has six hiding spots: `couch` (peeking over the back), `tree` (under the lowest
branches), `stocking` (sticking out of a stocking on the mantel), `armchair`, `curtain`
and `table` (under the tablecloth). Pick one per present with `spot` in `js/config.js`.

How it plays:

1. The first time, a note explains that the presents are hidden.
2. Presents she can take sparkle now and then. She **grabs one and pulls**: it stretches,
   then pops free and hops out onto the rug with a gift tag. A plain tap only tugs it and
   says "Grab it and pull it out!".
3. Presents that aren't available yet are **stuck**: they barely budge and say so. With
   `sequential: true`, only the next present in order comes loose.
4. Tapping a present on the rug opens its game. Winning brings her back to the room, where
   it unwraps with confetti and the note opens. Found presents stay out on later visits.

On phones the room is wider than the screen and she swipes to look around (a hint shows
the first time). On laptops and landscape tablets the whole room fits.

To move a hiding spot or where presents land, edit the numbers in `js/room.js` (each
spot's `zone` is the invisible area she can grab). The drawing itself is plain SVG in
`index.html`: each `slot-*` group sits just behind the furniture that hides its present.

## Extras that make the room come alive

- **The front door.** Each visit starts outside the house, at a green door with her name
  on the welcome mat. She taps to knock, the door swings open and she walks in. That first
  tap also switches the sound on, since phones only allow sound after a tap.
- **Runaway gingerbread.** Five little gingerbread cookies are hiding in the room: by the
  sign, in the wreath, on the lamp, hanging on the tree and outside the window. Tapping one
  catches it (the count is in the top bar). Catch all five and they line up on the mantel.
- **Things to poke:** the lamp switches the room to cozy evening light, the window sends
  Santa's sleigh past the moon (it also flies by now and then), the fire roars and throws
  sparks, every ornament on the tree plays a note, and the music box on the side table turns
  the music on and off. The cat wakes up and purrs.
- **The grand finale.** After the last present and the secret letter (or straight after the
  last present if there's no secret), the lamp goes off, snow falls inside the room and a
  banner says Merry Christmas. Then a framed "Master Gingerbread Baker" certificate appears
  on the wall above the armchair, listing her stars and the runaways she caught. "Save
  picture" saves it to her phone (or shares it straight to WhatsApp and the like).
- **Play again.** An unwrapped present's note shows her best stars and a "Play again"
  button, so she can go for three stars. The certificate always shows her best.

## Sound

Music-box versions of three carols play in the background (Jingle Bells, We Wish You a
Merry Christmas and Silent Night, all public domain), with sound effects for everything.
It's all synthesised in the browser by `js/audio.js`, so there are no audio files.

- The speaker button (top bar in the room, next to Back in the games) turns all sound and
  vibration off. The music box in the room turns just the music on or off.
- Nothing plays until her first tap (knocking on the door). That's a browser rule.
- On iPhones with iOS 17 or later, sound plays even with the silent switch on. On older
  iPhones it follows the switch, so tell her to flip it if she hears nothing.
- Android phones also give a little buzz for big moments.

## Her photos, the album and the surprise

Photo spots, each showing a painted winter scene until you add a photo:

| Where | File (in `photos/`) |
| --- | --- |
| The big framed photo above the couch | `wall.jpg` |
| The little frame on the mantel | `mantel.jpg` |
| Inside the snow globe on the windowsill | `globe.jpg` |
| A pinned polaroid in each baking game, also shown big when she wins it | `mix.jpg`, `roll.jpg`, `bake.jpg`, `decorate.jpg` |
| Extra photos that only appear in the album | `album-1.jpg`, `album-2.jpg`, `album-3.jpg` |

Names and captions are set under `photos` in `js/config.js`; add as many album photos as
you like there. Open the site with `?dev` to see which file each empty spot is waiting for.
Keep photos around 1200 px wide so they load quickly on her phone. The repository is public,
so the photos can be seen by anyone who finds it.

What she can do in the room:

- **Tap a photo frame** to open the photo album: every photo that exists, with captions.
  She swipes or uses the arrows to flip through.
- **Tap the snow globe** to see it up close, with her photo inside, and shake it.
- **Poke the cat** on the armchair. She opens her eyes and says something.
- **The secret.** The album's last page says something is hidden behind the big picture
  frame. Once every present is unwrapped (`afterAllPresents`), she can peek: the frame
  tips crooked and an envelope flutters down onto the couch. Tapping it opens your secret
  note, with an optional video (for example the whole family saying Merry Christmas).
  Right after the last present, the frame wiggles to point her at it. The envelope stays on
  the couch afterwards, so she can read it again.

Write the note under `secret` in `js/config.js`. For a video, put a short `.mp4` in `photos/`
and set `video: "photos/message.mp4"`. The family sees all of it on the watch page too.

## The baking games

Each present is one step of the recipe, in order. A chef cat explains each step and cheers
her on, and every game ends with a star rating (1 to 3) in the win message. Nobody can fail:
a dark tray just gets swapped for a fresh one.

| Step | What she does | Stars for |
| --- | --- | --- |
| Mix the dough | Drags (or taps) six ingredients into the bowl, then stirs in circles with a wooden spoon | Speed |
| Roll and cut | Slides the wooden rolling pin up and down until the dough reaches the dashed line, then picks cutters and stamps six cookies | Speed |
| Bake | Taps "Take them out!" when the oven needle is in the golden zone (two trays, the second faster), then slides each cookie onto the cooling rack with the wooden spatula | Timing |
| Decorate | Traces the dotted icing line, taps on candy eyes and buttons, shakes on sprinkles; then her six cookies appear on a platter | Speed |

The shapes she cuts in "Roll and cut" are remembered, so the same cookies go into the oven
and onto the final platter.

**Making a game easier or harder:** each game's numbers are at the top of its `.js` file,
for example `TURNS_NEEDED` in `games/mix/mix.js`, `ROLL_NEEDED` in `games/roll/roll.js`,
`GOLDEN` and `SPEEDS` in `games/bake/bake.js`, and `NEEDED` (how much icing) in
`games/decorate/decorate.js`. The star thresholds are the `starsFor(seconds, three, two)` calls.

**Testing them:** add `?dev` to skip a game with **Win now**, or to open a game that's still
locked. With `sequential: true`, opening a locked game normally sends her back to the room.

**Adding the memory game back:** add a present with `id: "memory"` and
`game: "games/memory/"` to `js/config.js`, and give it a free spot like `"curtain"`.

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

For another kitchen-style game, copy one of the baking games instead: they use the shared
`games/kitchen/` kit (`setupKitchen("your-id")`, `chef.say()`, `meter()`, `track()` for touch).

Tips for phone-friendly games:

- Use `<button>`s or `pointerdown` events. Both work for touch and mouse.
- Size things with `%`, `vw`/`vh`, or `min()`/`clamp()` so they fit any screen.
  `games/memory/memory.css` shows a board that always fits without scrolling.
- `.game-page` already stops accidental text selection and double-tap zoom on buttons.
- Draw with SVG or HTML rather than `<canvas>`, so the family's watch page can show it.

## Live view for the family

Open `https://north-pole-workshop.github.io/watch/` on your laptop and leave it open. As soon as
she opens the quest on her phone, her screen appears in a phone frame: every card flip, tap,
win dialog and unwrap, with confetti on the laptop and a running "so far" list next to it.
Connect the laptop to a TV if you can.

While the watch page is connected, her screen shows a small "Live with the family" badge,
so she knows. Only the quest's own pages are shared, never the rest of her phone.

**Cheer her on.** The watch page has buttons for hearts, applause and the like, a few quick
phrases ("You can do it!") and a box to type a short message. They pop up on her screen
while she plays. When she's reading a note and the family is watching, she gets a "Send the
family a hug" button, which fills the laptop with hearts.

**Sound on the laptop.** Click "Sound off" in the top bar to switch on sound effects for
her big moments (finding presents, winning, unwrapping, the finale).

**How it works.** Her page and the watch page connect directly with WebRTC through
[PeerJS](https://peerjs.com). PeerJS's free cloud service only introduces the two devices.
If a direct connection isn't possible, it relays through PeerJS's free TURN server. Nothing
passes through a server you'd need to sign up for, and nothing is stored. [rrweb](https://github.com/rrweb-io/rrweb)
sends the page's HTML and each change to it, and the watch page rebuilds it, so it's sharp at
any size and uses very little data. New games you add are watchable automatically. The family
also sees her looking around the room, and the list says where she found each present.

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
  she starts over there. Dev mode's **Find all** and **Unwrap all** can help catch her up.
- Missing photos show up as 404 errors in the browser's developer console. That's expected
  and harmless: the painted placeholder shows instead.
- Testing on your own phone? Open the site with `?reset` afterwards so she starts fresh,
  and `?live=off` so your phone doesn't send to the watch page.
- The link preview image URL in `index.html` (`og:image`) includes the site address.
  Update it if the organization name changes.
- Fonts are Grandstander and Caveat from Google Fonts, self-hosted under the
  SIL Open Font License (see `assets/fonts/`).
- PeerJS and rrweb are MIT licensed (see `js/vendor/LICENSES.txt`).
