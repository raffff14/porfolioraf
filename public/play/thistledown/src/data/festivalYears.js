// Phase 4 festivals: the yearly themes of the five big festivals, the kite and quilt choices, and the new keepsakes.
// Pure data with no imports (items.js, objects.js and shops.js read it). Rules: systems/Festivals.js (twists),
// world/festWorld.js (letters, the quilt, the kite); art: gfx/festSprites.js.
//
// Year 1 is always the plain festival. From year 2 each festival takes one of three themes in turn.
//   short    what the Today card adds           letter   the note that comes LETTER_DAYS before
//   colors   [main, trim, accent]               extras   added dressing on the Green: [object type, x, y, variant?]
//   piece    this year's extra thing on the stall: [item, price]
//   intro    the host's opening lines           lines    a few villagers' chatter (the rest say their usual)
//   twist    display / table: { want, ids?, cats?, bonus } points for each matching entry
//            derby: { want, kind: 'small' (under `under` cm counts twice) | 'heavy' (size counts `mult` times) |
//                     'species' (each `id` is worth `extra` more) }
//            frostfall: { want, ids?, cats?, points } a matching present for the secret friend means more
//   rivals   rivals' scores x this (they are caught out by the twist as well)

export const LETTER_DAYS = 6; // days before a themed festival that its letter comes (time enough for a quick crop)

