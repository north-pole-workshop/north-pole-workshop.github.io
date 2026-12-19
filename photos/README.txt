PUT HER PHOTOS IN THIS FOLDER
=============================

Name each photo like this, and it shows up in the right place by itself.
Captions (and different file names, if you prefer) are set in js/config.js
under "photos".

In the living room (tapping a frame zooms in on it, and she can swipe
through every photo right there in the frame):
  wall.jpg       the big framed photo above the couch (landscape works best)
  mantel.jpg     the little frame on the mantel
  globe.jpg      inside the snow globe on the windowsill (a face close-up looks great)

In the four steps of the baking game (pinned in the kitchen):
  mix.jpg        step 1, deeg maken (mix the dough)
  roll.jpg       step 2, rollen & steken (roll and cut)
  bake.jpg       step 3, bakken (bake)
  decorate.jpg   step 4, versieren (decorate); also shown when she wins the game

Optional, in the photo printer game:
  fotoprinter.jpg   printed if she'd rather not take a selfie (otherwise Mistletoe
                    prints a selfie of his own). Her own prints from that game show
                    up in the living-room frames by themselves.

Optional, in Kerst in een pot (the jar game):
  kookboek.jpg   tucked into Mistletoe's cookbook, and shown when she wins the game
                 (a photo of her cooking or baking would be perfect)

Optional, for the big reveal at the end (set reveal.photo / reveal.video in js/config.js):
  onthulling.jpg   e.g. a photo of what she really gets
  onthulling.mp4   e.g. the family showing it

Optional, one per real present: shown the moment she unwraps it (her first
present after two games, or the others in the big present at the end; set
realPhoto on that present in js/config.js, e.g. realPhoto: "photos/echt-bakken.jpg"):
  echt-bakken.jpg  e.g. a photo of the actual wooden utensils

Extra photos that only show up when she swipes through a frame:
  album-1.jpg, album-2.jpg, album-3.jpg   (add more in js/config.js)

Optional video for the secret behind the frame:
  message.mp4    then set  video: "photos/message.mp4"  in js/config.js

Tips
- Any photo that's missing just shows a painted winter scene.
- Open the site with ?dev in the address to see which file each empty spot wants.
- Keep photos around 1200 px wide and under ~500 KB so they load fast on her
  phone. Most phones' "share" or "export" options do this.
- Keep a video short (under a minute) and small (under ~25 MB).
- .jpg, .png and .webp all work; change the name in js/config.js if it's not .jpg.
- If a photo shows up sideways, rotate it in a photo app and save it again.
- The repository is public, so anyone who finds it can see these photos.
