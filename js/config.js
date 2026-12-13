// ==========================================================================
//  The one file you edit to set up the quest.
//
//  How it works: every present in the room holds a minigame about something
//  on her wish list. She can play them in any order. A won game doesn't give
//  her the real present, only a hint ("Hmm... wat zou het zijn?"). Which
//  things she actually gets stays a mystery until the big reveal at the end,
//  after she has guessed. You decide when that moment comes (see `reveal`).
//
//  Each present has:
//    id      a short unique name, also used to save progress (don't change it
//            once she's started playing, or that present wraps itself up again)
//    title   what the gift tag says: the name of the game
//    wish    the thing on her wish list the game is about. She sees it on her
//            list once she has played the game, and picks from these when she
//            guesses at the end. Write it plainly or keep it vague.
//    real    true if she actually gets this one. Only shown at the reveal:
//            at the very end she unwraps every real one herself, inside the
//            big present, in this same wrapping paper.
//    realPhoto  optional, for a real one: a photo of the actual present
//            (e.g. "photos/echt-bakken.jpg"), shown when she unwraps it
//    color   wrapping paper: "cranberry", "frost", "gold", "plum" or "holly"
//    spot    where it hides in the living room: "couch", "tree", "stocking",
//            "armchair", "curtain" or "table" (one present per spot, up to 6)
//    game    folder of the game, or null while you're still making it (the
//            present is then left out until it has one; see the bottom of
//            this file)
//    hint    the card that comes out of the present after she wins: a teaser,
//            not the answer. Keep it short: the card goes by itself after
//            enough time to read it (12 seconds at most), though tapping the
//            present shows it again. Use "\n" for a new line.
// ==========================================================================

