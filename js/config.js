// ==========================================================================
//  The one file you edit to set up the quest.
//
//  Each present has:
//    id      a short unique name, also used to save progress (don't change it
//            once she's started playing, or that present re-locks)
//    title   what the gift tag says
//    color   wrapping paper: "cranberry", "frost", "gold", "plum" or "holly"
//    game    folder of the game that unlocks it, or null while you're still
//            building it (the present then shows "Still being wrapped")
//    reveal  what she sees when she unwraps it. Use "\n" for a new line.
// ==========================================================================

export const config = {
  recipientName: "cousin",
  fromName: "your Secret Santa",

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

  presents: [
    {
      id: "memory",
      title: "Memory match",
      color: "cranberry",
      game: "games/memory/",
      reveal: {
        heading: "Present one is yours!",
        message: "Find the box with the red ribbon\nand open it now.",
      },
    },
    {
      id: "present-2",
      title: "Game two",
      color: "frost",
      game: null,
      reveal: {
        heading: "Present two is yours!",
        message: "Write what she should open here.",
      },
    },
    {
      id: "present-3",
      title: "Game three",
      color: "gold",
      game: null,
      reveal: {
        heading: "Present three is yours!",
        message: "Write what she should open here.",
      },
    },
    {
      id: "finale",
      title: "Grand finale",
      color: "plum",
      game: null,
      reveal: {
        heading: "The last one!",
        message: "Merry Christmas.\nWrite the big reveal here.",
      },
    },
  ],
};