export const THEMES = {
  blossom_fair: [
    {
      id: 'golden', name: 'the Golden Fair', short: 'Aldous wants something yellow.',
      colors: ['#e8b83a', '#fdf6dc', '#e27a9a'], piece: ['garland_gold', 550], rivals: 0.85,
      twist: { want: 'something yellow', ids: ['potato', 'yellow_perch', 'honey_cake'], bonus: 24 },
      letter: 'A note from Rosalind: the Blossom Fair is all in yellow this year! Aldous will be looking for yellow things in the Spring Display. Potatoes, yellow perch and honey cake all count.',
      intro: [
        'Rosalind is wearing a yellow hat the size of a cartwheel. "The Golden Fair! Do not stand still, I will put a daffodil on you."',
        '"Aldous has his notebook open at a page marked YELLOW. Three things for the display, by three o\'clock."',
      ],
      lines: {
        aldous: 'I am looking for yellow. Golden, buttery, sunny. I practised by staring at a lemon.',
        maple: 'I painted a cabbage yellow. Aunt Rosalind says that does not count. It should count.',
        fennick: 'A yellow fair. The bees think it is for them, and I have not told them otherwise.',
        lio: 'I have used up every yellow I own. Even the bad one.',
      },
      extras: [['flower_tub', 19, 24, 1], ['flower_tub', 33, 25, 1], ['bunting_post', 12, 18], ['bunting_post', 40, 18]],
    },
    {
      id: 'wild', name: 'the Wildflower Fair', short: 'Aldous wants wild, foraged things.',
      colors: ['#8a6ac0', '#f2ecfa', '#7ab85a'], piece: ['garland_wild', 550], rivals: 0.85,
      twist: { want: 'something wild', cats: ['forage'], bonus: 24 },
      letter: 'A note from Rosalind: a Wildflower Fair this year. Nothing in rows! Aldous will be looking for wild, foraged things in the Spring Display. Leeks, fiddleheads and morels all count.',
      intro: [
        'Rosalind has twigs in her hair and has decided to keep them. "The Wildflower Fair! I let everything grow where it liked. It was agony."',
        '"Aldous wants things nobody planted. If you found it in the woods, bring it to him by three."',
      ],
      lines: {
        aldous: 'Wild things only, for full marks. I have already been stung by one of the entries.',
        rowan: 'A fair for things that grow by themselves. They finally asked me something I know.',
        rosalind: 'I have not weeded for a month. A MONTH. Please tell me it looks deliberate.',
        wren: 'They left the edges ragged this year. I like it more than I meant to.',
      },
      extras: [['flower_tub', 19, 24, 2], ['flower_tub', 33, 25, 0], ['flower_tub', 13, 18, 1], ['harvest_basket', 41, 18]],
    },
    {
      id: 'green', name: 'the Green Shoots Fair', short: 'Aldous wants something green.',
      colors: ['#5a9a4a', '#f4f8e4', '#f0c0d0'], piece: ['garland_green', 550], rivals: 0.85,
      twist: { want: 'something green', ids: ['cabbage', 'green_bean', 'wild_leek', 'fiddlehead'], bonus: 24 },
      letter: 'A note from Rosalind: this year we celebrate leaves! Aldous will be looking for green things in the Spring Display. Cabbages, beans, leeks and fiddleheads all count.',
      intro: [
        'Rosalind spreads her arms at a Green that is very, very green. "The Green Shoots Fair! Everyone thanks the flowers. Nobody ever thanks the leaves."',
        '"Three green things on the display table by three. Aldous has promised not to nibble."',
      ],
      lines: {
        aldous: 'Green, greener, greenest. My notebook has only those three columns today.',
        rowan: 'My cabbage has a chance this year. I told it so this morning.',
        june: 'I made a leek tart with a fiddlehead on top. It looks like a tiny garden. It tastes like one too.',
        ines: 'A whole fair in praise of leafy greens. I have waited years for this.',
      },
      extras: [['flower_tub', 19, 24, 3], ['flower_tub', 33, 25, 3], ['flower_tub', 13, 18, 2], ['flower_tub', 41, 18, 1]],
    },
  ],
  wend_derby: [
    {
      id: 'tiddler', name: 'the Tiddler Derby', short: 'fish under 20 cm count twice.',
      colors: ['#58b0c8', '#f6f2dc', '#f08a5a'], piece: ['painted_bluegill', 500], rivals: 1.2,
      twist: { want: 'little fish', kind: 'small', under: 20 },
      letter: 'A note from Corwin: Tiddler Derby this year. Any fish under 20 centimetres counts twice. Leave the big ones their nap.',
      intro: [
        'Corwin holds up a very small fish and nods at it with respect. "Tiddlers. Anything under twenty centimetres counts twice today."',
        '"Lines in at nine, out at two. Nell has the tally, and a ruler."',
      ],
      lines: {
        corwin: 'Anybody can hook a big one. It takes manners to catch a small one.',
        nell: 'Under twenty counts twice. I have a ruler, so do not even try it.',
        pip: 'Finally, a contest about small things! I have been ready my whole life.',
        lio: 'I am excellent at catching small fish. It was never on purpose before.',
      },
      extras: [['pennant', 17, 24, 0], ['pennant', 22, 25, 1], ['pennant', 28, 24, 2]],
    },
    {
      id: 'heavy', name: 'the Old Giant Derby', short: 'the size of your biggest fish counts three times.',
      colors: ['#3a5a8a', '#eef0e4', '#c8a050'], piece: ['painted_carp', 500], rivals: 1.4,
      twist: { want: 'one big fish', kind: 'heavy', mult: 3 },
      letter: 'A note from Corwin: Old Giant Derby this year. The size of your biggest fish counts three times. There is a carp in that pond older than Nell.',
      intro: [
        'Corwin looks at the pond the way other people look at the weather. "Something large lives in there. Today its size counts three times over."',
        '"Every fish still counts for one. But one good carp could win you the day. Lines in at nine."',
      ],
      lines: {
        corwin: 'Carp sulk on the bottom. Be patient, then be stubborn.',
        nell: 'I borrowed the scales from the store. Odile wants them back dry. I made no promises.',
        marta: 'If somebody lands the big one I will make a hook to match it. A proper one.',
        aldous: 'I once saw it. It looked at me. I felt I had been weighed.',
      },
      extras: [['pennant', 17, 24, 1], ['pennant', 22, 25, 1], ['barrel', 28, 24]],
    },
    {
      id: 'perch', name: 'the Perch Derby', short: 'every yellow perch counts for three.',
      colors: ['#d8a828', '#f4f0d8', '#4a7a4a'], piece: ['painted_perch', 500], rivals: 1.2,
      twist: { want: 'yellow perch', kind: 'species', id: 'yellow_perch', extra: 2 },
      letter: 'A note from Corwin: Perch Derby this year. Every yellow perch counts for three. Everything else still counts for one, so do not throw it at anybody.',
      intro: [
        'Corwin has a striped scarf on, in summer, without a word of explanation. "Perch. Three points each. Everything else is one."',
        '"They bite all day in this pond, rain or shine. Lines in at nine, out at two."',
      ],
      lines: {
        corwin: 'Yellow perch. Stripes, a spiny back, and a poor opinion of everyone.',
        nell: 'Perch are three. I drew one on the board so nobody can say they were not sure.',
        maple: 'Why do they have stripes? Are they a team?',
        june: 'If anybody has perch left over, I have butter. That is the whole plan.',
      },
      extras: [['pennant', 17, 24, 2], ['pennant', 22, 25, 0], ['pennant', 28, 24, 2]],
    },
  ],
  harvest_fair: [
    {
      id: 'orange', name: 'the Pumpkin Fair', short: 'June and Aldous want orange on the table.',
      colors: ['#e07a22', '#fbeed0', '#4a6a2a'], piece: ['crow_doll', 600], rivals: 0.9,
      twist: { want: 'something orange', ids: ['pumpkin', 'carrot', 'chanterelle'], bonus: 12 },
      letter: 'A note from Mayor Aldous: a Pumpkin Fair this year! The Harvest Table will be judged on orange. Pumpkins, carrots and chanterelles all count. I have bought an orange sash.',
      intro: [
        'Mayor Aldous turns slowly so that everyone can see his new orange sash. "Friends! Neighbours! The Pumpkin Fair!"',
        '"The Harvest Table is judged at four, and it had better glow. The more orange, the better."',
      ],
      lines: {
        aldous: 'Orange! Fill the table with it. If I need to shade my eyes, you are doing well.',
        maple: 'Carrots are orange. I have been right this WHOLE TIME.',
        rowan: 'My pumpkin is the size of two sheep this year. It heard about the theme.',
        june: 'I have tasted eleven orange things. I may be turning orange.',
      },
      extras: [['pumpkin_pile', 18, 24, 1], ['pumpkin_pile', 28, 24, 0], ['pumpkin_pile', 33, 25, 1]],
    },
    {
      id: 'woods', name: 'the Woodland Fair', short: 'June and Aldous want wild things on the table.',
      colors: ['#7a5232', '#f0e2c0', '#b0482a'], piece: ['corn_sheaf', 600], rivals: 0.9,
      twist: { want: 'something wild', cats: ['forage'], bonus: 12 },
      letter: 'A note from Mayor Aldous: a Woodland Fair this year! The Harvest Table will be judged on what the woods gave you. Hazelnuts, crab apples, mushrooms and pine cones all count.',
      intro: [
        'Mayor Aldous has pinned an acorn to his sash, a little crookedly. "Friends! Neighbours! The Woodland Fair!"',
        '"We thank the fields every year. This year, the woods! Judging is at four. Wild things please me most."',
      ],
      lines: {
        aldous: 'Nuts, mushrooms, apples nobody planted. That is what I am after today.',
        rowan: 'The woods do not enter contests. But they would have won most of these.',
        hazel: 'I used only fallen branches for the stands. If you hear a creak, that is character.',
        pip: 'I put a beetle on my table. It is from the woods. It counts. It left.',
      },
      extras: [['harvest_basket', 19, 24], ['barrel', 29, 24], ['haybale', 34, 25]],
    },
    {
      id: 'pantry', name: 'the Pantry Fair', short: 'June and Aldous want things you made yourself.',
      colors: ['#a83a3a', '#fbf4e4', '#d8a840'], piece: ['pie_stand', 600], rivals: 0.9,
      twist: { want: 'something you made', cats: ['artisan', 'food'], bonus: 12 },
      letter: 'A note from Mayor Aldous: a Pantry Fair this year! The Harvest Table will be judged on things made by hand. Juice, jam, cheese, pies, anything that has seen the inside of your kitchen.',
      intro: [
        'Mayor Aldous has a spoon tucked into his sash like a sword. "Friends! Neighbours! The Pantry Fair!"',
        '"Growing it is half the work. This year we honour the other half. Jars, bottles, pies! Judging is at four."',
      ],
      lines: {
        aldous: 'Things made by hand, please. I will be tasting them only for the sake of fairness.',
        june: 'A whole table of things people cooked. I have been awake since four. I am so happy.',
        merrit: 'A pantry fair. Finally, a contest I understand from the inside.',
        odile: 'My pickles are still not for sale. But they are standing very close to the edge of the table.',
      },
      extras: [['barrel', 19, 24], ['harvest_basket', 29, 24], ['barrel', 34, 25]],
    },
  ],
  frostfall: [
    {
      id: 'handmade', name: 'a Handmade Frostfall', short: 'a present you made yourself means the most.',
      colors: ['#b0402e', '#f8f2e6', '#3a7a4a'], piece: ['glass_star', 550],
      twist: { want: 'something you made', cats: ['food', 'artisan', 'craftable'], points: 40 },
      letter: 'A note from Merrit: we are doing a Handmade Frostfall. Your secret friend would love something you cooked, bottled or made yourself. It does not have to be neat.',
      intro: [
        'Merrit hands you a mug. The handle is on slightly wrong. "I made that. Handmade Frostfall! Drink up before it leaks."',
        '"If you have something you made for your secret friend, now is the time. Lio is running the snowball toss."',
      ],
      lines: {
        merrit: 'I threw twenty mugs this week. Pots, I mean. I did not throw them. Well, one.',
        agnes: 'Four pairs of mittens. Somebody here has three hands, or I have lost count.',
        tobin: 'I made my secret friend a music box. It plays one note. It is a very good note.',
        june: 'Everybody is cooking for everybody. This is how I think every day should go.',
      },
      extras: [['frost_tree', 18, 25], ['frost_tree', 33, 25], ['snowman', 22, 24, 1]],
    },
    {
      id: 'warm', name: 'a Warm Hands Frostfall', short: 'a warm or woolly present means the most.',
      colors: ['#c87a3a', '#fff4e0', '#7a3a5a'], piece: ['glass_fir', 550],
      twist: { want: 'something warm', ids: ['wool', 'yarn', 'spiced_cocoa', 'herb_tea', 'bloom_tea'], points: 40 },
      letter: 'A note from Merrit: this year is all about warm hands. For your secret friend, think of wool, yarn, or something hot to drink. It is going to be a cold one.',
      intro: [
        'Merrit has two bonfires\' worth of wood stacked and a scarf that goes round four times. "Warm hands this year! Come in close."',
        '"Something warm for your secret friend, if you have it. Wool, tea, cocoa. Then go and get cold again with Lio."',
      ],
      lines: {
        merrit: 'Closer to the fire. Closer. That is a bit too close.',
        agnes: 'I have been saying "put a scarf on" for seventy years. Finally there is a festival for it.',
        calla: 'Warm feet, warm cup, somewhere to sit. I am not moving until spring.',
        ambrose: 'Somebody knitted covers for my boots. I am not crying, it is the wind.',
      },
      extras: [['haybale', 25, 24], ['haybale', 30, 24], ['snowman', 20, 25, 2]],
    },
    {
      id: 'woodland', name: 'a Woodland Frostfall', short: 'a present found outdoors means the most.',
      colors: ['#2f6a4a', '#eef4ea', '#c8453c'], piece: ['glass_bell', 550],
      twist: { want: 'something you found', cats: ['forage', 'material'], points: 40 },
      letter: 'A note from Merrit: a Woodland Frostfall this year. Your secret friend would love something you found: a pine cone, a handful of rosehips, a stone with a nice face.',
      intro: [
        'Merrit has pine needles in the cocoa and says it is on purpose. "Woodland Frostfall! Half the forest is on this Green."',
        '"Something you found for your secret friend, that is the idea this year. It can be small. Small is good."',
      ],
      lines: {
        merrit: 'It is not a needle in the cocoa. It is a garnish.',
        rowan: 'I brought the trees in on the sledge. They go back out tomorrow. I promised them.',
        lio: 'Pine cones on every hat. I started it and now I cannot stop it.',
        maple: 'I found my secret friend a rock. It has a face. It is a kind face.',
      },
      extras: [['frost_tree', 18, 25], ['frost_tree', 22, 24], ['frost_tree', 33, 25]],
    },
  ],
  lantern_night: [
    {
      id: 'song', name: 'the Night of the Song', short: 'everyone sings with Agnes this time.',
      colors: ['#7a4a9a', '#f6d880', '#2a2a4a'],
      partnerLines: ['You and {name} hum the parts you do not know.', 'By the last verse {name} knows all of it, and is trying not to look proud.'],
      letter: 'A note from Agnes: Lantern Night comes round again. This time I am not singing alone. You have a year of humming behind you, and I heard you.',
      intro: [
        'Agnes has a chair this time, and the whole village stands round it. "I sang it to you once. You had a year to learn it."',
        '"Do not worry about the words. The hill knows the words." She lifts one hand, and everybody breathes in.',
      ],
      lines: {
        agnes: 'Listen to them. All of them. I only have to start it now.',
        sorrel: 'I have the tune on the fiddle at last. It took me a year to stop improving it.',
        merrit: 'I sing like a door. Nobody asked me to stop. That is how good a night it is.',
        nell: 'Grandpa is singing. Do not look at him or he will stop.',
      },
    },
    {
      id: 'names', name: 'the Night of Names', short: 'the keepers are named, one by one.',
      colors: ['#a86a2a', '#ffe9b0', '#3a2a3a'],
      partnerLines: ['{name} says a name quietly, somebody you never met, and tells you one story about them.', 'You promise to remember it. That is the whole of the custom.'],
      letter: 'A note from Agnes: on Lantern Night we shall say the old keepers\' names, one for each light. If there is somebody you miss, bring their name with you.',
      intro: [
        'Agnes unrolls a strip of paper worn soft at the folds. "These are the ones who kept the lights. We say them out loud, one each."',
        '"And then, if you want to, say one of your own. Nobody will ask you who it was."',
      ],
      lines: {
        agnes: 'My father\'s name is the ninth. I always need a moment at the ninth.',
        marta: 'I read Father\'s name this year. My voice held. Mostly.',
        bram: 'Eleven keepers on that paper, and I knew four of them. Good people. Terrible card players.',
        ambrose: 'I know every name in this valley, and I had never heard those ones aloud.',
      },
    },
    {
      id: 'quiet', name: 'the Quiet Night', short: 'no speeches. Only the lights.',
      colors: ['#3a5a7a', '#e4ecf4', '#f2c860'],
      partnerLines: ['You and {name} sit with your backs against the warm stone and say nothing at all.', 'It is the best conversation you have had all year.'],
      letter: 'A note from Agnes: a Quiet Night this year. No speeches. (Aldous has agreed.) Come up the hill, find a place to sit, and look at the lights for as long as you like.',
      intro: [
        'Nobody is talking on the summit. Agnes makes room beside her and points down at the valley.',
        '"Twelve," she says, after a while. "I like to check."',
      ],
      lines: {
        agnes: 'I sang it already, on the way up. Just for me. Sit down.',
        aldous: 'I am being quiet. I am told I am doing very well.',
        lio: 'I did not bring the paints. I wanted to see it with nothing in my hands.',
        dessa: 'Twelve below, and too many to count above. I do not know which way to look.',
      },
    },
  ],
};

