# A Secret Santa quest: "Wat zou het worden?"

A small static site: a cosy living room with presents hidden around it. Every present holds
a minigame about something on her wish list, and she can play them in any order. Winning a
game doesn't give her the real present, only a question mark and a hint. The wish list on
the wall fills up with "Houten keukengerei?" and the like, and the question keeps growing:
which of these does she actually get? After her first two games she gets the first answer:
a real present, always one that goes with a game she just played, which she unwraps herself
when you give the sign. Then there's a pause while everyone at home opens their own presents,
and she plays on when you say so. Once every game is played she guesses what else she gets,
and at your sign she unwraps the big present herself, with her finger: the bow, the paper, the
lid, and then each real present inside.
No build step, no frameworks, just HTML, CSS and JavaScript modules served by GitHub Pages.

**Mistletoe.** The cat on the armchair, who talks to her all evening, is called Mistletoe.

**She flies in.** Mare is on Bonaire this Christmas, so it starts with a short flight from
Bonaire's pink airport to Rozenburg, and then she knocks on your front door. See "The flight
from Bonaire" below.

**She keeps the evening.** At the very end Mistletoe gives her a book about her whole evening,
written from what actually happened: her flight, the cookie she iced, her prints, the jar she
weighed, your messages, her guess, the unwrapping and your letter. Pages that turn, things to
tap, hidden gingerbread men, and a copy she can download and keep. See "Her Christmas book"
below.

**No popups to close.** Everything happens in the room itself: tap something and the camera
zooms in on it; Mistletoe the cat says what's what in little speech bubbles that go away by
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

css/style.css          shared look: colours, fonts, shadows, motion, buttons, the win ribbon,
                       the wrapping paper, and the room around every game (see "The look")