export const config = {
  // All text on the site is in Dutch. These two names appear in it:
  recipientName: "Mare",
  fromName: "je Secret Santa",

  // The cat on the armchair, who is also the chef in the baking game
  catName: "Kaneel",

  // Each visit starts with a flight from where she is to your house, then the
  // front door. Set `flight: null` to skip the flight and start at the door.
  flight: {
    from: "Bonaire",          // where she is: on her boarding pass, the flight map and the airport
    fromCode: "BON",
    to: "Rozenburg",          // where you are
    number: "KV 2512",        // the flight number on her boarding pass
    seat: "24A",
    km: 7750,                 // the distance, counting down on the flight map
    minutes: 540,             // and the flight time
    temperature: { from: 29, to: 4 }, // °C, there and here
    timeZone: "America/Kralendijk",   // the watch page shows what time it is where she is
    homeTimeZone: "Europe/Amsterdam", // yours: the times in her Christmas book (boek/) are in this one
    welcome: "Bon bini",      // Kaneel says hello with this ("welcome" in Papiamentu)
  },

  // Names on the three stockings over the fireplace, left to right.
  // "{name}" is her name. Leave a name empty ("") for a plain stocking.
  stockings: ["", "{name}", ""],

  // false: she can play the presents in any order.
  // true: they unlock one after another, in the order below.
  sequential: false,

  // Live view: the family watches her screen on your laptop.
  // Open <your site>/watch/ on the laptop and keep it open; her pages connect to it.
  live: {
    enabled: true,
    // Private name for the connection. Letters, digits and dashes only.
    // It must be unique on PeerJS's free service, so keep it random.
    room: "npw-92c8wtwfm7yp",
    // true: she can only start once the watch page is connected and showing
    // her screen (a waiting screen until then). Add ?start to the address to
    // play without it, e.g. while you test.
    requireWatching: true,
    // The back-up route, used when the direct connection doesn't come up:
    // free public message brokers (the third one uses port 443, which almost
    // no network blocks). Everything is encrypted before it leaves her phone
    // or the laptop. [] switches the back-up route off.
    relays: [
      "wss://broker.emqx.io:8084/mqtt",
      "wss://broker.hivemq.com:8884/mqtt",
      "wss://mqtt.eclipseprojects.io/mqtt",
    ],
    // Extra STUN/TURN servers for the direct route, added to the free ones
    // built in (see the README). null: just the built-in ones.
    iceServers: null,
    // Optional: the address that hands out TURN passwords for a free TURN
    // account (e.g. Open Relay by Metered, see the README), apiKey included.
    turnCredentialsUrl: null,
  },

  // Her photos. Drop image files with these names into the photos/ folder
  // (or change the names here). Any that are missing show a painted winter
  // scene instead, so nothing breaks. Captions are optional.
  photos: {
    // In the living room. Tapping a frame zooms in on it; she swipes through all the photos right there.
    wall: { src: "photos/wall.jpg", caption: "" },       // the big frame above the couch
    mantel: { src: "photos/mantel.jpg", caption: "" },   // the little frame on the mantel
    globe: { src: "photos/globe.jpg", caption: "" },     // inside the snow globe on the windowsill

    // Pinned in the four steps of the baking game (the last one also shows when she wins)
    mix: { src: "photos/mix.jpg", caption: "" },
    roll: { src: "photos/roll.jpg", caption: "" },
    bake: { src: "photos/bake.jpg", caption: "" },
    decorate: { src: "photos/decorate.jpg", caption: "" },

    // In the photo printer game: printed instead of a selfie if she'd rather not use her camera
    fotoprinter: { src: "photos/fotoprinter.jpg", caption: "" },

    // Tucked into the cookbook in "Kerst in een pot" (and shown when she wins it)
    kookboek: { src: "photos/kookboek.jpg", caption: "" },

    // Extra photos that only show up when she swipes through a frame. Add as many as you like.
    album: [
      { src: "photos/album-1.jpg", caption: "" },
      { src: "photos/album-2.jpg", caption: "" },
      { src: "photos/album-3.jpg", caption: "" },
    ],
  },

  presents: [
    {
      id: "bakken",
      title: "Kerstbakkerij",
      wish: "Houten keukengerei",
      real: true,
      realPhoto: null, // e.g. "photos/echt-bakken.jpg": shown when she unwraps it at the end
      color: "cranberry",
      spot: "couch",
      game: "games/bakken/",
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Pollepels, spatels, een deegroller...\nZou je er echt een paar krijgen? Of was het alleen een spelletje?",
      },
    },

    {
      id: "fotoprinter",
      title: "Klik & Print",
      wish: "Mini fotoprinter",
      real: false, // true if you're getting her the printer
      color: "frost",
      spot: "tree",
      game: "games/fotoprinter/",
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Klik, zoem, en daar rolt je foto eruit...\nZou je er echt een krijgen? Of was het alleen een spelletje?",
      },
    },

    {
      id: "dobbelen",
      title: "Dobbelavond",
      wish: "Keer op Keer deluxe & Clever deluxe",
      real: false, // true if you're getting her the dice games (or one of them: say which in `reveal`)
      color: "gold",
      spot: "stocking",
      game: "games/dobbelen/",
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Gooien, kiezen, afkruisen... en daarna alles weer uitvegen.\nZou je ze echt krijgen? Of was het alleen een spelletje?",
      },
    },

    {
      id: "potten",
      title: "Kerst in een pot",
      wish: "Voorraadpotten, precisieweegschaal & kookboeken",
      real: false, // true if you're giving her (some of) these: say which in `reveal`
      color: "plum",
      spot: "armchair",
      game: "games/potten/",
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Potten op een rij, afgewogen tot op de gram, een recept uit het boek...\nZou je ze echt krijgen? Of was het alleen een spelletje?",
      },
    },

    // Room for more games (the room has six hiding spots; "curtain" and
    // "table" are still free). Copy games/template/ to make one, add a present
    // here with its `game` folder, and fill in the rest.
  ],

  // The big reveal, once every game is played. First she guesses which
  // things from her list she really gets. Then she unwraps the big present
  // herself: the bow, the paper, the lid, and inside each present marked
  // `real: true` above, one by one. After that this shows, with all of them.
  reveal: {
    heading: "Dit krijg je écht!",
    message: "Schrijf hier wat ze echt krijgt.", // while it still says "Schrijf hier", she sees no message
    photo: null, // e.g. "photos/onthulling.jpg", a picture of the real present
    video: null, // e.g. "photos/onthulling.mp4", the family showing it
    // true: she may only start unwrapping once you press the big button on
    // the family's watch page, so you pick the moment. If the watch page
    // isn't connected, she can start herself. false: she can always start.
    familyButton: true,
  },

  // A last surprise after the reveal: the big frame tips crooked and an
  // envelope falls out; tapped, this letter slides out of it. Add a video too
  // if you like, e.g. the family saying "Vrolijk kerstfeest" (an .mp4 in the
  // photos/ folder).
  secret: {
    afterReveal: true, // only once the big reveal is done (false: any time)
    heading: "Een geheimpje, alleen voor jou",
    message: "Schrijf hier je geheime bericht.", // while it still says "Schrijf hier", there's no envelope
    video: null, // e.g. "photos/message.mp4"
  },
};

// ---------------------------------------------------------------------------
// (Nothing to edit below this line.)
// A present without a game yet (game: null) is left out of the quest
// altogether: not in the room, not on her wish list, not in the counts or
// the guess. So the games that are ready make a complete quest, and the
// ending comes once those are played. With ?dev in the address it shows up
// anyway, stuck in the room as "Wordt nog ingepakt".
// ---------------------------------------------------------------------------
const devMode = (() => {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("dev")) return params.get("dev") !== "off";
    return sessionStorage.getItem("secret-santa-dev") === "1";
  } catch {
    return false;
  }
})();
if (!devMode) config.presents = config.presents.filter((present) => present.game);

// Example text that's still in place ("Schrijf hier ...") never reaches her
// screen: it's left out, or a general line takes its place. The watch page
// lists what's left to fill in, under "Klaar voor kerstavond?".
config.unfilled = [];
const isExample = (text) => typeof text === "string" && /^\s*schrijf hier\b/i.test(text);
if (isExample(config.reveal?.message)) {
  config.reveal.message = "";
  config.unfilled.push("reveal.message");
}
if (isExample(config.secret?.message)) {
  config.secret.message = ""; // no envelope behind the frame then (unless there's a video)
  config.unfilled.push("secret.message");
}
for (const present of config.presents) {
  if (isExample(present.hint?.message)) {
    present.hint.message = "Zou je het echt krijgen? Of was het alleen een spelletje?";
    config.unfilled.push(`hint:${present.id}`);
  }
}
