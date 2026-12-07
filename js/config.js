// ==========================================================================
//  The one file you edit to set up the quest.
//
//  Each present has:
//    id      a short unique name, also used to save progress (don't change it
//            once she's started playing, or that present re-locks)
//    title   what the gift tag says
//    color   wrapping paper: "cranberry", "frost", "gold", "plum" or "holly"
//    spot    where it hides in the living room: "couch", "tree", "stocking",
//            "armchair", "curtain" or "table" (one present per spot, up to 6)
//    game    folder of the game that unlocks it, or null while you're still
//            building it (the present then shows "Still being wrapped")
//    reveal  what she sees when she unwraps it. Use "\n" for a new line.
// ==========================================================================

export const config = {
  recipientName: "cousin",
  fromName: "your Secret Santa",

  // The cat on the armchair, who is also the chef in the baking games
  catName: "Nutmeg",

  // Names on the three stockings over the fireplace, left to right.
  // "{name}" is her name. Leave a name empty ("") for a plain stocking.
  stockings: ["", "{name}", ""],

  // true: presents unlock one after another, in the order below.
  // false: every finished game can be played in any order.
  sequential: true,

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
    // In the living room. Tapping any of them opens the photo album.
    wall: { src: "photos/wall.jpg", caption: "" },       // the big frame above the couch
    mantel: { src: "photos/mantel.jpg", caption: "" },   // the little frame on the mantel
    globe: { src: "photos/globe.jpg", caption: "" },     // inside the snow globe on the windowsill

    // A pinned photo in each baking game, also shown when she wins it
    mix: { src: "photos/mix.jpg", caption: "" },
    roll: { src: "photos/roll.jpg", caption: "" },
    bake: { src: "photos/bake.jpg", caption: "" },
    decorate: { src: "photos/decorate.jpg", caption: "" },

    // Extra photos that only appear in the album. Add as many as you like.
    album: [
      { src: "photos/album-1.jpg", caption: "" },
      { src: "photos/album-2.jpg", caption: "" },
      { src: "photos/album-3.jpg", caption: "" },
    ],
  },

  // The surprise: at the end of the photo album, the big frame swings aside
  // and she finds an envelope with this note. Add a video too if you like,
  // e.g. the family saying Merry Christmas (an .mp4 in the photos/ folder).
  secret: {
    afterAllPresents: true, // only reveal it once every present is unwrapped
    heading: "A secret, just for you",
    message: "Write your secret message here.",
    video: null, // e.g. "photos/message.mp4"
  },

  // The four baking games make one batch of gingerbread, in recipe order.
  // Write each reveal for the present she should open (the wooden utensils!).
  presents: [
    {
      id: "mix",
      spot: "couch",
      title: "Mix the dough",
      color: "cranberry",
      game: "games/mix/",
      reveal: {
        heading: "Dough: done!",
        // e.g. "Every baker needs a trusty spoon.\nOpen the long, thin present!"
        message: "Write which present to open here.",
      },
    },
    {
      id: "roll",
      spot: "tree",
      title: "Roll and cut",
      color: "frost",
      game: "games/roll/",
      reveal: {
        heading: "Rolled to perfection!",
        message: "Write which present to open here.",
      },
    },
    {
      id: "bake",
      spot: "stocking",
      title: "Bake",
      color: "gold",
      game: "games/bake/",
      reveal: {
        heading: "Golden brown!",
        message: "Write which present to open here.",
      },
    },
    {
      id: "decorate",
      spot: "armchair",
      title: "Decorate",
      color: "plum",
      game: "games/decorate/",
      reveal: {
        heading: "The grand finale!",
        message: "Merry Christmas!\nWrite the big reveal here.",
      },
    },
  ],
};