/** The theme of a festival in a year (null in year 1, and for festivals without themes). */
export function themeOf(fid, year) {
  const list = THEMES[fid];
  const y = Math.floor(+year || 1);
  return list && y >= 2 ? list[(y - 2) % list.length] : null;
}

// ---- Kite Day ------------------------------------------------------------------------------------------------
// Shapes change how the kite flies (systems/Minigames.js); the paper colour is only for looks. The shape is the keepsake.
export const KITE_SHAPES = {
  diamond: { name: 'Diamond', item: 'kite_diamond', climb: 1, lean: 1, toss: 1, hint: 'steady all round' },
  swallow: { name: 'Swallow', item: 'kite_swallow', climb: 0.92, lean: 1.3, toss: 1.15, hint: 'quick to steer, easily pushed' },
  box: { name: 'Box', item: 'kite_box', climb: 1.18, lean: 0.85, toss: 0.92, hint: 'climbs fast, turns slowly' },
};
export const KITE_TAILS = {
  short: { name: 'Short tail', lean: 1.12, toss: 1.1, hint: 'lively' },
  long: { name: 'Long tail', lean: 0.92, toss: 0.82, hint: 'calm in a gust' },
};
export const KITE_PAPERS = {
  red: { name: 'Poppy red', color: '#d8483c' },
  blue: { name: 'River blue', color: '#3f7ec4' },
  yellow: { name: 'Butter yellow', color: '#ecc23e' },
  green: { name: 'Fern green', color: '#5a9a4a' },
};