css/room.css           the living room: layout, animations, presents, Mistletoe, camera, big question
css/flight.css         the flight at the start: the cabin, the view through the window, the boarding pass
js/config.js           <- the file you edit: her name, the presents, hints and the reveal
js/room.js             hiding spots (where each present hides and lands) and the present drawing
js/hub.js              the room's behaviour: grabbing, pulling out, unwrapping, Mistletoe's welcome
js/camera.js           zooms the room in on what she taps (instead of opening popups)
js/companion.js        Mistletoe's speech bubbles at the top of the screen
js/hints.js            the hint card that grows out of an opened present
js/wishlist.js         her wish list, taped to the wall (it writes itself)
js/transition.js       the wrapping paper between the room and the games
js/question.js         the ending: the big question, her guess and the reveal
js/first-gift.js       her first real present after two games, and the pause after it
js/unwrap.js           unwrapping a present by hand: the bow, the paper, the lid, her real presents
js/photos.js           fills every photo spot from config.photos
js/memories.js         photos in the frames, the snow globe, the secret envelope and the cat
js/slideshow.js        the frames in the living room going through the photos by themselves
js/flight.js           the flight from Bonaire to Rozenburg at the start of each visit
js/door.js             the front door she knocks on when she lands
js/room-life.js        lamp, sleigh, fire, ornament notes, music box, stocking names
js/room-grows.js       the room growing with her evening: ornaments, the fire, the snow, cards
js/lights.js           the lights that twinkle over the room, and the fire's sparks
js/beat.js             on an iPhone: everything that keeps moving steps on one beat (stays cool)
js/village.js          the gingerbread village the caught cookies build (drawn in here too)
js/runaways.js         the five runaway gingerbread cookies
js/finale.js           the celebration after the reveal, and the certificate on the wall
js/certificate.js      draws the certificate (for the wall and for her book)
js/journal.js          notes what happens during her evening (with the times), for her book
js/storybook.js        Mistletoe's notebook on the armchair, which becomes her book at the end
js/audio.js            all music and sound effects, made in the browser
js/cheers.js           the family's cheers popping up on her screen, and her hugs back
js/progress.js         saves progress in the browser (localStorage)
js/version.js          when this version was made (shown on the watch page, before she's on)
js/warmup.js           loads the games in the background, so they open quickly
js/game-kit.js         what every game imports: setupGame(), win(), showRibbon(), shuffle()
js/confetti.js         the confetti burst
js/live.js             sends her screen to the watch page (live view)
js/live-net.js         the live view's connections: the direct route, the back-up route, the code
js/gate.js             the waiting screen: she starts once the family is watching
js/vendor/             PeerJS and rrweb, the two free libraries the live view uses

boek/                  her Christmas book: "Een bijzondere kerstavond voor Mare"
boek/story.js          what happened, gathered from her journal, progress, prints and your photos
boek/pages.js          the pages, chapter by chapter (the words are in here)
boek/art.js            the drawings: the cover, the flight map, the door, the room, the dice...
boek/mistletoe.js      Mistletoe in all his poses
boek/viewer.js         the book itself: pages that turn (imports nothing; the downloaded copy uses it too)
boek/keep.js           "Bewaar je boek": the downloaded copy, and printing
boek/demo.js           a made-up evening for boek/?demo

watch/                 the family's watch page: open this on the laptop
watch/playout.js       plays her screen back at her own pace (smooth, in her order)

games/bakken/          Kerstbakkerij, the baking game: four steps on one page
games/fotoprinter/     Klik & Print, the photo printer game: pair, take photos, print, selfie
games/dobbelen/        Dobbelavond, the dice game: Worp op Worp and Pienter on one wipe-clean board
games/potten/          Kerst in een pot: the cookbook, the pantry jars, the precision scale
games/kitchen/         the chef cat, cookies, wooden utensils and touch helpers the games use
games/template/        a starter to copy for each new game
games/memory/          a finished example game (memory) you can use or copy

assets/                icons, link preview image, fonts (+ their licenses)
assets/scenes/         the rooms the games are played in: walls, garlands, counters, furniture;
                       and the darkness and the fire's warmth over the living room (room-*.webp)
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
| `?dev` | Dev mode for this tab: a **Nu winnen** (win now) button in games, plus **Opnieuw beginnen** (reset progress), **Alles vinden** (find all), **Alles uitpakken** (unwrap all), **Eerste cadeau** (two games played, her first real present about to come) and **Finale** (every game played, ending from the start: the big question) in the room. On a phone they fold away behind a small **Dev** button in the corner. It also lets you open games that aren't ready. |
| `?dev&step=3` | In the baking game or the photo game: start at that step (handy while tuning one step). In the dice game, `step=2` starts at Pienter. |
| `?dev&seed=7` | In the dice game: the same dice every time (any number), handy for trying something twice. |
| `?full` / `?short` | In a game: play the full version or the short one (see "Short the first time, full when she plays again" below). |
| `boek/?demo` | Her Christmas book, filled with a made-up evening, to look at before Christmas Eve. Nothing is saved. In dev mode the room also has **Kerstboek** (her real book so far) and **Voorbeeldboek** (this one). |
| `?dev=off` | Leave dev mode. |
| `?reset` | Clear all progress on this device: the games she played, games left halfway, her prints, the family's photos and the journal of her evening (her book starts over too). |
| `?door` | Show the flight and the front door again (normally once per visit, and not halfway through the evening). |
| `?noflight` | Skip the flight this time and start at the front door. |
| `?start` | Play without the family watching: skips the waiting screen ("Even wachten...") until this browser tab is closed. For testing, and the way out on the day if the live view won't work at all. |
| `?live=off` | Stop this device from sending to the watch page, remembered on this device (no waiting screen either). Use it on your own phone while testing. `?live=on` undoes it. |

## Setting up the quest

Everything is in `js/config.js`:

- `recipientName` ("Mare") and `fromName` ("je Secret Santa") fill in the greeting, the
  sign-off on the letter, the door mat, the snow globe, the certificate and the watch page.
- `catName` is the cat on the armchair ("Mistletoe"), who talks to her in the room, is the
  chef in the baking game, the photographer in the photo game and her game-night partner
  in the dice game.
- `flight` is the flight at the start of each visit: where she flies from and to, what's on
  her boarding pass, and her time zone for the watch page. `flight: null` skips it.
- `stockings` are the names on the three stockings; `"{name}"` is her name.
- `sequential: false` lets her play the presents in any order (`true`: one after another).
- Each present has:
  - `id`: a short name, also used to save progress
  - `title`: the game's name, shown on the gift tag
  - `wish`: the thing on her wish list it's about ("Houten keukengerei")
  - `items` (optional): the wish thing by thing, when it's more than one. She guesses them
    one by one at the end, and only the ones marked `real: true` come out of the present.
    `gift` is what it really is, if that's a bit different from her list:
    `{ name: "Keer op Keer deluxe", real: true, gift: "Keer op Keer 3" }`. Without `items`
    the whole wish is one thing.
  - `real`: `true` if she actually gets it (with `items`: some of it). She unwraps it
    herself: one as her first present after two games, the others in the big present at
    the end
  - `realPhoto` and `realMessage` (optional, for a real one): a photo of the actual present
    and a line to go with it ("Ze liggen klaar als je thuiskomt!"), shown when she unwraps it
  - `color` and `spot`: the wrapping paper and where it hides
  - `game`: its folder, or `null` while you're still making it
  - `hint`: the card that comes out of the present after she wins it, a teaser and not the answer
- `firstGift`: her first real present, early in the evening: `afterGames: 2` (after how
  many games; `0` keeps every real present for the end), `before: ["bakken", "dobbelen"]`
  (the only presents in the room before the break: as many as `afterGames`, and at least one
  of them real) and `pause: true` (a pause after it while everyone at home opens theirs;
  `false` lets her play on straight away). It needs at least two presents marked
  `real: true`. See "Her first present, and the pause" below.
- `reveal`: what the big present shows at the end (see below).
- `secret`: the letter behind the frame, a last surprise after the reveal.

**Her two real presents** are set up: the storage jars (Kerst in een pot, `potten`) and
Keer op Keer 3 (Dobbelavond, `dobbelen`; her list says the deluxe one, so she can guess
"Keer op Keer deluxe" and it counts, but what comes out is "Keer op Keer 3"). The kitchen
utensils, the photo printer, Clever, the scale and the cookbooks stay a game only. Before
the break only Kerstbakkerij and Dobbelavond are in the room (`firstGift.before`), so her
first present is Keer op Keer 3 and the storage jars come in the big present at the end.
To swap them, put `potten` in `before` instead of `dobbelen` (and, for example,
`fotoprinter` instead of `bakken`). Keep each `realMessage` about its own present, not
about "the first" or "the second", so a swap never needs more changes. (With fewer than two
presents marked `real: true` there's no early present and no pause: every present is in the
room from the start and everything waits for the end, and the watch page's "Klaar voor
kerstavond?" says so.)

Right now there are four games: the baking game (`bakken`), the photo printer game
(`fotoprinter`), the dice game (`dobbelen`) and the jar game (`potten`, "Kerst in een pot").
The room has six hiding spots, so two are still free (`curtain` and `table`) if you add more.
A present with `game: null` (one you're still making) is simply left out of the quest: it
isn't in the room, on her wish list, in the counts or in her guess, so the finished games
always make a complete quest and the ending comes once those are played. (With `?dev` in the
address you'll see it anyway, stuck in the room as "Wordt nog ingepakt".) A present without
a game isn't in the reveal either, so if you're giving her something extra, write it in
`reveal.message`.

Don't rename a present's `id` once she's started, or that present wraps itself up again.

**Example texts never reach her.** `reveal.message` and `secret.message` start out as
"Schrijf hier ...". As long as they still say that, she doesn't see them: the reveal simply
has no message, there's no envelope behind the frame (unless `secret.video` is set), and a
hint that still says "Schrijf hier ..." gets a general line instead. The watch page tells you
what's left to fill in (see "Klaar voor kerstavond?" below).

## How "Wat zou het worden?" plays

1. **Mistletoe says hello.** The first time, the cat introduces himself and tells her (in a
   few speech bubbles) that every present holds a game about something on her wish list, and
   that what she really gets stays a secret for now. Then the room glides over to a sparkling present.
2. **After each game** the ribbon's button says "Zet het op je lijstje" (a game doesn't win
   her the present, only the idea of it). Back in the room the present rattles and waits
   for her: "Daar is je cadeau! Tik erop om het open te maken." (A phone only lets a page
   make sound once she has tapped it, so this is also what lets the moment be heard.) She
   taps, the paper tears, a party popper goes off with the confetti and a "ta-da"... and
   inside is a question mark. A hint card
   grows out of it with the thing from her list ("Van je verlanglijstje: Houten
   keukengerei?") and your teaser. After a moment (or a tap) the card flies to the wish list
   on the wall and the line writes itself, and Mistletoe says how many presents are left.
   There's no button on that card on purpose: a lone "Nog een keer spelen" there looks like
   the way on. It's on the card when she taps an opened present later.
   The room grows along: the fire burns bigger, the snow outside gets heavier and a card
   joins the others on the mantel (see "The room grows with her evening" below).
3. **Her wish list** is a paper taped to the wall between the photo frame and the fireplace:
   every game she's played with its wish and a question mark, and "? ? ?" for the rest.
   Tapping it (or the list button in the top bar, which also counts the games) zooms in;
   tapping a line there has Mistletoe repeat its hint.
   - **After her second game: her first real present.** See "Her first present, and the
     pause" below. Its line on the wish list gets circled in red with "Echt!" straight away.
4. **The big question.** After the last game a big present with a question mark drops into
   the room (which stays dimly visible behind it): "Alle spelletjes gespeeld! Wat krijg je
   nog meer?" (or, without a first present, "Maar wat krijg je nou écht?").
5. **Her guess.** She ticks the things she thinks she also gets, one by one ("Meer mag ook"),
   or taps
   "Ik heb geen idee!". Her first present isn't on that list any more. The family sees her
   guess on the laptop.
6. **Your moment.** The big present waits for your sign: on the watch page a big button
   appears, "Ze mag uitpakken!", with her guess above it. Press it when you're ready
   (say, once everyone's gathered round, or right after you've told her on a call).
   - If the watch page isn't connected, she can start herself with a tap.
   - If the laptop drops out while she waits, she can start herself straight away.
   - After 90 seconds without your sign, a small "Zelf openmaken" button appears, just in case.
   - Set `reveal.familyButton: false` to always let her start herself.
7. **She unwraps it herself.** She can't open her real presents at home this year, so she
   does it on her phone, with her finger, while you watch on the laptop (the feed narrates
   every bit):
   - **The bow:** she pulls it off (a drag; two taps work too). The ribbon and the "?" tag
     come off with it.
   - **The paper:** every piece her finger swipes across rips off and tumbles away, with a
     ripping sound and a little buzz. A tap rips one piece; the last scraps come off by
     themselves.
   - **The lid:** she slides it up, light shines out of the gap, and off it flies.
   - **Inside:** every other present marked `real: true` comes out one by one, each in the
     same wrapping paper it had in the room (so she might recognise it). A swipe or tap tears
     it open: its name appears, with "goed gegokt!" if she guessed it. Give a real present a
     `realPhoto` (e.g. `realPhoto: "photos/echt-bakken.jpg"`) and/or a `realMessage` to show
     a photo of the actual thing and your line at that moment.
   - Then it all comes together: `reveal.heading`, every real present (with "goed gegokt!"
     on the ones she guessed, and her first present marked "je eerste cadeau"), how her
     guess did ("Je had er 1 van de 2 goed!"), your
     `reveal.message`, and a photo and/or video if you add them (`reveal.photo`,
     `reveal.video`, files in `photos/`). If you'd rather tell or show her yourself, leave
     out the message, photo and video and mark nothing real: once the lid is off it says
     "Je Secret Santa vertelt het je nu!".
   - On a laptop she can drag with the mouse, or press Enter on the present for each step.
     A reload halfway starts the unwrapping again (your sign is remembered).
8. **The celebration.** "Vrolijk kerstfeest!" turns the lights down, snow falls inside, a
   banner says "Vrolijk kerstfeest, Mare!" and her certificate appears on the wall, and the
   camera goes over to look at it. The room stays dark and cosy, but a little light stays
   around everything she can still tap: the certificate, the photo frames, her wish list, the
   snow globe, the lamp, Mistletoe and later her book (whose glow breathes until she opens it).
   Then the frame wiggles; one tap tips it, and the secret letter is the next little surprise.
   The ending goes from one surprise to the next by itself, but never while she's looking
   closely at something: if she opens a photo or her wish list along the way, it waits until
   she zooms back out.
9. **Her book.** Once she has read the letter, Mistletoe's notebook turns into a book about her
   whole evening and Mistletoe gives it to her (see "Her Christmas book" below).

Everything is saved, so a reload carries on where she was (her first present, the pause,
her guess, the waiting present, your sign).
Afterwards the real ones on her wish list are circled in red with "Echt!", her guesses say
"jouw gok", and zooming in on the list offers "Bekijk de onthulling nog eens".

## Her first present, and the pause

You're giving her two presents, and the first one comes early: right after her first two
games. It always goes with one of the games she played, so the moment makes sense ("Daar
ging Kerst in een pot dus over!").

**How the room makes sure of that.** Before the break, only two presents are in the room:
the ones in `firstGift.before` (right now Kerstbakkerij and Dobbelavond). The other two aren't
there at all yet, so there's never a present she can't open, and nothing to wonder about. She
plays the two in any order, and the real one among them becomes her first present. When the
pause is over and she's back in the room, the other two pop up in their hiding places, one
after the other with a sparkle, and Mistletoe says "En kijk: er zijn nog twee cadeaus
verstopt in de kamer! Zoek maar!". The presents she already played can be played again
then, too. (If `before` doesn't fit, say a name is misspelled or neither is real, the room
picks for itself: the first real present and the first one that isn't.)

**The moment itself**, after the hint card of her second game has flown onto her wish list:

1. Mistletoe hears something rustle, and a present drops in, wrapped in the paper of the game
   it goes with: "Twee spelletjes gespeeld! Een écht cadeau voor jou! Het heeft iets met
   Kerst in een pot te maken..."
2. On the watch page a gold panel appears, "Een écht cadeau voor Mare!", with "Ze mag
   uitpakken!". Gather everyone and press it. (Without a watch page she opens it herself;
   after 90 seconds without your sign she may anyway, as at the end.)
3. She unwraps it by hand, like the big present at the end: the bow, the paper, the lid, and
   out comes what it is ("Voorraadpotten!", only what she really gets) with its
   `realPhoto` and `realMessage`. The photo is always shown whole, as big as it can be with
   the words and "Verder" still in view (the sizes are in `css/room.css`, "What she really
   gets, in a photo").
4. **The pause.** "Even pauze. Nu is Rozenburg aan de beurt!" Mistletoe holds up a "Pauze!"
   sign while everyone at home opens their presents. She can send hearts, laughs and
   claps from her screen; they float up over the watch page. Your cheers, messages and photos
   still reach her (the "📸 Stuur een foto" button lights up: a good moment to send one of
   you with your presents). On the watch page a green panel counts the minutes and has the
   button "Mare mag weer verder!".
5. When you press it, her screen says "De pauze is voorbij! Je mag weer verder!", and with
   "Verder spelen" she's back in the room, where every present can be played again.

**Her phone is locked when you press?** Or she's answering a message: her phone then puts the
page to sleep, and nothing arrives. The laptop remembers it, says "Doorgegeven!" and "Zodra
Mare haar telefoon weer voor zich heeft, speelt ze verder", and says it again until her page has
heard it, which is as soon as she's back. "Ze mag uitpakken!" works the same way. A message on
WhatsApp gets her back sooner.

**Just in case.** Without a watch page, or when the laptop has been gone for a minute, she
sees "Verder spelen" herself. After half an hour, a small "Zelf verder spelen" appears anyway.
A reload carries on where she was (waiting for your sign, unwrapping, or the pause).

**Getting ready.** While she plays her second game, a gold card at the top of the watch page
says "Na dit spelletje krijgt Mare haar eerste cadeau!", so you can get your own presents out.
`firstGift.pause: false` skips the pause (the other presents then turn up right after her
first present); `firstGift.afterGames: 0` keeps every real present for the big present at
the end, with every present in the room from the start.

## No popups: how the room talks to her

There are no notes or windows with a close button. Instead:

- **The camera.** Tapping the photo frames, the snow globe, the wish list, the envelope or the
  certificate zooms the room in on it (`js/camera.js`). She zooms back out with "Terug" at the
  bottom, by tapping anywhere else in the room, or with Escape on a laptop. Extra buttons for
  that thing sit next to "Terug" ("Opslaan als foto" for the certificate, for example). In the
  dark room (the lamp off, or after the celebration) the light comes up while she looks closely
  at something, so a photo or the certificate is easy to see, and the room never glides off by
  itself while she's zoomed in.
- **Mistletoe** (`js/companion.js`) talks in little speech bubbles at the top of the screen. They
  go away by themselves after long enough to read; a tap skips to the next line. If she's
  been looking around for a while without finding anything, Mistletoe points at a hiding spot
  (at most three times a visit).
- **Hint cards** (`js/hints.js`) grow out of the opened present, with a thin bar showing how
  long until they go by themselves. A tap anywhere puts it away (a fresh one flies to the wish
  list). Tapping the opened present later brings it back, then with "Nog een keer spelen".
- **In the games** a win or a finished baking step shows a gift tag on a ribbon across the
  screen (`showRibbon()` in `js/game-kit.js`). Its button fills up and it carries on by itself
  (about 4 seconds between steps, 5 to 9 after a win, depending on how much there is to
  read). Tapping the tag itself stops the countdown if she wants a longer look.
- **Wrapping paper** (`js/transition.js`). Tapping a present to play wraps the screen in that
  present's paper, growing from the present. On the game page (and in her book) the paper
  waits for her tap ("Tik om open te scheuren"), then rips open and the game starts. That
  tap is what lets the page make sound (see "Sound"); a game page that reloads is wrapped
  again, for the same reason. Coming back to the room, the paper tears open by itself. Each
  page has a one-line script in its `<head>` for this; keep it in new games (it's in
  `games/template/index.html`). In a new game, anything that starts by itself (a timer,
  someone talking) waits for `await game.arrived` first, so nothing happens under the
  paper (see `games/template/game.js`).
- The only full-screen moment left is the big question at the end, on purpose.

## The flight from Bonaire

A visit starts on Bonaire. (Not when she opens the link again halfway through the evening,
from the chat with you, say: then she's straight back where she was. Once Mistletoe has given
her the book, the next visit starts with the flight again.) Through an aeroplane window she
sees the pink terminal of
Flamingo Airport with its palm trees, and her boarding pass lies in front of her: Kerstvlucht
KV 2512, Bonaire to Rozenburg, seat 24A, class "Familie". She taps it to board (that tap also
switches the sound on, which browsers only allow after a tap). Then, in about 15 seconds:

1. The plane taxis past the terminal and takes off. Below are the turquoise sea, Klein Bonaire
   and the pink salt pans with their white salt pyramids, and a few flamingos fly past.
2. Up above the clouds the sun sets over the ocean, then it's night with stars and the red
   light on the wing.
3. The plane comes down through the clouds over a snowy Rozenburg evening: the wind turbines
   and harbour cranes across the water, a container ship, and korenmolen De Hoop turning in
   the middle of the village.
4. A bump on the runway, "Welkom in Rozenburg!", and she's at your front door.

The captain says something at every step at the top of the screen, and a flight map under
the window counts down the 7,750 km. Tapping the window hurries the flight along; from her
second visit a small hint says so. The music box only starts once she's inside the house.
The family sees the whole flight on the watch page ("Mare stapt in!", "Geland in Rozenburg!").

Everything on the boarding pass and the map comes from `flight` in `js/config.js`. The
drawings themselves are of Bonaire and Rozenburg: the view through the window is one SVG in
`index.html` (the `<div class="flight">`), animated by `css/flight.css`. What the captain says
is at the top of `js/flight.js`. Set `flight: null` in `js/config.js` to start at the front
door instead, or add `?noflight` to the address to skip it once.

**A few more small nods to Bonaire:** Mistletoe greets her with "Bon bini" (welcome in Papiamentu,
`flight.welcome`), a pink flamingo hangs among the baubles in the Christmas tree (no words, it
just rings a note like the other baubles), and the watch page shows what time it is where she is.

## Changing the words

All the text is Dutch. To reword something, search for it in these files:

- Gift tags, wishes, hints, the reveal and the secret letter: `js/config.js`
- The boarding pass and the flight map: `flight` in `js/config.js`; what the captain says: `js/flight.js`
- What Mistletoe says: `js/hub.js` (the welcome, nudges, "Nog 3 cadeaus te gaan!", the fire and
  the snow), `js/village.js` (the gingerbread village), `js/runaways.js` (the cookies themselves),
  `js/wishlist.js` (the wish list), `js/memories.js` (frames, snow globe, the secret, her
  prints in the frame),
  `js/finale.js` (the certificate) and `js/hints.js` (the card flying to the list)
- The big question's lines and the room's labels: `js/question.js` and `index.html`
- Her first present and the pause: `js/first-gift.js` and `index.html` (what Mistletoe says
  before and after it: `afterHint()` and `afterFirstGift()` in `js/hub.js`)
- The certificate itself (it's drawn as a picture): `drawCertificate()` in `js/finale.js`
- Speech bubbles over things in the room: `js/hub.js` (presents), `js/memories.js` (envelope,
  cat), `js/runaways.js` (gingerbread cookies), `js/room-life.js` (music box)
- What the chef says, and each game's win ribbon: the game's own `.js` file in `games/`
  (for Kerst in een pot also `recipes.js`: the recipes, the jars' labels and Mistletoe's jokes)
- The family's watch page: `watch/index.html` and `watch/watch.js`

## The living room

The room has six hiding spots: `couch` (peeking over the back), `tree` (under the lowest
branches), `stocking` (sticking out of a stocking on the mantel), `armchair`, `curtain`
and `table` (under the tablecloth). Pick one per present with `spot` in `js/config.js`.

How it plays:

1. The first time, Mistletoe explains how it works (see above).
2. Presents she can take sparkle now and then. She **grabs one and pulls**: it stretches,
   then pops free and hops out onto the rug with a gift tag. A plain tap only tugs it and
   says "Pak hem vast en trek hem eruit!".
3. Presents that aren't available yet are **stuck**: they barely budge and say so. That's
   every present but the next with `sequential: true` (and, with `?dev`, the placeholders
   without a game, which are otherwise left out).
4. Tapping a present on the rug opens its game. Winning brings her back to the room, where
   it unwraps with confetti, a question mark pops up out of it and the hint card grows out.
   Found presents stay out on later visits.

On phones the room is wider than the screen and she swipes to look around (a hint shows
the first time). On laptops and landscape tablets the whole room fits.

To move a hiding spot or where presents land, edit the numbers in `js/room.js` (each
spot's `zone` is the invisible area she can grab). The drawing itself is plain SVG in
`index.html`: each `slot-*` group sits just behind the furniture that hides its present.

**In the dark** (the lamp off, and after the celebration) a dark picture lies over the room,
see-through around the things she can still tap: `assets/scenes/room-dark-1.webp`, `-2` once
the certificate hangs on the wall, and `-3` once she has her book. (They cover x -1000 to 2600
and y -125 to 1125 of the drawing.) Over it come the lights that burn in the dark (`#night` in
`index.html`), with a warm glow (`.r-halo`) around the main things. The gingerbread village
has light of its own, and its finished buildings' windows glow in the dark. The presents and
the envelope lie on top of the darkness, so they're always bright.

**The layers.** The room is one drawing, with a few layers over it (`.stage` in `index.html`):
the fire's warmth and the darkness (pictures), the lights in the dark and the things she picks
up (drawings), and the lamps (`js/lights.js`): the snow outside the window, a little glow over
every light in the drawing, and the fire's sparks. "Keeping her phone cool" explains why.

## Extras that make the room come alive

- **The front door.** After the flight she lands outside the house, at a green door with her name
  on the welcome mat. She taps to knock, the door swings open and she walks in.
- **The room grows with her evening** (`js/room-grows.js`). Every present she finds hangs
  something from its game on the Christmas tree (a gingerbread star, a little polaroid, a
  die, a jar; any other game gets a tiny present), with a little light flying from the
  present to the tree. The star shines brighter as the evening goes on. Every game she plays
  makes the fire bigger and warmer (extra flames, glowing embers, sparks now and then, and a
  warm glow over the room) and puts a Christmas card on the mantel. Outside the snow gets
  heavier: more and bigger snowflakes, deeper snow, snow on the trees, frost on the glass,
  and a snowman that gets built bit by bit. After the big reveal a sprig of mistletoe hangs
  above the mantel, with a little tag that says "Mare-tak" (mistletoe is *maretak* in Dutch:
  the only nod to it, on purpose), and at the celebration the cat on the armchair gets a
  Christmas hat. It all follows from her progress, so it's the same
  after a reload, and the family sees it too. The steps go from 0 (just arrived) to 6 (the
  celebration): one for each game (counted as if there are four), one for the reveal and one
  for the celebration; the sizes for each step are at "The room grows with her evening" in
  `css/room.css`.
- **Runaway gingerbread and their village.** Five little gingerbread cookies are hiding in
  the room: by the sign, in the wreath, on the lamp, hanging on the tree and outside the
  window. Tapping one catches it (the count is in the top bar), and off it goes to the
  baking tray on the floor by the window to help build a gingerbread village
  (`js/village.js`): the more she catches, the faster it goes. Every new builder brings a
  piece along, and then they build piece by piece while she's in the living room (they rest
  while she plays a game, and while her presents or the pause cover the room): the plan in
  icing, the walls, the roof, the sweets on top and last the lights. Five buildings: a
  cottage, the bakery, a little church, a windmill and a Christmas tree on the square. One
  builder alone needs about three minutes a building, five of them get the whole village
  done in about three minutes. When it's finished the windmill turns, the chimney smokes,
  every window is lit (in the dark at the end too) and the builders dance. Tap the village
  to watch them up close; Mistletoe tells how far they are. How far they got is saved on her
  phone and goes into her book. To make them faster or slower, change `WORK_PER_STAGE` at
  the top of `js/village.js`. On a small screen a cookie's tap area grows to fingertip size,
  but a tap on that extra edge that lands on something else (the snow globe beside the
  window cookie) goes to that thing.
- **Things to poke:** the lamp switches the room to cozy evening light (with a soft light left
  around the things she can tap), the window sends
  Santa's sleigh past the moon (it also flies by now and then), the fire roars and throws
  sparks, every ornament on the tree plays a note, and the music box on the side table turns
  the music on and off. The cat wakes up and purrs.
- **The certificate.** After the reveal, a framed "Diploma Kerstkampioen" appears on the wall
  above the armchair: the real certificate, painted into the frame, listing every game with
  her stars and the runaways she caught. Tapping it zooms in; "Opslaan als foto" saves it to
  her phone as `Kerstdiploma.png` (or shares it straight to WhatsApp and the like).
- **Play again.** Tap a played present: its hint card shows her best stars and a "Nog een keer
  spelen" button ("Ga voor drie sterren" below three), so she can go for three stars. The
  certificate always shows her best.

## Sound

Music-box versions of three carols play in the background (Jingle Bells, We Wish You a
Merry Christmas and Silent Night, all public domain), with sound effects for everything.
It's all synthesised in the browser by `js/audio.js`, so there are no audio files.

- The speaker button (top bar in the room, next to Back in the games) turns all sound and
  vibration off. The music box in the room turns just the music on or off.
- Nothing plays until her first tap (boarding the plane, or knocking on the door when the
  flight is off). That's a browser rule, and it counts again on every new page: that's why
  her present, back from a game, waits for her tap before it pops open, and why every game
  (and her book) starts with "Tik om open te scheuren" on its wrapping paper. On an iPhone
  only a real tap counts, not a drag: without that tap the baking game, which starts with
  dragging, stayed silent until she first tapped something. The music box carols start as
  the front door opens.
- On iPhones with iOS 17 or later, sound plays even with the silent switch on. On older
  iPhones it follows the switch, so tell her to flip it if she hears nothing.
- Android phones also give a little buzz for big moments.

### How it's mixed

- **Made for a phone speaker.** A phone speaker plays almost nothing below about 250 Hz, so
  every sound has its own level (`LEVELS` in `js/audio.js`), measured to be heard there.
  Thuds and knocks (the presents, the stamp, the door, the landing) have a little wooden
  "knock" on top of the deep part (the `thud` helper), so they aren't only felt on a laptop.
- **Never twice the same.** Sounds she makes over and over (taps, rips, dice, paper, the
  marker...) come out slightly different each time: up to 3.5% higher or lower and about a
  decibel louder or softer.
- **Room for the moment.** The music dips for a moment under each sound effect, except for
  little ones like ticks and speech bubbles (`NO_DIP`). A gentle compressor on the whole mix
  keeps the big moments from being much louder than the small ones.
- **From where it happens.** In the living room the lamp, the sleigh bells, the fire, the
  ornaments, the music box and the presents sound a little to the left or right, depending
  on where they are on the screen (`sfxAt`). You hear it on the laptop and with headphones.
- **No clicks.** Every sound fades in from silence.

### What you hear, and where

New sounds:

| Sound | When |
| --- | --- |
| `wrap` | The wrapping-paper wipe between pages: paper crinkling, a fold, a ribbon zipping, a bow |
| `ribbon` | The win tag on its ribbon: the ribbon unrolls, a ting for each star as it lands, then a warm chord |
| `step` | The counter in a game's top bar changes: a card sliding onto the table, two little notes |
| `bubble` | A speech bubble from the chef or Mistletoe. For happy and "wow" moments, and when Mistletoe first pops up, she gives a little trill instead |
| `hammer`, `poof` | The gingerbread builders at work (tok-tok), and a puff of flour as a new builder lands |
| `slide` | The secret letter sliding out of its envelope on the couch |
| `seal` | The certificate getting its stamp in the finale |
| `windup` | Turning the music box on: the key clicking round, then the first note |
| `fly` | On the family's laptop: a reaction flying across to her phone |
| `surprise` | Back from a game, she taps her present open: the paper tearing, a party popper with the confetti, glitter and a "ta-da" |
| `grab`, `ingredient`, `stir`, `dough` | Making the dough in the baking game: picking each ingredient up, each one landing in the bowl its own way (flour, butter, sugar, egg, spices, honey), the wooden spoon going round (gritty, then thick), and the dough coming together |
| the fire | A soft crackle in the living room (below) |

And better ones: Mistletoe purrs for real (a rumble that breathes in and out) and trills
instead of beeping; the sparkle is a run of music-box notes; the door creaks; the presents
knock and thud like wooden boxes and the paper rips like paper; the plane's wheels chirp as
it touches down; the snow globe sloshes and tinkles; the ornaments ring like music-box
teeth. Before, the quietest sounds (the marker, the scribble, the squeeze, the dice) could
hardly be heard on a phone. Now they all can.

### The fire

In the living room the fireplace crackles softly: a low roar, with snaps, knots popping and
the logs settling now and then. It gets a bit livelier with each present she opens. It stays
well under the music, and it stops when sound is off or she switches to another app. It
plays on her phone only (not on the family's laptop).

### The music box

The carols are arranged for a real music box. Each note is a tuned metal tooth, with the
little pluck and overtones of a comb. The first beat of every bar is a touch stronger, and
the notes sit a few milliseconds off the grid, like pins on a cylinder. Each bar has a bass
note and soft off-beat chords, and Jingle Bells has sleigh bells. It plays about as loud as
the old music box did (`MUSIC_LEVEL`).

### Changing a sound

- Each sound is a function in `SFX` in `js/audio.js`, and `LEVELS` sets how loud it plays.
  To try one: tap the page once, then type `(await import("/js/audio.js")).sfx("mrrp")` in
  the browser console.
- Add a sound's name to `VARY` for the little variations, or to `NO_DIP` if it shouldn't dip
  the music.
- `sfxNames()`, `renderSfx()`, `renderMusic()` and `renderFire()` render sounds offline, for
  measuring them. The game itself doesn't use them.

## Keeping her phone cool

Her phone has a long evening: an hour and a half or more of moving pictures, with the family
watching along. This was measured in Safari's engine, which every browser on an iPhone uses
(WebKitGTK: the same engine for the page itself, on a virtual screen of 390 x 844 with 2x
pixels). It's how many milliseconds of every second the processor is at work on the page and on
painting it, while nobody touches it, and how many frames a second came out:

| While nothing is touched | Before | Now |
| --- | --- | --- |
| The flight | 652 ms, 7 frames | 62 ms, 54 frames |
| The front door | 432 ms, 20 frames | 206 ms, 52 frames |
| The living room | 566 ms, 9 frames | 274 ms, 28 frames |
| ...by the fire, later on | 518 ms, 9 frames | 224 ms, 30 frames |
| ...with her photos in the frames | 642 ms, 7 frames | 316 ms, 24 frames |
| ...in the dark | 680 ms, 4 frames | 420 ms, 18 frames |
| The pause | 240 ms, 3 frames | 12 ms, 60 frames |
| The celebration, as it gets dark (1x pixels) | 695 ms, 7 frames | 207 ms, 30 frames |

(A real iPhone gets more frames out of both: there a graphics chip puts the layers together,
here the processor had to do that as well. The work in the table is the phone's either way.)

**The one thing to know about an iPhone.** Its graphics chip can move, turn and fade a whole
element (a `<div>`, an `<img>`, a complete `<svg>`) by itself, for next to nothing. Whatever
moves *inside* a drawing, the phone paints again: for every frame, with everything under it. The
living room is one big drawing with a hundred little things that move, all over the place, so an
iPhone used to paint nearly the whole room 60 times a second, all evening. (Chrome's engine
gives such things to the graphics chip as well, so there it never showed.) That's why:

- **The lights, the snow and the sparks are elements of their own**, in a layer over the
  drawing (`js/lights.js`, `.lamps` in `css/room.css`). Each lamp takes its place, colour and
  rhythm from the light it lies over; the drawn one burns low and still underneath.
- **What does move in a drawing goes in small steps, all on the same beat** of a tenth of a
  second, and in between the phone rests (`css/room.css`, "On an iPhone: one beat", and
  `js/beat.js`). The steps are too small to see. Everything that swings now and then (the
  stockings, the baubles, the sign) hangs still most of the time. Elsewhere nothing changed.
- **The darkness and the fire's warmth are pictures** that fade as a layer. The darkness was a
  mask over the whole room, by far the slowest thing on the page.
- **Behind a dialog the room stands still** (`is-still` on the page): the pause can take half
  an hour. And nothing on the site is blurred that lies behind something else any more: that
  kept the graphics chip busy for as long as it showed.
- **The celebration has the phone to itself.** Only the fire moves while the confetti flies
  (`is-party` on the room). The certificate, her wish list and the darkness are painted
  beforehand, while she looks at her presents; the snow, the mistletoe and Mistletoe's words
  each wait for their turn.

If you change things, these rules keep it this way:

- In anything that loops, animate only `transform` and `opacity`. A looping shadow, filter,
  background position or clip path makes the phone paint on every frame.
- Something new that keeps moving: make it an element of its own if you can. If it has to be
  inside a drawing, give it `steps()` in the "one beat" block, each step a tenth of a second.
- Nothing that moves by itself goes *inside* `#scene`; the lamps lie beside it. The camera
  makes `#scene` bigger to look at something closely, and with a moving layer in it an iPhone
  stretches the picture it had instead of drawing it sharp.
- Don't switch animations on and off again and again to save work, as she looks around for
  instance. It was tried: it made phones rebuild their layers over and over, until parts of the
  screen turned black and the page crashed. Once, at the start or the end of something (the
  front door, a dialog), is fine.
- Something hidden with `display: none` shouldn't keep a looping animation: give it
  `animation: none` in the same rule that hides it. And don't pause animations
  (`animation-play-state: paused`): in Chrome that makes the phone redo the page's styles on
  every frame.
- Only change the page when something actually changed: the live view copies every change to
  the laptop.

## Her photos and the surprise

Photo spots, each showing a painted winter scene until you add a photo:

| Where | File (in `photos/`) |
| --- | --- |
| The big framed photo above the couch | `wall.jpg` |
| The little frame on the mantel | `mantel.jpg` |
| Inside the snow globe on the windowsill | `globe.jpg` |
| A pinned polaroid in each step of the baking game (the last one also shows when she wins) | `mix.jpg`, `roll.jpg`, `bake.jpg`, `decorate.jpg` |
| Optional, the photo the printer prints in the photo game if she'd rather not take a selfie (otherwise Mistletoe prints his own) | `fotoprinter.jpg` |
| Tucked into Mistletoe's cookbook in "Kerst in een pot" (and shown when she wins it) | `kookboek.jpg` |
| Optional, on the reveal at the end (set `reveal.photo`) | e.g. `onthulling.jpg` |
| Extra photos for the frames | `album-1.jpg`, `album-2.jpg`, `album-3.jpg` |

Names and captions are set under `photos` in `js/config.js`; add as many extra photos as
you like there. Her prints, your photos from the laptop and `reveal.photo` also end up in her
Christmas book. The photos she prints in the photo game join them in the frames by themselves,
and so do the photos the family sends from the watch page ("📸 Stuur een foto", see below).
Open the site with `?dev` to see which file each empty spot is waiting for.

**The frames go through the photos by themselves** (`js/slideshow.js`). Every few seconds
the next photo fades in: the big frame above the couch goes through all of them in order
(the living room's own photos, the family's, your extra photos and the games', then her
prints), the little one on the mantel stays about half the album ahead of it, and they never
show the same photo at the same time. Each frame starts with its own photo (`wall.jpg`,
`mantel.jpg`); without one it simply starts with another photo. Back from a game, the big
frame carries on where it was, so over the evening every photo comes by. With just one photo
it stays in the big frame, with two there's one in each frame. A photo that doesn't have the
frame's shape (a portrait photo, say) isn't cut off: the sides are a soft blurred copy of
it, as in the close-up. After the photo game her new prints come by first, and Mistletoe
points them out; a photo the family sends goes into the big frame as soon as its polaroid
has left her screen (or first thing when she's back from a game). The family sees the frames
change on the watch page too (her prints and the family's photos go there as smaller copies,
so it stays quick). To change how long each photo stays, edit `PERIOD` at the top of
`js/slideshow.js` (7 seconds).

Keep photos around 1200 px wide so they load quickly on her phone. The repository is public,
so the photos can be seen by anyone who finds it.

What she can do in the room:

- **Tap a photo frame**: the camera zooms in on the photo it's showing, and the photos change
  right inside the frame (every photo that exists, with its caption on a little label
  underneath). She swipes, taps the photo, or uses the arrows. Portrait photos aren't cut off:
  the empty sides are a soft blurred copy of the photo. Back in the room, the frame keeps the
  photo she stopped at and carries on from there.
- **Tap the snow globe**: the camera comes close (her photo is inside, "Fijne kerst, Mare" is
  on the base) and every tap shakes it.
- **Poke the cat** on the armchair. He opens his eyes and says something.
- **The secret.** Before the big reveal, zooming in on the big frame makes Mistletoe wonder
  what's behind it. Once the reveal is done (`afterReveal`), there's a "Kijk achter de lijst"
  button: the frame tips crooked and an envelope flutters down onto the couch. Tapping it
  zooms in, the envelope opens and your letter slides out, with an optional video (for
  example the whole family saying "Vrolijk kerstfeest!"). After the celebration, the frame
  wiggles to point her at it, and a tap on the wiggling frame tips it straight away (no
  detour past the photos). The envelope stays on the couch, so she can read it again.

Write the letter under `secret` in `js/config.js`. For a video, put a short `.mp4` in `photos/`
and set `video: "photos/message.mp4"`. The family sees all of it on the watch page too.

## Her Christmas book ("Een bijzondere kerstavond voor Mare")

When the evening is over she gets a book about it: an illustrated storybook and scrapbook in
one, written by Mistletoe, made from what actually happened. It's the last surprise, and the
thing she keeps.

**How she gets it.** All evening Mistletoe sleeps on the armchair with a little notebook tucked
under his chin; when she pokes him, now and then he says he's writing everything down ("Niet
spieken!"). After your letter (or right after the celebration if there is no letter) the
notebook becomes a red book with a gold ribbon on the armrest, Mistletoe tells her about it, and
a book button appears in the top bar. Either one opens it (`boek/`), wrapped in paper like a
present: as in the games, she taps the paper open ("Tik om open te scheuren"), which also
gives the page turns their sound. On a reload it's still there, glowing until she has
opened it.

**What's in it**, in the order it happened (a chapter only comes in if it happened):

| Chapter | Made from |
| --- | --- |
| The cover, her bookplate, Mistletoe's foreword, the contents | her name, the date ("Kerstavond 2026"), the chapters (tap one to leaf through to it) |
| De reis | your `flight` settings, the time she stood at the gate (on Bonaire and in Rozenburg), and how many seconds the nine-hour flight took; her boarding pass is taped in (tap it to turn it over) |
| Klop, klop! | when she knocked, Mistletoe's "Bon bini", whether you were already watching |
| Verstoppertje | a sketch of the room with where she found each present, in order, with the times, and the runaway gingerbread men |
| Het eerste cadeau (between her games, where it happened) | the present in its paper, what was in it, when you gave the sign, its `realPhoto` and `realMessage`, and the pause: how long you were unwrapping, and the hearts she sent home |
| One chapter per game, in the order she won them | **Kerstbakkerij**: her own gingerbread man exactly as she iced it (her icing lines, candy, sprinkles), her six cut-out cookies on a tray and how they came out of the oven. **Klik & Print**: her prints as polaroids. **Dobbelavond**: the score sheets with her numbers. **Kerst in een pot**: her jar and the grams she weighed. Every game: its stars, the time, and the wish it put on her list |
| De familie keek mee | when you started watching, your messages as notes, the hearts and claps you sent, your photos, her hugs |
| De grote vraag | her guess, under a flap she lifts, and when you gave the sign |
| Uitpakken! | the real presents from the big one (with "goed gegokt!"), your `reveal.message` and photos |
| Feest! | the party and her certificate (tap it to see it big) |
| Een geheimpje | the envelope (tap to open it) and your letter on a page of its own |
| Het kladblok van Mistletoe | what Mistletoe counted: how often Mare woke him up, shook the snow globe, your hearts, the hearts she sent home in the pause, her stars, how long the evening took |
| Einde | Mistletoe asleep by the fire, and how many hidden gingerbread men she found |

Mistletoe is everywhere: on the cover, writing the foreword, in the margins with his blue pen,
in a chef's hat by the cookie. Tap him and he says something. About a dozen gingerbread men
have escaped into the book and hide on the pages, behind photos and drawings; the contents page
dares her to find them all.

**Turning the pages.** On a phone held upright she sees one page at a time; on a laptop (or a
phone or tablet on its side) the book lies open, two pages side by side. She swipes or drags a
page (it follows her finger), taps near its edge, or uses the arrows (or the arrow keys).
Everything is mirrored on the watch page, and the feed tells you which chapter she's reading.

**Keeping it.** The book is made on her phone from what the evening left there (like her
progress, nothing is sent anywhere). Browsers clear old website data now and then (Safari after
some weeks without a visit), so "Bewaar" (top right) offers two ways to keep a copy for good:

- **Download het boek**: one `.html` file with everything inside (the pages, her photos, the
  fonts and the page turning), about 1 to 3 MB. It opens in any browser, also without
  internet. Tip: on the evening, ask her to tap it once she's read the book (or to mail the
  file to herself).
- **Printen of opslaan als PDF**: every page on its own A5 sheet (on an A4 printer it prints
  smaller, one page per sheet). In the print dialog, choose "Save as PDF" (or on an iPhone,
  share the print preview).

**Looking at it before Christmas.** `boek/?demo` shows the whole book with a made-up evening
(little drawings instead of her photos, your own presents and texts, example texts where yours
aren't filled in yet). Nothing is saved, and the family's watch page doesn't see it.

**Changing it.** The words are in `boek/pages.js` (they use the names from `js/config.js`).
The times are in Rozenburg time (`flight.homeTimeZone`), with her time on Bonaire next to it in
the flight chapter. A game you add gets a chapter by itself (its title, time, stars, win message
and wish); for a page of its own, give it a builder in `GAMES` in `boek/pages.js`, and pass
`game.win({ ..., keepsake: { ... } })` whatever it should remember. The moments come from
`js/journal.js`: every event the watch page hears about passes there too, so the journal is
written whether or not anyone is watching.

## Short the first time, full when she plays again

On Christmas evening everyone is watching, so the games with the most in them play a shorter
version the first time she opens them. Once she has won a game, "Nog een keer spelen" (on its
hint card) gives her the full version:

| Game | The first time | Nog een keer spelen |
| --- | --- | --- |
| Kerstbakkerij | Four steps; the cookies stay on the counter after the oven | Plus moving them to the cooling rack with the wooden spatula |
| Klik & Print | A quicker pairing (fewer devices nearby, a 3-colour code) and two photos: the robin and Mistletoe | Four colours, and a third photo: the sleigh in front of the moon |
| Dobbelavond | Worp op Worp with two missions, and one round of Pienter | Three missions, and two rounds |
| Kerst in een pot | Two recipes to choose from, six jars on the shelf, three layers to weigh | A third recipe, nine jars, five layers (with a tiny pinch of cinnamon or salt: 1 to 3 grams, to the tenth of a gram) |

To try a version yourself, add `?full` or `?short` to a game's address (with `?dev` too if
you haven't won it yet), for example `games/dobbelen/?dev&full`. The choice is `game.full`
in `js/game-kit.js`; each game reads it.

## The baking game (Kerstbakkerij)

One present, four steps on one page (`games/bakken/`), together a batch of gingerbread with
wooden utensils. It's inspired by the wooden cooking utensils on her list. A chef cat explains
each step and cheers her on. After each step a ribbon shows her stars and moves on to the
next step by itself; after the last one she wins the present (one star rating: the average).
Nobody can fail: every step ends, even a burnt cookie (Mistletoe eats that one).

| Step | What she does | Stars for |
| --- | --- | --- |
| 1. Deeg maken (`mix.js`) | Drags (or taps) six ingredients into the bowl, then stirs in circles with a wooden spoon. Each ingredient has its own sound as it lands (a puff of flour, the butter's slap, sugar trickling, the egg cracking, the spices shaken, the honey's glug), the spoon sounds gritty at first and thick at the end, and the dough comes together with a flomp | Speed |
| 2. Rollen & steken (`roll.js`) | Slides the wooden rolling pin up and down until the dough reaches the dashed line, then picks cutters and stamps six cookies | Speed |
| 3. Bakken (`bake.js`) | The oven bakes unevenly: her six cookies sit on two shelves and each one turns golden in its own time (it twinkles, with a music-box note). She taps each one out right then, before it gets dark; it flies out onto the counter. Too early and it wiggles ("Die is nog bleek!"); left too long it burns and comes out by itself. First a moment to read what to do (the cookies sit there pale for about three seconds), then one after another starts to brown: each takes about 2.7 seconds to turn golden and stays golden for about 2.5 (Mistletoe points out the first one). About 15 seconds in all. The full version then has her slide them onto the cooling rack with the wooden spatula | How many came out golden (all 6: 3 stars) |
| 4. Versieren (`decorate.js`) | Traces the dotted icing line, taps on candy eyes and buttons, shakes on sprinkles; then her six cookies appear on a platter | Speed |

The shapes she cuts in step 2 are remembered, so the same cookies go into the oven and onto
the final platter. If she leaves halfway (or the page reloads), she carries on at the step
she was at. Each step's drawing is a `<template>` in `games/bakken/index.html`, and
`bakken.js` runs the steps in order.

**Making a step easier or harder:** the numbers are at the top of each step's `.js` file,
for example `TURNS_NEEDED` in `mix.js`, `ROLL_NEEDED` in `roll.js`, `GOLDEN` (the golden
window) and the cookies' `speed` and `start` in `bake.js`, and `NEEDED` (how much icing) in
`decorate.js`. The star thresholds are the
`starsFor(seconds, three, two)` calls.

**Changing what the chef says:** every line is a `chef.say("...")` in the step's `.js` file;
each step's heading and line for its ribbon are in the `resolve({...})` at its end.

**Testing it:** `games/bakken/?dev&step=3` starts at step 3, and **Nu winnen** skips the
whole game.

## The photo game (Klik & Print)

One present, three steps on one page (`games/fotoprinter/`), inspired by the mini photo
printer on her list. Mistletoe, in his Santa hat, talks her through it, and a little printer
sits at the bottom of the screen. After each step a ribbon shows her stars and carries on;
at the end her prints hang on a photo wall under a string of lights and she wins the
present (her stars: the average of pairing and photos). Like every present it's a "maybe":
`real: false` in `js/config.js`, so set it to `true` if you're giving her the printer.

| Step | What she does | Stars for |
| --- | --- | --- |
| 1. Koppelen (`pair.js`) | Taps the printer to switch it on, and a Bluetooth list fills up: three MiniPrints and some silly devices ("Rudolf's rode neus", "Oma's breimachine"). She flips the printer over to read its name on the label, picks hers, then taps back the colour code its light blinks (3 colours the first time, 4 in the full version; it blinks it again after ten quiet seconds). A test print rolls out: "Hallo Mare!" | Few mistakes |
| 2. Fotojacht (`hunt.js`) | Looks through a camera at a snowy Dutch village: swipe to look around, pinch (or 1×/2×/3×) to zoom. The photos to take: the robin while it sings, Mistletoe while he waves from one of his hiding spots, and (in the full version) Santa's sleigh in front of the moon. Each photo gets stars and a tip from Mistletoe; she prints it or tries again | Big enough, in the middle, the right moment, and not blurry (hold still) |
| 3. Kerst-selfie (`selfie.js`) | Asked first. With "Camera aan" her front camera fills the viewfinder, she drags a Santa hat, antlers and a red nose onto her face, and a 3-2-1 countdown takes the photo. With "Liever niet" (or no camera) Mistletoe prints a selfie of his own instead, or your `photos/fotoprinter.jpg` if you add one | |

Every photo slides out of the printer slowly and develops as it comes; she pulls it out
with a swipe up (or it comes loose by itself) and it lands on a little pile in the corner.
If the page reloads, she carries on at the step she was at, with the photos she printed.

**The prints stay.** They're saved in her browser, and back in the living room they show up
in the photo frames among your photos (the first time, the big frame shows them first).

**The camera** only switches on after she taps "Camera aan", and goes off as soon as the
photo is taken. The live camera image never leaves her phone: the family's watch page shows
"Selfie-tijd!" in its place. The selfie she prints is on her screen, so the family does see
that, and it's kept on her phone only. Nothing is uploaded anywhere.

**Changing things:** what Mistletoe says is in the step's `.js` file. The photo assignments
(`ALL_TASKS`, with how big the subject must be and Mistletoe's tips; the short version takes the
first two) are in `hunt.js`,
and the silly devices (`OTHERS`) at the top of `pair.js`. The village is plain SVG in
`games/fotoprinter/index.html`, with its animations in `scene.css`.

**Testing it:** `games/fotoprinter/?dev&step=2` starts at the photo hunt (with stand-in
prints for the steps before), and `step=3` at the selfie. **Nu winnen** skips the whole game.

## The dice game (Dobbelavond)

One present (`games/dobbelen/`, in the stocking), inspired by the two dice games on her list,
Keer op Keer deluxe and Clever deluxe. It's a game night with Mistletoe: two quick rounds that
play a real part of each game's loop, on one double-sided board. It's one of her real
presents: Keer op Keer 3 (see `items` in `js/config.js`). The wish line names both games
on her list; change it to whatever you like.

It starts with a **deluxe box** on the table. She taps it, the lid flies off, and out come a
wipe-clean board and a dice tray.

| Round | How it plays | Stars for |
| --- | --- | --- |
| 1. Worp op Worp (`worp.js`, after Keer op Keer) | A board of 9 columns and 7 rows of coloured boxes, with stars, column points and 4 jokers (!). Each throw has 3 colour dice and 3 number dice. She picks one of each and crosses off exactly that many connected boxes of that colour, starting in the middle column E or next to earlier crosses. A joker face (?) stands for any colour or number and costs an exclamation mark. She and Mistletoe take turns throwing: the thrower picks first and the other picks from the four dice that are left. Mistletoe has his own little board next to his face. It's played like the deluxe edition's cooperative side, with a mission card: fill column E, cross 3 stars (and in the full version: fill one more column). | Few throws (3 stars: 6 or fewer the first time, 8 or fewer in the full version) |
| Between | Mistletoe hands her the eraser: she wipes the board clean with her finger (a tap on the eraser does it for her), and the board flips over. | |
| 2. Pienter (`pienter.js`, after Clever) | Six dice: white, yellow, blue, green, orange and pink. She throws, picks one and uses it in its colour's area; every lower die slides onto the silver tray. She throws what's left, three picks in all. Then Mistletoe takes his turn (he always grabs the highest), and she may use one die from his silver tray. White counts as any colour; blue counts blue + white. Bonus boxes fire straight away and can set each other off: crosses, numbers, a re-roll, +1 (another die from the silver tray) and paw prints (worth as much as her weakest area at the end). One round the first time, two in the full version; then the areas are added up. | Points (3 stars: 22 or more for one round, 45 or more for two) |

**The deluxe touches:** the dice roll in a felt-lined dice tray; the colour dice and boxes have
shapes on them as well as colours (like the deluxe dice for colour-blind players); she draws
with a marker and wipes it off again ("no score pad needed"); the silver tray is a real tray on
the table; and Pienter has a new colour, as Clever deluxe has: flamingo pink, a small nod to
Bonaire. The names and boards are original (no copied score sheets or logos).

**Never too long:** Mistletoe plays along and leaves her good dice, and the dice quietly help a
little more the longer round 1 takes, so the missions are done in about 5 to 7 throws the
first time (6 to 10 in the full version). The short version takes about 2 to 3 minutes, the
full one 4 or 5. After round 1 her result is saved, so a reload starts at Pienter.

**On the watch page** the family sees the dice tumble and the crosses appear, and the list
follows along: what she threw (once the dice have landed), the columns she fills, every
mission, chain reactions and the final scores.

**Changing things:** what Mistletoe says is in `worp.js` and `pienter.js`. The board, the stars,
the column points, the missions (`MISSIONS`; the short version takes the first two) and the
dice's helping hand are in `worp-rules.js`; Pienter's areas, bonuses and the number of rounds
in the full version (`ROUNDS`) in `pienter-rules.js`. Those two files are only rules
(no drawing), so they're easy to change.

**Testing it:** `games/dobbelen/?dev&step=2` starts at Pienter, and `?dev&seed=7` gives the
same dice every time. **Nu winnen** skips the whole game.

## The jar game (Kerst in een pot)

One present (`games/potten/`, behind the armchair), inspired by three things on her list: storage
jars (voorraadpotten), a precision scale for weighing food, and cookbooks. Mistletoe's cookbook
has recipes for Christmas presents in a jar; she makes one, weighing every layer to the gram,
and wraps it up. It's one of her real presents: the jars (see `items` in `js/config.js`: the
scale and the cookbooks stay a game only).

| Step | What she does | Stars for |
| --- | --- | --- |
| The cookbook (`book.js`) | "Het kerstkookboek van Mistletoe" lies on the counter. She opens it and leafs through the recipes (arrows or a swipe): *Warme chocolademelk*, *Kerstgranola* and, playing again, *Kerstkoekjes-mix*. Each recipe has a drawing of the finished jar, what goes in it, and a note from Mistletoe. "Deze maak ik!" picks one | |
| 1. De voorraadkast (`pantry.js`) | A cupboard full of glass storage jars with handwritten labels: clip-top, bamboo and screw lids. She taps the ones on the shopping list; some look alike (sugar, salt and rice; cacao and coffee; nuts and coffee beans), so she reads the labels. Mistletoe jokes about the wrong ones | No wrong jars: 3 stars |
| 2. Afwegen (`weigh.js`) | A precision scale with an LCD that shows tenths of a gram, and a big empty jar on top: 412,6 g, so first **TARRA**, and again before every layer. She holds the jar in her hand to pour (the longer she holds, the faster it flows, and a little more comes out after she lets go), taps for a pinch, and scoops out the extra with "Lepel eruit" if she poured too much. "Klaar" when she's happy; exactly on the target and it goes by itself ("Precies 50,0 g!"). The layers stack up in the jar | How close every layer is (within 1%, or half a piece for nuts and the like: 3 stars) |
| 3. Inpakken (`pack.js`) | The lid clicks shut, a gingham cloth on top, a red bow with the topping tucked in (a candy cane, a cinnamon stick or a star cookie cutter) and a tag that writes itself: "Voor Mare" | |

The family sees it all: the pages turning, the numbers running up on the scale while she pours
(shout "stop!"), and the feed says what she picked and how close each layer was ("Precies
75,0 g suiker! Op de gram"). If the page reloads, she carries on at the step she was at, with
the same recipe.

**Changing things:** the recipes, the ingredients and how they pour are in `recipes.js`: the
layers and their grams (`layers`, and `short` for the first play), the lookalike jars
(`decoys`), each ingredient's label, flow and pinch, and what Mistletoe says about a wrong jar.
How close counts as perfect is `tolerance()` there too. What Mistletoe says while weighing is in
`weigh.js`; the drawings (jars, textures, the LCD) are in `art.js`.

**Testing it:** `games/potten/?dev&step=2` starts at the scale (`&recipe=granola` or
`&recipe=koekjes` for another recipe), and **Nu winnen** skips the whole game.

## The look

Everything shares one palette and one set of materials, so the room, the
games, the watch page and the book feel like one place: Mistletoe's house on
Christmas Eve. The pieces live at the top of `css/style.css`:

- **Colours**: night greens, cranberry, gold, paper and candlelight
  (`--night`, `--cranberry`, `--gold`, `--gold-light`, `--paper`, `--candle`...).
- **Materials**: warm paper with a faint grain (`--grain`) for notes, speech
  bubbles and tags; glossy candy buttons (`.btn`, recolour one with `--btn-bg`
  and `--btn-edge`, or use `.btn--gold`); glass for quiet buttons and pills.
- **Depth**: three warm shadows (`--shadow-soft`, `--shadow-lift`,
  `--shadow-float`) and three corner sizes (`--r-sm`, `--r-md`, `--r-lg`).
- **Motion**: `--ease-out` for things settling, `--ease-spring` for happy
  things, and three speeds (`--dur-fast`, `--dur-med`, `--dur-slow`). If her
  phone asks for less motion, everything stops moving (the last block of
  "Confetti canvas and motion preferences").

**The rooms around the games.** Every game is played somewhere in the house,
painted behind it on `body::before` (and its light on `body::after`), so the
games themselves aren't touched:

- Kerstbakkerij: the kitchen, with green hand-painted Dutch tiles, a garland
  with lights on the beam and red cupboards. Wide screens also get a snowy
  window and a shelf of baking things.
- Kerst in een pot: the pantry, with plum wallpaper, a garland of dried
  orange slices and cinnamon, baskets under the counter. Wide screens: shelves
  of jars and a chalkboard.
- Klik & Print: a photo studio, with teal wallpaper and a desk the printer
  stands on. A line of polaroids on pegs (a phone just gets the fairy lights).
  Wide screens: a cork board of photos (Mistletoe is on one) and an old camera.
- Dobbelavond: the wooden table seen from above, under a lamp. Wide screens:
  hot chocolate and cookies on one side, a candle and the score pad on the other.
- Any other game: a hallway with green wallpaper and a garland.

**What moves.** Everything that moves is CSS, started by a class or by the
page loading, so it plays on the family's laptop too and costs the live view
nothing:

- Arriving anywhere, things come in one after another: the game bar's
  buttons, name and step tag, then Mistletoe; the room's greeting and buttons;
  on the watch page the header, her phone and the cards. Dialogs spring open.
- Mistletoe is never quite still: he blinks, an ear twitches, and when he
  talks his words rise into the bubble, his hat flops after him, and he bobs,
  hops (happy), jumps (amazed) or shakes his head (oops). In the room he sleeps
  in the armchair with his tummy rising and falling and z's floating up, and
  his head comes up with a start when he's woken.
- The rooms breathe: specks of dust drift up through the lamplight in every
  game, the fairy lights twinkle, snow falls past the kitchen window, the candle
  on the dice table flickers and steam curls up from the hot chocolate. In the
  living room the stockings sway, the sign swings on its string, the baubles
  turn on their hooks and the firelight flickers.
- Wins: the tag springs open and its kicker, heading, stars (each catching
  the light), dots and button arrive in turn; a glint runs over the button.
  The step tag hops when the step changes, the candy cane rolls, a dragged
  ingredient leans the way it's carried and the bowl bounces when it lands.
- On the watch page, a heart or a cheer you send flies from its button to her
  phone.

If her phone asks for less motion, all of it stops (the last block of
"Confetti canvas and motion preferences" in `css/style.css`).

The fairy lights twinkle (two layers on `.game-bar::before` and `::after`).
The pictures are SVG files in `assets/scenes/`, hosted with the site. To make
a room for a new game, give its `<body>` its own class and paint
`.yourgame-page::before` like the kitchen in `games/bakken/bakken.css`
(`var(--beam-art)` is the wooden beam behind the game bar).

## Adding a game

1. Add a present in `js/config.js` and fill in its `title` (the game's name), `wish` (the thing
   on her list it's about), `real`, `hint`, a `color` and a free `spot` (`curtain` or `table`).
2. Copy `games/template/` to a new folder, e.g. `games/sneeuwbal/`.
3. In the new `game.js`, set `GAME_ID` to the present's `id` (say `"sneeuwbal"`).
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
6. Her Christmas book gives the game a chapter by itself (title, time, stars, the win's
   message and the wish). See "Her Christmas book" for giving it a page of its own.

Want the chef cat in your game? Use the shared kit like the baking and photo games do:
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
swipe, zoom, win and unwrap, her finger as a gold ring where she touches, and a running "so
far" list next to it. Connect the laptop to a TV if you can.

**What the family sees is what she sees:**

- The same page, with the same CSS files and her phone's own notch and home-bar margins.
- Her sounds: every sound effect on her phone plays on the laptop too (switch sound on with
  "Zet geluid aan"). Her music box and the crackling fire stay on her phone.
- Her confetti, at the same spot on her screen.
- Between pages, the present's wrapping paper stays over her screen until the next page
  arrives, then tears open, just as it did for her. Going into a game, you see her paper
  wait with "Tik om open te scheuren" until she taps it.
- When she switches to another app for a moment, her screen dims with "Mare kijkt even
  ergens anders"; if her connection hiccups, a small note says so.
- The "now" line above the list follows along ("Mare kijkt rond in de woonkamer", "Mare gaat
  naar Kerstbakkerij", "Mare is even in een andere app").

While the watch page is connected, her screen shows a small "Live met de familie" badge,
so she knows. (In the games and the book it's only "Live", in a corner: on an iPhone with
Safari's bars in view, the button she plays with is right at the bottom.) Only the quest's own
pages are shared, never the rest of her phone.

**Cheer her on** ("Moedig Mare aan"). The watch page has buttons for hearts, applause and
the like, a few quick phrases ("Je kunt het!", "Bijna!") and a box to type a short message.
They pop up on her screen while she plays; in a game at the top, so they never lie on the dice
or the scale. To change the quick phrases, edit the `data-say`
buttons in `watch/index.html`. While the family is watching, a heart appears in her top
bar: tapping it sends a hug ("Stuur de familie een knuffel"), which fills the laptop with
hearts. The reveal at the end has a hug button too.

**A photo of all of you** ("📸 Stuur een foto"). The laptop's camera opens in a small window
(the browser asks for permission the first time), everyone squeezes in, and "Lach maar! 3, 2,
1..." takes the picture. Add a caption if you like ("Liefs uit Rozenburg" is filled in) and
press "Stuur naar Mare". It drops onto her screen like a polaroid for a few seconds (taps go
straight through it, so it never gets in the way of a game), and from then on it hangs in the
photo frames in her living room: once the polaroid has gone, it's in the big frame (if she's
in a game, it's the first photo to come by when she's back in the room). No camera,
or rather send a photo you already have? "Kies een foto" sends a picture from the laptop
instead. The camera is only on while that window is open, and the photo goes straight to her
phone (encrypted on the back-up route): it isn't stored anywhere else. Right after she has
unwrapped the big present, the button lights up: a good moment for a photo of everyone.

**Her time.** Under the title the watch page shows what time it is where she is ("Bij Mare op
Bonaire is het nu 14:32"), from `flight.timeZone` in `js/config.js`.

**"Klaar voor kerstavond?"** While the watch page waits for her, it checks `js/config.js` for
you: the games that are ready, when her first present comes (and whether two presents are
marked real, as it needs), whether the reveal message and the secret letter are still the
example text, room photos that aren't there yet, and files you named (a `realPhoto`, the
reveal's photo or video) that can't be found. With something left to do it's open, with a
gold "!"; when all is well it folds up to "Alles staat klaar voor kerstavond". It never says
which presents are real, and it disappears as soon as her screen shows. Open the watch page a
day or two before and have a look.

**The big buttons.** After her second game, a gold panel appears at the top of the watch page,
"Een écht cadeau voor Mare!", with "Ze mag uitpakken!": then she unwraps her first present.
After it, a green one for the pause, "Mare mag weer verder!" (see "Her first present, and the
pause" above). At the end, when she has guessed, the gold panel comes back with her guess.
They're yours to press (and if her phone is locked just then, it still gets there: see the same
part above). Then she unwraps the present herself, with her finger (the bow, the
paper, the lid, then each real present), and you see every rip of the paper (see "How Wat zou
het worden? plays" above).

**Sound on the laptop.** Click "Zet geluid aan" in the top bar to switch on the laptop's sound: it
then plays every sound effect she hears (and a few bells when she's waiting for your sign).

**How it works.** Her page and the watch page connect directly with WebRTC through
[PeerJS](https://peerjs.com). PeerJS's free cloud service only introduces the two devices.
If a direct connection isn't possible, it relays through a free TURN server, and if that fails
too there's a back-up route (below). Nothing passes through a server you'd need to sign up
for, and nothing is stored. [rrweb](https://github.com/rrweb-io/rrweb) sends the page's HTML
and each change to it, and the watch page rebuilds it, so it's sharp at any size and uses very
little data. New games you add are watchable automatically. The family also sees her looking
around the room, and the list says where she found each present.

To keep it smooth on both ends:

- **Her phone** starts copying a page at a quiet moment (not in the middle of a swipe), sends
  the first copy of each page zipped (the living room goes from over 700 KB to about 100 KB), and
  leaves the CSS for the laptop to load itself.
- **The laptop** plays her changes back at her pace instead of the moment they arrive. Every
  message carries her phone's time, and a tick every second lets the laptop line up the two
  clocks; it then stays a fraction of a second behind her (more on a patchy connection, less on
  a good one) so movements come out even instead of in bursts. Her scroll positions arrive about
  20 times a second, and the laptop glides between them, on the watch page's own clock: the copy
  of her page sits in a frame that isn't allowed to run scripts, and Safari then runs nothing
  timed for that frame, so a glide timed there left the copy standing still while she swiped.
  If a change ever can't be copied, it
  asks her phone for a fresh copy of the page instead of freezing. (`watchStats` in the browser
  console shows what's coming in.)

### She starts when you're watching

At the start of each visit her phone shows a waiting screen, "Even wachten... De familie in
Rozenburg zet het scherm klaar", until the watch page is connected and showing her screen.
Then it says "De familie kijkt mee!" and she can tap her boarding pass (or she's back where she
was, when she opens the link again halfway). A game page she opens
straight from a link waits the same way. Once she's in, she stays in for the rest of the visit:
if the connection drops halfway through a game, her game carries on and the live view
reconnects by itself.

- **`?start`** skips the waiting screen (`https://north-pole-workshop.github.io/?start`), until
  that browser tab is closed. Use it to test and play without the watch page. It's also the way
  out on the day: if nothing else works, send her that link on WhatsApp.
- Devices with `?live=off` don't wait either (they don't send anything).
- After the big reveal it's all hers: when she comes back later to look around, there's no
  waiting screen.
- `requireWatching: false` in `js/config.js` switches the waiting screen off for everyone.

### Making sure the family view connects

The watch page and her phone look for each other along **two routes at once** and use the
first that works:

1. **Direct** (the normal one): WebRTC through PeerJS, as above.
2. **Back-up route**: three free public message servers (EMQX, HiveMQ and Eclipse's, `relays`
   in `js/config.js`; Eclipse's uses port 443, which almost no network blocks). Used when the
   direct route isn't up within a few seconds, for example when PeerJS's free service is down
   or a mobile network blocks direct connections. Everything is encrypted before it leaves her
   phone or the laptop, and the channel name is scrambled, so the servers only pass on data
   they can't read. As soon as the direct route works, it switches back.

Next to "Live" at the top of the watch page, a small label says which one is in use: "direct"
or "via reserveroute". The code box shows how both routes are doing ("Directe route: klaar ·
Reserveroute: 3 van 3 servers").

**The code.** The watch page shows a 4-digit code under "Lukt het niet vanzelf?" (the same
code every time on that laptop). If she has been waiting for 15 seconds, her waiting screen
asks for it: "Duurt het lang? Vraag de familie om de code op hun scherm". Read it out to her and
she types it in. That gives her phone a private line to exactly that laptop, on both routes,
even if something about the connection name doesn't match. If the code finds nothing after a
while, her screen asks whether it's right.

**It looks after itself:**

- Every 2 seconds the watch page tells her phone it's still there. If either side hears nothing
  for 7 or 8 seconds (laptop asleep, Wi-Fi gone), it drops that link and starts looking again.
  They find each other by themselves, usually within a few seconds.
- If PeerJS's service loses track of either side, they sign in again.
- One watch page shows her screen at a time. If a second one is opened (another laptop, or an
  old tab left open somewhere), the newest one takes over within a few seconds, and the old one
  says "Een ander scherm kijkt nu mee", with a "Hier kijken" button to take it back. A laptop
  that went to sleep with the watch page open doesn't block anything: the new page uses a spare
  connection name and her phone finds it there.

No one can promise that every network on Bonaire plays along, so do the practice run and keep
the plan B handy:

**Practice before the day:**

1. On the laptop you'll use, open the watch page and note the code.
2. On your phone, switch Wi-Fi off (**mobile data** is the hardest case) and open the quest. You
   should see "Even wachten...", then "De familie kijkt mee!". Play a bit, and look at the
   status on the laptop: "direct" is best, "via reserveroute" is fine.
3. Close the watch page, open the quest on your phone again in a new tab, wait for the code box,
   type the code, then open the watch page again. It should connect.
4. Shut the laptop lid for a minute and open it: the watch page should pick her screen up again.
5. Afterwards, open `?reset` on your phone (so your progress is gone), and `?live=off` if you'll
   keep playing on it.

**On Christmas evening:**

- Open the watch page a few minutes before she starts, and leave it open. Keep the laptop
  plugged in, and set it not to sleep (the watch page asks the laptop to keep its screen on,
  but a power plan can still win). Check that "Klaar voor kerstavond?" says all is well, and
  click "Zet geluid aan" once so you hear her sounds too.
- She's waiting and nothing happens? After 15 seconds read her the code from the laptop.
- Her waiting screen says "Is je internet aan?": her phone can't reach anything; check her
  Wi-Fi or data.
- Last resort: send her `https://north-pole-workshop.github.io/?start` on WhatsApp so she can
  play anyway, and ask her to share her screen in a WhatsApp, FaceTime or Google Meet call.

**A stronger direct route (optional).** The direct route already uses free STUN servers and
PeerJS's free TURN relays, and the back-up route covers the rest. If you want more anyway, make
a free account at Metered: Open Relay gives 20 GB of TURN a month, which is plenty for one
evening. [Sign up](https://dashboard.metered.ca/signup), pick the free plan and give the app a
name. In the dashboard under TURN Server you'll find the API key. Put the address in
`js/config.js`:

```js
turnCredentialsUrl: "https://YOURAPPNAME.metered.live/api/v1/turn/credentials?apiKey=YOUR_API_KEY",
```

Her phone and the laptop fetch fresh TURN passwords from there. `js/config.js` is public, so
anyone reading it could use your 20 GB; for one evening that's a small risk, and you can delete
the key afterwards. You can also add fixed STUN/TURN servers with `iceServers: [ ... ]` (they're
added to the built-in ones), for example from [ExpressTURN](https://www.expressturn.com):

```js
iceServers: [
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

The connection name is `live.room` in `js/config.js`. Keep it random: it must be unique on
PeerJS's free service. (The watch page also holds `-2` and `-3` versions of it as spares.)

**Testing the live view without the internet** (optional): run your own PeerJS server with
`npx peer --port 9000`, and add `server: { host: "localhost", port: 9000, path: "/", secure: false },`,
`iceServersOnly: true,` and `relays: [],` to the `live` block in `js/config.js`. Remove them
again before pushing.

## Publishing changes

```bash
git add .
git commit -m "Add snowball game"
git push
```

GitHub Pages updates a minute or two after each push (check the **Actions** tab).
Browsers may keep the old version for up to 10 minutes, so test in a private tab if
a change doesn't show up. The watch page says which version is online: open it before she's
on, and look under "Klaar voor kerstavond?" (the last line, from `js/version.js`).

## Good to know

- Progress lives in the browser on her device, and so do her printed photos and the photos
  the family sends. If she switches from phone to laptop, she starts over there. Dev mode's
  **Alles vinden** and **Alles uitpakken** can help catch her up.
- Her phone's screen stays on while the quest is open (so it doesn't lock while she waits for
  your sign); it behaves normally again as soon as she leaves the site.
- Once she has found a present, its game loads quietly in the background while she looks
  around the room (`js/warmup.js`), so tapping it opens the game at once, even on a slow
  connection.
- `js/config.js` is a public file, like the rest of the site. Your `real: true` marks and the
  reveal text are in it, so someone who reads the code could peek. If that worries you,
  push the real answer (the marks, the message, the photo) on the day itself.
- Testing the first present? In dev mode, **Eerste cadeau** in the room sets up two played
  games and brings it on (it needs two presents marked `real: true`, as they are now).
- Missing photos show up as 404 errors in the browser's developer console. That's expected
  and harmless: the painted placeholder shows instead.
- Testing on your own phone? Add `?start` so you don't have to open the watch page, open
  the site with `?reset` afterwards so she starts fresh, and `?live=off` so your phone doesn't
  send to the watch page.
- The link preview image URL in `index.html` (`og:image`) includes the site address.
  Update it if the organization name changes. The preview picture (`assets/share.jpg`)
  shows the room with her name; if you change `recipientName`, it still says "Mare".
- Fonts are Grandstander and Caveat from Google Fonts, and Fraunces (the storybook text in
  her Christmas book), self-hosted under the SIL Open Font License (see `assets/fonts/`).
- Her Christmas book is made on her phone, from what the evening left there. If she switches
  devices, the book on the new one only knows that device's evening; the copy she downloads
  ("Bewaar") keeps everything.
- PeerJS and rrweb are MIT licensed (see `js/vendor/LICENSES.txt`).
