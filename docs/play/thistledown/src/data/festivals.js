// M6 festivals: one per season on the Hollow Green, plus Lantern Night once all twelve lanterns burn. Pure data.
// Every name, contest and scoring rule here is original. Villagers spend festival hours on the Green
// (World builds their schedule from `map.crowd` and `map.stations`); the host's talk menu runs the festival.
const H = (h, m = 0) => h * 60 + m;

export const FESTIVALS = {
  blossom_fair: {
    name: 'Blossom Fair', season: 'spring', day: 13, open: H(9), close: H(16), place: 'Hollow Green',
    host: 'rosalind',
    desc: 'Rosalind\'s flower fair: bring three of your best spring things for the Spring Display, try Petal Catch, and walk under the arch with someone you like.',
    stations: { host: 'rosalind', judge: 'aldous', shop: 'odile', game: 'pip' },
    contest: { kind: 'display', title: 'Spring Display', slots: 3, judgeAt: H(15), filter: 'spring' },
    minigame: 'petals',
    partner: { minHearts: 3, label: 'Walk under the petal arch' },
    shop: [['blossom_wreath', 600], ['rose_trellis', 900], ['bloom_tea', 120], ['strawberry_seeds', 100]],
    rivals: [['maple', 70], ['rosalind', 95], ['wren', 55]], // 3 fine spring things land a ribbon; prime ones win
    intro: [
      'Rosalind claps her gloved hands. "Welcome, welcome! The Blossom Fair is open!"',
      '"Displays go to Aldous by three o\'clock. Pip is running Petal Catch by the arch. And do look at the flowers - I grew most of them, and Maple grew the rest, loudly."',
    ],
  },
  wend_derby: {
    name: 'Wend Derby', season: 'summer', day: 20, open: H(8), close: H(15), place: 'Hollow Green',
    host: 'corwin',
    desc: 'A fishing derby on the Green pond: catch as many fish as you can before two o\'clock. Corwin keeps the board.',
    stations: { host: 'corwin', derby: 'nell', shop: 'merrit' },
    contest: { kind: 'derby', title: 'Wend Derby', from: H(9), until: H(14), judgeAt: H(14) },
    shop: [['trophy_fish', 1200], ['derby_flag', 500], ['derby_pie', 150], ['bait', 5]],
    rivals: [['corwin', 7], ['nell', 5], ['lio', 3]],
    intro: [
      'Corwin taps the derby board with his pipe. "Lines in the water at nine, out at two. Every fish counts. The biggest one counts twice."',
      '"Nell has the tally. Don\'t let her charm you into giving her your bait."',
    ],
  },
  harvest_fair: {
    name: 'Harvest Fair', season: 'fall', day: 16, open: H(9), close: H(17), place: 'Hollow Green',
    host: 'aldous',
    desc: 'The valley\'s biggest day: a nine-item Harvest Table, a cooking contest judged by June, an animal show (once the pens are fixed) and Ring Toss.',
    stations: { host: 'aldous', judge: 'june', shop: 'odile', game: 'tobin', pen: 'hazel' },
    contest: { kind: 'table', title: 'Harvest Table', slots: 9, judgeAt: H(16) },
    cooking: { title: 'Cooking Contest', judgeAt: H(16) },
    animalShow: { needs: 'restored.show_pens', judgeAt: H(16) },
    minigame: 'toss',
    shop: [['carved_pumpkin', 700], ['harvest_basket', 800], ['cider_cake', 160], ['pumpkin_seeds', 100]],
    rivals: [['rowan', 220], ['maple', 300], ['wren', 260]], // a full, varied table of good fall crops wins
    cookRivals: [['merrit', 320], ['sorrel', 240], ['odile', 260]],
    showRivals: [['hazel', 60], ['theo', 70]],
    intro: [
      'Mayor Aldous straightens his sash. "Friends! Neighbours! The Harvest Fair!"',
      '"The Harvest Table is judged at four. June will taste anything put in front of her, for science. Tobin has built a ring toss, and he says it is fair."',
    ],
  },
  frostfall: {
    name: 'Frostfall', season: 'winter', day: 25, open: H(10), close: H(18), place: 'Hollow Green',
    host: 'merrit',
    desc: 'Winter\'s gathering: cocoa by the bonfire, a snowball toss, and a gift exchange - your secret friend is named in a letter a week before.',
    stations: { host: 'merrit', shop: 'june', game: 'lio' },
    exchange: { letterDay: 18, gift: true },
    minigame: 'snowball',
    shop: [['snow_globe', 900], ['frost_wreath', 600], ['spiced_cocoa', 100]],
    intro: [
      'Merrit hands out mugs from a steaming pot. "Frostfall! Warm hands, warm hearts, and nobody talks about the eel incident."',
      '"Lio\'s set up a snowball toss. If you\'ve brought a present for your secret friend, now\'s the time."',
    ],
  },
  lantern_night: {
    name: 'Lantern Night', season: 'winter', day: 28, open: H(17), close: H(23), place: "Keepers' Rise",
    host: 'agnes', needs: 'lanterns12',
    desc: 'The old festival returns: the whole village climbs to Keepers\' Rise to see all twelve lanterns lit, and Agnes sings the lantern song.',
    stations: { host: 'agnes' },
    partner: { minHearts: 4, label: 'Watch the lanterns together' },
    intro: [
      'Agnes stands beside the Great Lantern, a shawl round her shoulders and the whole valley glittering below.',
      '"Twelve. I counted them all the way up the hill. Twelve." She laughs, and wipes her eyes. "Now hush, all of you. I remember the song."',
    ],
  },

  // Phase 4: three small ones, a few hours each. `light`: villagers keep their own day round it (storyWorld festivalDay);
  // `leave` = minutes before opening that they set off; `talk` = friendship for a first chat.
  kite_day: {
    name: 'Kite Day', season: 'spring', day: 24, open: H(10), close: H(15), place: 'Hollow Green', light: true, talk: 6,
    host: 'tobin',
    desc: 'Build a kite at Tobin\'s table, then fly it at Pip\'s field and keep it steady through the gusts. The kite is yours to keep.',
    stations: { host: 'tobin', game: 'pip', shop: 'bram' },
    minigame: 'kite',
    shop: [['garden_whirligig', 500], ['honey_cake', 220]],
    letter: { days: 2, text: 'A note from Tobin: Kite Day is on the 24th, on the Green, from ten until three. I bring the paper and the sticks. You bring a free slot in your bag, because you keep the kite.' },
    intro: [
      'Tobin looks up from a table heaped with paper, string and split willow. "Kite Day! Pick a shape, pick a tail, and I will hold the knots."',
      '"Then see Pip about a bit of sky. Watch the grass. It bends before the gust gets to you."',
    ],
    introWet: [
      'Tobin has oiled every sheet of paper on the table. "Rain is only wind with ambitions. They will fly!"',
      '"Pick a shape, pick a tail, then see Pip about a bit of sky."',
    ],
  },
  glow_evening: {
    name: 'Glow-Moth Evening', season: 'summer', day: 10, open: H(18), close: H(22), place: 'Hollow Green', light: true, leave: 100, talk: 6,
    host: 'dessa',
    desc: 'A quiet walk at dusk. No lamps, no music. Help Pip count the glow-moths, or watch them with someone you like.',
    stations: { host: 'dessa', game: 'pip', shop: 'lio' },
    minigame: 'moths',
    partner: {
      minHearts: 3, label: 'Watch the moths together',
      lines: ['You and {name} sit down in the long grass and wait until your eyes get used to the dark.', 'A glow-moth lands on {name}\'s sleeve. Neither of you breathes until it leaves.'],
    },
    shop: [['paper_moths', 450], ['herb_tea', 75]],
    letter: { days: 2, text: 'A note from Dessa: the glow-moths are out early this year. Meet us at dusk on the 10th, {place}, six until ten. Please leave your lamps at home.' },
    intro: [
      'Dessa is whispering, so you whisper too. "You made it. Let your eyes settle. Give it a minute."',
      '"Pip is counting. Every year Pip gets a different number, and every year Pip is certain."',
    ],
  },
  quilting_day: {
    name: 'Quilting Day', season: 'winter', day: 10, open: H(11), close: H(16), place: 'Hollow Green', light: true, talk: 6,
    host: 'agnes',
    desc: 'Everyone in the village sews one square into the village quilt. Bring a fleece, a skein of yarn or five fiber, and pick your colour and pattern. By morning the quilt hangs in the village square.',
    stations: { host: 'agnes', quilt: 'rosalind', shop: 'odile' },
    shop: [['lap_quilt', 550], ['honey_cake', 220]],
    letter: { days: 3, text: 'A note from Agnes: Quilting Day is on the 10th, on the Green, from eleven. Every house sews a square. Bring a fleece, a skein of yarn or five bits of fiber, and I will find you a needle.' },
    intro: [
      'Agnes pats the bench beside her. "Sit, sit. Every hand in the village goes into this quilt, and yours are village hands now."',
      '"One square each. Choose a colour, choose a pattern, and do not fret about the stitches. Mine were terrible until I was fifty."',
    ],
  },
};