// ---- Quilting Day --------------------------------------------------------------------------------------------
export const QUILT_COLORS = {
  berry: { name: 'Berry red', color: '#b83a4a' },
  river: { name: 'River blue', color: '#3f6fae' },
  honey: { name: 'Honey gold', color: '#e0a83a' },
  moss: { name: 'Moss green', color: '#5a8a4a' },
  plum: { name: 'Plum', color: '#7a4a8a' },
  snow: { name: 'Snow white', color: '#f2ece0' },
};
export const QUILT_PATTERNS = {
  star: { name: 'Star', line: 'a star' },
  leaf: { name: 'Leaf', line: 'a leaf' },
  heart: { name: 'Heart', line: 'a heart' },
  check: { name: 'Check', line: 'a neat check' },
};
/** What you can sew with: [item, how many, "sewn with ..."]. */
export const QUILT_STUFF = [['wool', 1, 'fleece'], ['yarn', 1, 'yarn'], ['fiber', 5, 'fiber']];
export const QUILT_POINTS = 12; // friendship with everyone sewing at the frame: Agnes, Rosalind and Odile
export const QUILT_HELPERS = ['agnes', 'rosalind', 'odile'];
export const QUILT_COLS = 12; // squares in one woven row of the quilt's picture
export const QUILT_ROWS = 6; // rows drawn on the hanging quilt (older ones are folded over the top)

