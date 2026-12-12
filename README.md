# A Secret Santa quest: "Wat zou het worden?"

A small static site: a cosy living room with presents hidden around it. Every present holds
a minigame about something on her wish list, and she can play them in any order. Winning a
game doesn't give her the real present, only a question mark and a hint. The wish list on
the wall fills up with "Houten keukengerei?" and the like, and the question keeps growing:
which of these does she actually get? Once every game is played she guesses, and then you
open the big present from the family's laptop, at the moment you choose.
No build step, no frameworks, just HTML, CSS and JavaScript modules served by GitHub Pages.

**No popups to close.** Everything happens in the room itself: tap something and the camera
zooms in on it; Kaneel the cat says what's what in little speech bubbles that go away by
themselves; hints grow out of the opened presents and fly onto the wish list on the wall;
games end with a ribbon that carries on by itself; and going in and out of a game wraps the
screen in that present's paper. See "No popups: how the room talks to her" below.

Everything she and the family see on the site is in Dutch. This README and the code comments
are in English.

## What's where

```
index.html             the hub: the living room (the drawing is inline SVG in here)
404.html               shown for any address that doesn't exist
manifest.webmanifest   name and icon if she adds it to her home screen
.nojekyll              tells GitHub Pages to serve files as-is (keep it)

css/style.css          shared look: colors, fonts, buttons, the win ribbon, the wrapping paper
css/room.css           the living room: layout, animations, presents, Kaneel, camera, big question
js/config.js           <- the file you edit: her name, the presents, hints and the reveal
js/room.js             hiding spots (where each present hides and lands) and the present drawing
js/hub.js              the room's behaviour: grabbing, pulling out, unwrapping, Kaneel's welcome
js/camera.js           zooms the room in on what she taps (instead of opening popups)
js/companion.js        Kaneel's speech bubbles at the top of the screen
js/hints.js            the hint card that grows out of an opened present
js/wishlist.js         her wish list, taped to the wall (it writes itself)
js/transition.js       the wrapping paper between the room and the games
js/question.js         the ending: the big question, her guess and the reveal
js/photos.js           fills every photo spot from config.photos
js/memories.js         photos in the frames, the snow globe, the secret envelope and the cat
js/door.js             the front door she knocks on at the start of each visit
js/room-life.js        lamp, sleigh, fire, ornament notes, music box, stocking names
js/runaways.js         the five runaway gingerbread cookies
js/finale.js           the celebration after the reveal, and the certificate on the wall
js/audio.js            all music and sound effects, made in the browser
js/cheers.js           the family's cheers popping up on her screen, and her hugs back
js/progress.js         saves progress in the browser (localStorage)
js/game-kit.js         what every game imports: setupGame(), win(), showRibbon(), shuffle()
js/confetti.js         the confetti burst
js/live.js             sends her screen to the watch page (live view)
js/vendor/             PeerJS and rrweb, the two free libraries the live view uses

watch/                 the family's watch page: open this on the laptop

games/bakken/          Kerstbakkerij, the baking game: four steps on one page
games/kitchen/         the chef cat, cookies, wooden utensils and touch helpers it uses
games/template/        a starter to copy for each new game
games/memory/          a finished example game (memory) you can use or copy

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
| `?dev` | Dev mode for this tab: a **Nu winnen** (win now) button in games, plus **Opnieuw beginnen** (reset progress), **Alles vinden** (find all), **Alles uitpakken** (unwrap all) and **Finale** (every game played, ending from the start: the big question) in the room. On a phone they fold away behind a small **Dev** button in the corner. It also lets you open games that aren't ready. |
| `?dev&step=3` | In the baking game: start at step 3 (handy while tuning one step). |
| `?dev=off` | Leave dev mode. |
| `?reset` | Clear all progress on this device. |
| `?door` | Show the front door again (normally once per visit). |
| `?live=off` | Stop this device from sending to the watch page, remembered on this device. Use it on your own phone while testing. `?live=on` undoes it. |

## Setting up the quest

Everything is in `js/config.js`:

- `recipientName` ("Mare") and `fromName` ("je Secret Santa") fill in the greeting, the
  sign-off on the letter, the door mat, the snow globe, the certificate and the watch page.
- `catName` is the cat on the armchair ("Kaneel"), who talks to her in the room and is
  also the chef in the baking game.
- `stockings` are the names on the three stockings; `"{name}"` is her name.
- `sequential: false` lets her play the presents in any order (`true`: one after another).
- Each present has:
  - `id`: a short name, also used to save progress
  - `title`: the game's name, shown on the gift tag
  - `wish`: the thing on her wish list it's about ("Houten keukengerei")
  - `real`: `true` if she actually gets it (only revealed at the very end)
  - `color` and `spot`: the wrapping paper and where it hides
  - `game`: its folder, or `null` while you're still making it
  - `hint`: the card that comes out of the present after she wins it, a teaser and not the answer
- `reveal`: what the big present shows at the end (see below).
- `secret`: the letter behind the frame, a last surprise after the reveal.

Right now there is one finished game (the baking game, `bakken`) and three placeholders
(`spel-2`, `spel-3`, `spel-4`) with `game: null`. In the room they stay stuck ("Wordt nog
ingepakt") until you give them a game. Delete the ones you don't need, or add more (the room
has six hiding spots). The ending only starts once every present has been played, so while
placeholders are left, use dev mode's **Finale** to try it.

Don't rename a present's `id` once she's started, or that present wraps itself up again.

## How "Wat zou het worden?" plays

1. **Kaneel says hello.** The first time, the cat tells her (in a few speech bubbles) that
   every present holds a game about something on her wish list, that she can play them in
   any order, and that what she really gets stays a secret until the end. Then the room
   glides over to a sparkling present.
2. **After each game** the present unwraps... and inside is a question mark. A hint card
   grows out of it with the thing from her list ("Van je verlanglijstje: Houten
   keukengerei?") and your teaser. After a moment (or a tap) the card flies to the wish list
   on the wall and the line writes itself, and Kaneel says how many presents are left.
3. **Her wish list** is a paper taped to the wall between the photo frame and the fireplace:
   every game she's played with its wish and a question mark, and "? ? ?" for the rest.
   Tapping it (or the list button in the top bar, which also counts the games) zooms in;
   tapping a line there has Kaneel repeat its hint.
4. **The big question.** After the last game a big present with a question mark drops into
   the room (which stays dimly visible behind it): "Alle spelletjes gespeeld! Maar wat krijg
   je nou écht?"
5. **Her guess.** She ticks the things she thinks she really gets ("Meer mag ook"), or taps
   "Ik heb geen idee!". The family sees her guess on the laptop.
6. **Your moment.** The big present waits for your sign: on the watch page a big button
   appears, "Maak het grote cadeau open", with her guess above it. Press it when you're ready
   (say, once everyone's gathered round, or right after you've told her on a call).
   Her phone plays a drumroll and the present bursts open.
   - If the watch page isn't connected, she opens it herself with a tap.
   - If the laptop drops out while she waits, she can open it herself straight away.
   - After 90 seconds without your sign, a small "Zelf openmaken" button appears, just in case.
   - Set `reveal.familyButton: false` to always let her open it herself.
7. **The reveal** shows `reveal.heading`, every present marked `real: true` (with "goed
   gegokt!" on the ones she guessed), how her guess did ("Je had er 1 van de 2 goed!"), your
   `reveal.message`, and a photo and/or video if you add them (`reveal.photo`,
   `reveal.video`, files in `photos/`). If you'd rather tell or show her yourself, leave
   out the message, photo and video and mark nothing real: it then says
   "Je Secret Santa vertelt het je nu!".
8. **The celebration.** "Vrolijk kerstfeest!" turns the lights down, snow falls inside, a
   banner says "Vrolijk kerstfeest, Mare!" and her certificate appears on the wall, and the
   camera goes over to look at it. Then the frame wiggles: the secret letter is the last
   little surprise.

Everything is saved, so a reload carries on where she was (her guess, the waiting present).
Afterwards the real ones on her wish list are circled in red with "Echt!", her guesses say
"jouw gok", and zooming in on the list offers "Bekijk de onthulling nog eens".

## No popups: how the room talks to her

There are no notes or windows with a close button. Instead:

- **The camera.** Tapping the photo frames, the snow globe, the wish list, the envelope or the
  certificate zooms the room in on it (`js/camera.js`). She zooms back out with "Terug" at the
  bottom, by tapping anywhere else in the room, or with Escape on a laptop. Extra buttons for
  that thing sit next to "Terug" ("Opslaan als foto" for the certificate, for example).
- **Kaneel** (`js/companion.js`) talks in little speech bubbles at the top of the screen. They
  go away by themselves after long enough to read; a tap skips to the next line. If she's
  been looking around for a while without finding anything, Kaneel points at a hiding spot
  (at most three times a visit).
- **Hint cards** (`js/hints.js`) grow out of the opened present, with a thin bar showing how
  long until they go by themselves. A tap anywhere puts it away (a fresh one flies to the wish
  list). Tapping the opened present again brings it back, with "Nog een keer spelen".
- **In the games** a win or a finished baking step shows a gift tag on a ribbon across the
  screen (`showRibbon()` in `js/game-kit.js`). Its button fills up and it carries on by itself
  (about 4 seconds between steps, 5 to 9 after a win, depending on how much there is to
  read). Tapping the tag itself stops the countdown if she wants a longer look.
- **Wrapping paper** (`js/transition.js`). Tapping a present to play wraps the screen in that
  present's paper, growing from the present; the game page tears it open. Coming back to the
  room works the same way. Each page has a one-line script in its `<head>` for this; keep it
  in new games (it's in `games/template/index.html`).
- The only full-screen moment left is the big question at the end, on purpose.

## Changing the words

All the text is Dutch. To reword something, search for it in these files:

- Gift tags, wishes, hints, the reveal and the secret letter: `js/config.js`
- What Kaneel says: `js/hub.js` (the welcome, nudges, "Nog 3 cadeaus te gaan!"),
  `js/wishlist.js` (the wish list), `js/memories.js` (frames, snow globe, the secret),
  `js/finale.js` (the certificate) and `js/hints.js` (the card flying to the list)
- The big question's lines and the room's labels: `js/question.js` and `index.html`
- The certificate itself (it's drawn as a picture): `drawCertificate()` in `js/finale.js`
- Speech bubbles over things in the room: `js/hub.js` (presents), `js/memories.js` (envelope,
  cat), `js/runaways.js` (gingerbread cookies), `js/room-life.js` (music box)
- What the chef says, and each game's win ribbon: the game's own `.js` file in `games/`
- The family's watch page: `watch/index.html` and `watch/watch.js`

## The living room

The room has six hiding spots: `couch` (peeking over the back), `tree` (under the lowest
branches), `stocking` (sticking out of a stocking on the mantel), `armchair`, `curtain`
and `table` (under the tablecloth). Pick one per present with `spot` in `js/config.js`.

How it plays:

1. The first time, Kaneel explains how it works (see above).
2. Presents she can take sparkle now and then. She **grabs one and pulls**: it stretches,
   then pops free and hops out onto the rug with a gift tag. A plain tap only tugs it and
   says "Pak hem vast en trek hem eruit!".
3. Presents that aren't available yet are **stuck**: they barely budge and say so. That's
   the placeholders without a game, or with `sequential: true` every present but the next.
4. Tapping a present on the rug opens its game. Winning brings her back to the room, where
   it unwraps with confetti, a question mark pops up out of it and the hint card grows out.
   Found presents stay out on later visits.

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
- **The certificate.** After the reveal, a framed "Diploma Kerstkampioen" appears on the wall
  above the armchair: the real certificate, painted into the frame, listing every game with
  her stars and the runaways she caught. Tapping it zooms in; "Opslaan als foto" saves it to
  her phone as `Kerstdiploma.png` (or shares it straight to WhatsApp and the like).
- **Play again.** A played present's hint card shows her best stars and a "Nog een keer
  spelen" button ("Ga voor drie sterren" below three), so she can go for three stars. The
  certificate always shows her best.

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

## Her photos and the surprise

Photo spots, each showing a painted winter scene until you add a photo:

| Where | File (in `photos/`) |
| --- | --- |
| The big framed photo above the couch | `wall.jpg` |
| The little frame on the mantel | `mantel.jpg` |
| Inside the snow globe on the windowsill | `globe.jpg` |
| A pinned polaroid in each step of the baking game (the last one also shows when she wins) | `mix.jpg`, `roll.jpg`, `bake.jpg`, `decorate.jpg` |
| Optional, on the reveal at the end (set `reveal.photo`) | e.g. `onthulling.jpg` |
| Extra photos she can swipe to in the frames | `album-1.jpg`, `album-2.jpg`, `album-3.jpg` |

Names and captions are set under `photos` in `js/config.js`; add as many extra photos as
you like there. Open the site with `?dev` to see which file each empty spot is waiting for.
Keep photos around 1200 px wide so they load quickly on her phone. The repository is public,
so the photos can be seen by anyone who finds it.

What she can do in the room:

- **Tap a photo frame**: the camera zooms in and the photos change right inside the frame
  (every photo that exists, with its caption on a little label underneath). She swipes, taps
  the photo, or uses the arrows. Portrait photos aren't cut off: the empty sides are a soft
  blurred copy of the photo.
- **Tap the snow globe**: the camera comes close (her photo is inside, "Fijne kerst, Mare" is
  on the base) and every tap shakes it.
- **Poke the cat** on the armchair. She opens her eyes and says something.
- **The secret.** Before the big reveal, zooming in on the big frame makes Kaneel wonder
  what's behind it. Once the reveal is done (`afterReveal`), there's a "Kijk achter de lijst"
  button: the frame tips crooked and an envelope flutters down onto the couch. Tapping it
  zooms in, the envelope opens and your letter slides out, with an optional video (for
  example the whole family saying "Vrolijk kerstfeest!"). After the celebration, the frame
  wiggles to point her at it. The envelope stays on the couch, so she can read it again.

Write the letter under `secret` in `js/config.js`. For a video, put a short `.mp4` in `photos/`
and set `video: "photos/message.mp4"`. The family sees all of it on the watch page too.

## The baking game (Kerstbakkerij)

One present, four steps on one page (`games/bakken/`), together a batch of gingerbread with
wooden utensils. It's inspired by the wooden cooking utensils on her list. A chef cat explains
each step and cheers her on. After each step a ribbon shows her stars and moves on to the
next step by itself; after the last one she wins the present (one star rating: the average).
Nobody can fail: a dark tray just gets swapped for a fresh one.

| Step | What she does | Stars for |
| --- | --- | --- |
| 1. Deeg maken (`mix.js`) | Drags (or taps) six ingredients into the bowl, then stirs in circles with a wooden spoon | Speed |
| 2. Rollen & steken (`roll.js`) | Slides the wooden rolling pin up and down until the dough reaches the dashed line, then picks cutters and stamps six cookies | Speed |
| 3. Bakken (`bake.js`) | Taps "Haal ze eruit!" when the oven needle is in the golden zone (two trays, the second faster), then slides each cookie onto the cooling rack with the wooden spatula | Timing |
| 4. Versieren (`decorate.js`) | Traces the dotted icing line, taps on candy eyes and buttons, shakes on sprinkles; then her six cookies appear on a platter | Speed |

The shapes she cuts in step 2 are remembered, so the same cookies go into the oven and onto
the final platter. If she leaves halfway (or the page reloads), she carries on at the step
she was at. Each step's drawing is a `<template>` in `games/bakken/index.html`, and
`bakken.js` runs the steps in order.

**Making a step easier or harder:** the numbers are at the top of each step's `.js` file,
for example `TURNS_NEEDED` in `mix.js`, `ROLL_NEEDED` in `roll.js`, `GOLDEN` and `SPEEDS` in
`bake.js`, and `NEEDED` (how much icing) in `decorate.js`. The star thresholds are the
`starsFor(seconds, three, two)` calls.

**Changing what the chef says:** every line is a `chef.say("...")` in the step's `.js` file;
each step's heading and line for its ribbon are in the `resolve({...})` at its end.

**Testing it:** `games/bakken/?dev&step=3` starts at step 3, and **Nu winnen** skips the
whole game.

## Adding a game

1. Pick a present in `js/config.js` (one of the placeholders, say `spel-2`) and fill in its
   `title` (the game's name), `wish` (the thing on her list it's about), `real` and `hint`.
2. Copy `games/template/` to a new folder, e.g. `games/sneeuwbal/`.
3. In the new `game.js`, set `GAME_ID` to the present's `id` (`"spel-2"`).
4. In `config.js`, set that present's `game` to `"games/sneeuwbal/"`.
5. Build the game. When she wins, call:

   ```js
   game.win({ heading: "Het is je gelukt!", stars: 3, message: "Elke zin die je maar wilt." });
   ```

   That saves progress and shows the win ribbon with confetti (`stars` is optional, 1 to 3).
   It carries on by itself to the room, where the present unwraps and her hint card comes
   out. Once every present is played, the big question starts by itself. For a ribbon
   between rounds of your own game, use `await showRibbon({ kicker, heading, stars,
   message, action: { label: "Verder" } })` from `js/game-kit.js`.

Want the chef cat in your game? Use the shared kit like the baking game does:
`setupKitchen("your-id")` from `games/kitchen/kitchen.js` gives you `chef.say()`, `meter()`,
`track()` for touch, and more. `games/memory/` is a complete small game to learn from.

Tips for phone-friendly games:

- Use `<button>`s or `pointerdown` events. Both work for touch and mouse.
- Size things with `%`, `vw`/`vh`, or `min()`/`clamp()` so they fit any screen.
  `games/memory/memory.css` shows a board that always fits without scrolling.
- `.game-page` already stops accidental text selection and double-tap zoom on buttons.
- Draw with SVG or HTML rather than `<canvas>`, so the family's watch page can show it.

## Live view for the family

Open `https://north-pole-workshop.github.io/watch/` on your laptop and leave it open. As soon as
she opens the quest on her phone, her screen appears in a phone frame: every card flip, tap,
zoom, win and unwrap, with confetti on the laptop and a running "so far" list next to it.
Connect the laptop to a TV if you can.