export const FESTIVAL_ORDER = ['blossom_fair', 'wend_derby', 'harvest_fair', 'frostfall', 'lantern_night', 'kite_day', 'glow_evening', 'quilting_day'];

/** Today's festival id (or null). `lanterns` is the number lit (Lantern Night needs all 12). */
export function festivalOn(seasonKey, day, { lanterns = 12 } = {}) {
  for (const id of FESTIVAL_ORDER) {
    const f = FESTIVALS[id];
    if (f.season !== seasonKey || f.day !== day) continue;
    if (f.needs === 'lanterns12' && lanterns < 12) continue;
    return id;
  }
  return null;
}

/** { [day]: { id, name, open, close, place } } for the calendar. */
export function festivalsIn(seasonKey) {
  const out = {};
  for (const id of FESTIVAL_ORDER) {
    const f = FESTIVALS[id];
    if (f.season === seasonKey) out[f.day] = { id, name: f.name, open: f.open, close: f.close, place: f.place, needs: f.needs || null };
  }
  return out;
}

/** One line per villager per festival (falls back to `any`). Special dialogue: festivals.lines[fid][npc]. */
export const FESTIVAL_LINES = {
  blossom_fair: {
    any: ['The whole Green smells of blossom. I could stand here all day.', 'Have you seen Rosalind\'s tulips? She talks to them. They listen.'],
    odile: 'Wreaths and trellises, all hand-made! The trellis is Hazel\'s work. Don\'t tell her I said it was lovely.',
    bram: 'Forty coppers in the fountain this morning. Habit. Don\'t look at me like that.',
    pip: 'Petal Catch! Gold petals are worth five! Thorny twigs are worth... ow. Don\'t catch those.',
    marta: 'I don\'t do flowers. I came for the cake. Mother came for the flowers.',
    tobin: 'I tried to build a petal-catching machine. It caught one petal and a bee.',
    agnes: 'In my day we wore blossom crowns till they wilted. Then we wore wilted crowns.',
    hazel: 'That trellis took three evenings. If anyone leans on it I will know.',
    rowan: 'I entered a cabbage once. It came second. Out of two.',
    maple: 'My display this year is VIOLENT. Violently pink. You\'ll see.',
    ines: 'Flowers in a clinic waiting room cut complaints by a third. I measured.',
    calla: 'Mum let me wear the wreath! I\'m a tree! A flower tree!',
    merrit: 'Elderflower cordial on the house for anyone who compliments Rosalind\'s roses. Within earshot.',
    june: 'I candied rose petals. They taste like a perfume shop, but in a good way, I think.',
    lio: 'Walking under the arch with someone is apparently A Big Deal. I am staying near the snacks.',
    sorrel: 'I sketched the arch three times. The light keeps changing. Rude of it.',
    aldous: 'I shall judge the displays fairly, firmly, and with a small notebook.',
    rosalind: 'Every bed on this Green was planted by hand. Mine, mostly. The weeds were Maple\'s.',
    wren: 'Spring makes the river loud. I like it loud.',
    corwin: 'Blossom on the water this morning. Fish come up to look at it. So do I.',
    nell: 'Corwin pretends he doesn\'t like the fair. He\'s worn his good jumper.',
    fennick: 'Forty-one blossom varieties on this Green. I counted. Twice.',
    theo: 'In Hollowbrook we had a hay fair. This is better. Less hay in the hair.',
    dessa: 'At dusk the arch frames the Heron rising in the east. Stay late if you can.',
    ambrose: 'Delivered eleven festival cards this week. Ten for Rosalind. One for me, from Rosalind.',
  },
  wend_derby: {
    any: ['Something big jumped by the reeds earlier. Nobody believes me.', 'Corwin\'s been fishing that pond since before the Green had a name.'],
    corwin: 'Patience and a light hand. That\'s all the advice you get from me today.',
    nell: 'I keep the tally honest. Mostly. Corwin\'s numbers get rounded down.',
    lio: 'Three fish last year. This year: four. Ambition.',
    merrit: 'Derby pies, hot from the oven! Fish-shaped. Not fish-flavoured. Mostly.',
    pip: 'I\'m counting dragonflies instead of fish. I\'m winning.',
    calla: 'Mum says if I fall in the pond she\'ll fish me out and count me.',
    tobin: 'I calculated the best casting angle. Then a duck sat on my notes.',
    aldous: 'A fine day for sport! I shall be over here. In the shade. Supervising.',
    theo: 'Hollowbrook had a derby on the millpond. I won it once. With a boot.',
    dessa: 'Fish rise more at dusk. Pity the derby ends at two.',
  },
  harvest_fair: {
    any: ['Best day of the year. Don\'t tell the other days.', 'The whole valley turned out. Even the crows.'],
    aldous: 'The Harvest Table, the cooking contest, the animal show - a full programme! I wrote it on a very long scroll.',
    june: 'I\'m judging the cooking. I\'ve been training. By eating.',
    hazel: 'I rebuilt half these tables. If they wobble, it\'s the ground\'s fault.',
    tobin: 'Ring Toss is perfectly fair. The pegs are just... ambitious.',
    rowan: 'My pumpkin is the size of a sheep. A small sheep. A lamb.',
    maple: 'I entered nine things. Seven are carrots. Strategy.',
    merrit: 'Cider cake, a recipe older than this tavern. Don\'t ask what\'s in it. Cider.',
    odile: 'Ribbons, baskets, carved pumpkins. And a jar of my own pickles, not for sale, just to be admired.',
    agnes: 'The Harvest Fair used to end at dusk with the lanterns lit on every hill. Now it just ends.',
    pip: 'I carved my pumpkin to look like Lio. Lio is not happy.',
    lio: 'Pip carved a pumpkin to look like me. It looks like a pumpkin.',
  },
  frostfall: {
    any: ['Cocoa by the fire. This is what winter\'s for.', 'Snow on the Green. Even the bandstand looks cosy.'],
    merrit: 'Every mug\'s on the house tonight. Don\'t tell the ledger.',
    june: 'Spiced cocoa: cinnamon, a little pepper, and a secret. The secret is more cinnamon.',
    lio: 'Snowball toss! Knock the snowmen down! They\'re wooden, so it\'s fine. Mostly fine.',
    agnes: 'Winter was always the lanterns\' season. Long nights, and every hill lit. I miss the hills.',
    ines: 'Gift exchange is excellent for morale. Also for my sock drawer.',
    ambrose: 'Delivered every Frostfall letter in the valley. My feet would like a present.',
    dessa: 'Longest nights of the year. The sky is all mine.',
    calla: 'I made my secret friend a picture! It\'s a horse! Or a dog. It\'s a horse-dog.',
  },
  lantern_night: {
    any: ['I can see every lantern from here. Every single one.', 'My grandmother told me about this night. I never thought I\'d see it.'],
    agnes: 'Twelve lanterns. And I remember every word.',
    marta: 'Father\'s frames. All of them, burning. He\'d have sung. Off-key.',
    bram: 'Forty coppers a spring for twelve years. Worth every one.',
    corwin: 'I could steer the whole Wend by these again. Every bend.',
    wren: 'I\'ve kept the last bottle sealed. Tonight, at the tavern. After the song.',
    pip: 'SO many moths. I was right. This is the best night of my life.',
    fennick: 'Forty entries of "dreams of walking uphill". I think we all just walked uphill.',
    hazel: 'I gave back the key. The gate stays open now. That feels right.',
    aldous: 'I had a speech. I have decided it can wait until next year.',
  },
  kite_day: {
    any: ['Look up! No, further up!', 'Mind the string.'],
    odile: 'I sold Tobin forty sheets of paper this week. He told me it was for sums.',
    bram: 'Whirligigs, whittled by me. They do not fly. They only wish they did.',
    pip: 'Lean INTO the wind! And let go a bit when it gusts, or the string sulks.',
    marta: 'My boy made all of this. I only made the pegs. Good pegs, mind.',
    tobin: 'A diamond is steady, a swallow is quick, a box climbs like a goat. No wrong answers. Some funny ones.',
    agnes: 'My first kite was a pillowcase. Mother was not pleased. It flew beautifully.',
    hazel: 'Willow for the frame. Never oak. I should not have to say that, but I have met people.',
    rowan: 'You can hear the gust in the trees before it reaches the Green. Listen for it.',
    maple: 'Why does it stay up? Who tells it to? Can it see my house?',
    ines: 'Two rope burns and one kite to the nose. A very mild year.',
    calla: 'I lay down to look at the kites and I may have slept for an hour. Best part of my week.',
    merrit: 'I packed sandwiches. The jackdaws have eaten the sandwiches. A fine day anyway.',
    june: 'I flew mine straight into the bandstand. It is a hat now.',
    lio: 'I painted six tails before breakfast. Look how the colours change against the sky.',
    sorrel: 'If you hold the string to your ear it hums. Today it is humming in G.',
    aldous: 'I hereby declare the wind open! It had already started, but one likes to be asked.',
    rosalind: 'All I ask is that nobody lands one in my tulips. That is all I ask.',
    wren: 'A kite is a letter you hold on to. Do not tell anyone I said that.',
    corwin: 'Same as fishing, only upside down.',
    nell: 'Grandpa says it is fishing upside down. He has said it nine times.',
    fennick: 'The bees are staying home today. Sensible. They have no string.',
    theo: 'We flew them off the barn roof in Hollowbrook. That is also how I broke my arm.',
    dessa: 'It is odd to watch the sky in daylight. There is so much more traffic.',
    ambrose: 'I tied a letter to mine. Nobody will answer it. That is quite restful.',
  },
  glow_evening: {
    any: ['Shh. There. No, there.', 'I have not heard the village this quiet in years.'],
    odile: 'I left the lamp at home, as asked. I have only walked into Bram twice.',
    bram: 'We used to see them from the barge. A whole bank of the river, winking.',
    pip: 'They like it if you hold still! I have held still for SEVEN minutes. That is my record.',
    marta: 'I look at sparks all day. These are better behaved.',
    tobin: 'No heat at all in that glow. None! I have been thinking about it for three years.',
    agnes: 'I do not see so well at night now. But I see these.',
    hazel: 'Sit on the grass, not on the old logs. They have had that wood longer than we have.',
    rowan: 'They only come where the old trees are. I like that about them.',
    maple: 'Do they switch off to sleep? Do they get cold? Is that one looking at me?',
    ines: 'Heart rates are down all over the village tonight. I did not need to measure.',
    calla: 'It is dark, it is quiet and nobody needs a bandage. Do not wake me.',
    merrit: 'I shut the Kettle for this. First time all summer. Worth it.',
    june: 'I made cold tea and nothing that crunches. It took a lot of thought.',
    lio: 'You cannot paint this. I try every year. The paper ones on the stall are as near as I get.',
    sorrel: 'I left the fiddle at home. Some evenings already have a tune.',
    aldous: 'I am whispering. This IS whispering. Rosalind, tell them this is whispering.',
    rosalind: 'Moonpale flowers, that is what draws them. I have planted some by our gate, just in case.',
    wren: 'I had a word for this light once. I lost it. I come back to look for it.',
    corwin: 'Fish go quiet when the moths come down. So do I.',
    nell: 'I counted thirty, then one flew behind me, so thirty-one. Or thirty.',
    fennick: 'Cousins of my bees, in a way. The cousins who stay out late.',
    theo: 'We have fireflies back in Hollowbrook. I will not say these are better. I will only stand here for hours.',
    dessa: 'All year I look up. Tonight the stars come down and save me the trouble.',
    ambrose: 'No letters after dark. Just this. I should do it more often.',
  },
  quilting_day: {
    any: ['Mind your thumb.', 'Everyone sews one. Even the ones who cannot sew.'],
    odile: 'Thread is on the house today. Buttons are not. I have to draw the line somewhere.',
    bram: 'Mine is a barge. If you turn it round it is a hat. I am happy with either.',
    pip: 'I sewed a beetle! It has seven legs. I got excited.',
    marta: 'A needle is just a very small tool. I keep telling my hands that.',
    tobin: 'I measured my square four times. It is a circle. I do not know how.',
    agnes: 'Every stitch in that old quilt is somebody. Now one of them is going to be you.',
    hazel: 'I built the frame. The sewing I leave to people with patience.',
    rowan: 'Mine is plain green. It is a forest, if you know where to look.',
    maple: 'I used ALL the colours. They said one square, they did not say one colour.',
    ines: 'I have stitched half this village. It is nice to sew something that does not complain.',
    calla: 'I sat down under a warm quilt with a cup of tea. You see the problem.',
    merrit: 'That square has gravy on it. That is not a mistake, that is my signature.',
    june: 'Mine is a pie. Everyone says it is a sun. It is a pie.',
    lio: 'I do the colours, Sorrel does the straight lines. Between us we are one tidy person.',
    sorrel: 'A row of stitches and a row of notes are the same thing. You only hear one of them.',
    aldous: 'I shall sew a small speech into the hem. A SHORT one, Rosalind.',
    rosalind: 'I pin them all together at the end. Do you know how many people sew them back to front?',
    wren: 'I stitched one word on mine, on the back. You can guess, but I will not say.',
    corwin: 'Net knots. It is all I know. It will hold longer than the rest of the quilt.',
    nell: 'I did a fish. Grandpa did a net. We did not plan it, and now it is a bit sad.',
    fennick: 'Six sides on mine. Rosalind says it has to fit with squares. The bees would disagree.',
    theo: 'In Hollowbrook every barn has one. It is good to have a square in this one.',
    dessa: 'Seven silver stitches. If you know, you know. It is the Heron.',
    ambrose: 'Mine is an envelope. It is addressed to everybody.',
  },
};