// ---- keepsakes (placeable, like the older festival decor) ------------------------------------------------------
/** id: [name, description, sell price] */
export const FEST_DECOR = {
  kite_diamond: ['Diamond Kite', 'You built it yourself on Kite Day. It still tugs a little when a door opens.', 40],
  kite_swallow: ['Swallow Kite', 'A forked tail and a quick temper. You built it on Kite Day.', 40],
  kite_box: ['Box Kite', 'Four sides, no manners, goes straight up. You built it on Kite Day.', 40],
  garden_whirligig: ['Garden Whirligig', 'A whittled bird with spinning wings. Bram makes one for every Kite Day he can remember.', 100],
  paper_moths: ['Paper Moths', 'Lio\'s paper moths on a bent twig. They turn when you walk past.', 100],
  lap_quilt: ['Patchwork Throw', 'The practice squares from Quilting Day, sewn together by Odile and folded over a rail.', 100],
  garland_gold: ['Golden Garland', 'Daffodils and gold ribbon on a hoop, from the Golden Fair.', 100],
  garland_wild: ['Wildflower Garland', 'Nothing in it matches and all of it belongs. From the Wildflower Fair.', 100],
  garland_green: ['Green Garland', 'Ivy, fern and one shy pink bud. From the Green Shoots Fair.', 100],
  painted_bluegill: ['Painted Bluegill', 'A very small carved fish on a very grand stand. From the Tiddler Derby.', 100],
  painted_carp: ['Painted Carp', 'Carved life-size, says Corwin. Nobody has checked. From the Old Giant Derby.', 100],
  painted_perch: ['Painted Perch', 'Striped, spiny and slightly cross. From the Perch Derby.', 100],
  crow_doll: ['Straw Crow', 'A straw crow in a tiny orange scarf. From the Pumpkin Fair.', 100],
  corn_sheaf: ['Harvest Sheaf', 'Corn, oak leaves and a red bow. From the Woodland Fair.', 100],
  pie_stand: ['Pie Stand', 'A painted wooden pie under a glass dome. June is fooled every time. From the Pantry Fair.', 100],
  glass_star: ['Glass Star', 'A blown glass star with a bubble in it. From a Handmade Frostfall.', 100],
  glass_fir: ['Glass Fir', 'A small glass fir that catches the firelight. From a Warm Hands Frostfall.', 100],
  glass_bell: ['Glass Bell', 'It does not ring so much as hum. From a Woodland Frostfall.', 100],
};
