// Canon confirmed by Dave on 2026-09-29. Bobbie is a TABBY, never a tuxedo.
// Reuse original reference pixels; outfits, wigs, hair and nails may change.
const family = require("../assets/characters/references/family-reference.webp");
const guide = require("../assets/characters/references/character-guide-legacy.jpg");
// Dave's image 3 is Annie's canonical face, approved on 2026-10-03.
// Portraits and welcome scenes use these original pixels rather than redrawing her.
const annieCanonical = require("../assets/characters/references/annie-canonical.jpg");

function reference(source, width, height, crop, label) {
  return Object.freeze({ source, width, height, crop, label });
}

export const annieArtwork = Object.freeze({
  portrait: reference(annieCanonical, 864, 1536, [245, 45, 375, 500], "Great Annie's approved grandmotherly bark face framed by white flowers"),
  welcome: reference(require('../assets/characters/annie-front-door-mailbox.webp'), 941, 1672, [0, 0, 941, 1672], "Great Annie welcoming you through her red stained-glass PayPlace door"),
});

export const portraits = Object.freeze({
  daddy: reference(family, 1402, 1122, [510, 20, 330, 480], "Daddy, smiling in his teal PayPlace hoodie"),
  westley: reference(guide, 1024, 1536, [14, 330, 240, 355], "Westley, the white West Highland Terrier in his PayPlace hoodie"),
  bobbie: reference(family, 1402, 1122, [760, 300, 365, 465], "Bobbie, the green-eyed grey tabby with glamorous hair and her pink PayPlace outfit"),
  tate: reference(guide, 1024, 1536, [515, 340, 240, 345], "Tate, the tiny tan Chihuahua with oversized ears, his long goofy tongue, and his yellow hoodie"),
  chapo: reference(guide, 1024, 1536, [770, 325, 245, 360], "Chapo, the round orange tabby wearing his teal hoodie and beanie"),
  annie: annieArtwork.portrait,
  together: reference(family, 1402, 1122, [0, 0, 1402, 1122], "Dave with Westley, Tate, tabby Bobbie and orange tabby Chapo in the PayPlace family foyer"),
});

export const CHARACTER_LOCK = Object.freeze({
  version: "2026-11-09-grey-tabby-bobbie",
  daddy: Object.freeze({ updated: '2026-10-13', reference: 'assets/characters/references/family-reference.webp', fixed: ['closely buzzed salt-and-pepper hair', 'dark rectangular glasses', 'short salt-and-pepper beard', 'broad friendly smile'], style: 'dimensional PayPlace storybook cartoon matching the approved spa-day and flashlight illustrations' }),
  bobbie: Object.freeze({ species: "grey tabby cat", eyes: "green", fixed: ["face", "grey fur with black tabby markings", "body proportions"], interchangeable: ["wigs", "hair", "nails", "outfits", "accessories"] }),
  westley: Object.freeze({ species: "white West Highland Terrier", eyes: "two regular dark-brown eyes with round black pupils, natural highlights and coordinated gaze; no cloudy, milky, mismatched or distorted eye", fixed: ["face", "white fur", "pointed Westie ears", "body proportions", "two regular natural-looking eyes"] }),
  tate: Object.freeze({
    species: "tan Chihuahua",
    fixed: ["Chihuahua identity", "oversized ears", "long goofy tongue"],
    artworkRule: "Tate's long goofy tongue must be visible in Tate artwork whenever his face is shown."
  }),
  chapo: Object.freeze({ species: "orange tabby cat" }),
  annie: Object.freeze({ species: "oak tree", face: "Dave's approved image 3: warm grandmotherly bark face", fixed: ["facial structure", "bark facial grooves", "eyes", "nose", "smile"], reference: "assets/characters/references/annie-canonical.jpg" }),
});