While the watch page is connected, her screen shows a small "Live met de familie" badge,
so she knows. Only the quest's own pages are shared, never the rest of her phone.

**Cheer her on** ("Moedig Mare aan"). The watch page has buttons for hearts, applause and
the like, a few quick phrases ("Je kunt het!", "Bijna!") and a box to type a short message.
They pop up on her screen while she plays. To change the quick phrases, edit the `data-say`
buttons in `watch/index.html`. While the family is watching, a heart appears in her top
bar: tapping it sends a hug ("Stuur de familie een knuffel"), which fills the laptop with
hearts. The reveal at the end has a hug button too.

**The big button.** At the end, when she has guessed, a gold panel appears at the top of the
watch page with her guess and "Maak het grote cadeau open". That's yours to press: her phone
plays a drumroll and the big present opens (see "How Wat zou het worden? plays" above).

**Sound on the laptop.** Click "Geluid uit" in the top bar to switch on sound effects for
her big moments (finding presents, winning, the drumroll and the reveal).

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
  she starts over there. Dev mode's **Alles vinden** and **Alles uitpakken** can help catch her up.
- `js/config.js` is a public file, like the rest of the site. Your `real: true` marks and the
  reveal text are in it, so someone who reads the code could peek. If that worries you,
  push the real answer (the marks, the message, the photo) on the day itself.
- Missing photos show up as 404 errors in the browser's developer console. That's expected
  and harmless: the painted placeholder shows instead.
- Testing on your own phone? Open the site with `?reset` afterwards so she starts fresh,
  and `?live=off` so your phone doesn't send to the watch page.
- The link preview image URL in `index.html` (`og:image`) includes the site address.
  Update it if the organization name changes. The preview picture (`assets/share.jpg`)
  shows the room with her name; if you change `recipientName`, it still says "Mare".
- Fonts are Grandstander and Caveat from Google Fonts, self-hosted under the
  SIL Open Font License (see `assets/fonts/`).
- PeerJS and rrweb are MIT licensed (see `js/vendor/LICENSES.txt`).