/** Frostfall prizes your secret friend might give you. */
export const FROSTFALL_GIFTS = ['snow_globe', 'frost_wreath', 'spiced_cocoa', 'honey_cake', 'quality_fertilizer', 'herbal_salve'];

/** Minigame prize tiers: [minScore, gold, [itemId, qty] | null]. Best tier reached wins. */
export const MINIGAME_PRIZES = {
  petals: [[10, 50, ['bloom_tea', 1]], [25, 100, ['bloom_tea', 3]], [45, 200, ['blossom_wreath', 1]]],
  toss: [[8, 50, ['cider_cake', 1]], [18, 100, ['cider_cake', 3]], [30, 200, ['harvest_basket', 1]]],
  snowball: [[6, 50, ['spiced_cocoa', 1]], [14, 100, ['spiced_cocoa', 3]], [24, 200, ['snow_globe', 1]]],
  // Phase 4: gold only, so a full bag never costs you anything (the kite itself is handed over when it is built)
  kite: [[30, 30, null], [60, 60, null], [90, 100, null]],
  moths: [[5, 30, null], [12, 60, null], [20, 100, null]],
};
export const MINIGAME_COST = 50; // first play of each festival is free

/** Contest placing prizes (1st, 2nd, 3rd). */
export const PLACE_PRIZES = [
  { gold: 1000, items: [['blue_ribbon', 1]], points: 60 },
  { gold: 500, items: [['red_ribbon', 1]], points: 40 },
  { gold: 250, items: [['yellow_ribbon', 1]], points: 20 },
];
export const TALK_POINTS = 15; // first chat with each villager at a festival
export const PARTNER_POINTS = 80;
