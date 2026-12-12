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
//    real    true if she actually gets this one. Only shown at the reveal.
//    color   wrapping paper: "cranberry", "frost", "gold", "plum" or "holly"
//    spot    where it hides in the living room: "couch", "tree", "stocking",
//            "armchair", "curtain" or "table" (one present per spot, up to 6)
//    game    folder of the game, or null while you're still making it (the
//            present then stays stuck: "Wordt nog ingepakt")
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
    // Extra relay servers, only if the connection fails on some network
    // (see the README). null uses the free ones PeerJS provides.
    iceServers: null,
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
      color: "cranberry",
      spot: "couch",
      game: "games/bakken/",
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Pollepels, spatels, een deegroller...\nZou je er echt een paar krijgen? Of was het alleen een spelletje?",
      },
    },

    // Room for more games. Copy games/template/ to make one, set `game` to its
    // folder and fill in the rest. Delete the ones you don't need.
    {
      id: "spel-2",
      title: "Spelletje 2",
      wish: "Iets van je lijstje",
      real: false,
      color: "frost",
      spot: "tree",
      game: null,
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Schrijf hier een hint.",
      },
    },
    {
      id: "spel-3",
      title: "Spelletje 3",
      wish: "Iets van je lijstje",
      real: false,
      color: "gold",
      spot: "stocking",
      game: null,
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Schrijf hier een hint.",
      },
    },
    {
      id: "spel-4",
      title: "Spelletje 4",
      wish: "Iets van je lijstje",
      real: false,
      color: "plum",
      spot: "armchair",
      game: null,
      hint: {
        heading: "Hmm... wat zou het zijn?",
        message: "Schrijf hier een hint.",
      },
    },
  ],

  // The big reveal, once every game is played. First she guesses which
  // things from her list she really gets; then the big present opens and
  // shows this, plus the presents marked `real: true` above.
  reveal: {
    heading: "Dit krijg je écht!",
    message: "Schrijf hier wat ze echt krijgt.",
    photo: null, // e.g. "photos/onthulling.jpg", a picture of the real present
    video: null, // e.g. "photos/onthulling.mp4", the family showing it
    // true: you open it with the big button on the family's watch page, so
    // you pick the moment. If the watch page isn't connected, she can open
    // it herself. false: she always opens it herself.
    familyButton: true,
  },

  // A last surprise after the reveal: the big frame tips crooked and an
  // envelope falls out; tapped, this letter slides out of it. Add a video too
  // if you like, e.g. the family saying "Vrolijk kerstfeest" (an .mp4 in the
  // photos/ folder).
  secret: {
    afterReveal: true, // only once the big reveal is done (false: any time)
    heading: "Een geheimpje, alleen voor jou",
    message: "Schrijf hier je geheime bericht.",
    video: null, // e.g. "photos/message.mp4"
  },
};
