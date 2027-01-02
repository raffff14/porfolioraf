// Phase 2 romance and marriage: courting, proposals, the wedding on Hollow Green and married life. Pure data,
// every number tunable here. Logic: src/world/romanceWorld.js (World mixin), caps and stages in
// src/systems/Relationships.js, spouse/wedding stops in src/world/Npcs.js. All names and lines are original.
// Players of any pronouns can court any candidate; lines use {name} (the farmer) and {partner} (the villager).

const H = (h, m = 0) => h * 60 + m;

export const ROMANCE = {
  capHearts: 8, // friendship with a single candidate stops here until you give them the posy
  posy: 'ribbon_posy', // courting gift: general store, once you have 8 hearts with any candidate
  keepsake: 'twinewire_band', // the proposal: Marta's smithy, once you are courting someone
  posyPrice: 1000,
  keepsakePrice: 5000,
  proposeHearts: 10,
  proposeTier: 1, // the farmhouse needs a second room first (Kitchen & Hall)
  weddingDelay: 3, // days from yes to the wedding (moved on past festivals and market Mondays)
  wedding: {
    map: 'green',
    open: H(10),
    close: H(14),
    officiant: 'aldous',
    officiantSpot: { x: 28, y: 11, dir: 'down' }, // on the plaza
    partnerSpot: { x: 27, y: 12, dir: 'right' },
    crowdArea: { x: 12, y: 6, w: 32, h: 20 },
    center: { x: 28, y: 12 },
  },
  jealousy: { points: -40, days: 14 }, // courting a second villager: the first one notices (once)
  drift: { graceDays: 2, points: 10, floorHearts: 6 }, // an ignored spouse cools a little each day, never below 6
  sleepAt: H(22, 30),
  morningAt: H(6, 20),
  chores: {
    chance: 0.45, // mornings with a chore (seeded by the day, so a reload replays the same morning)
    water: 6, // most crops your spouse waters
    hay: 4, // most hay they put in a trough (one building)
    weights: { water: 3, trough: 2, dish: 3 },
  },
};

/** The six candidates (data/npcs.js marks them `candidate: true`). work: the hours they keep their usual day
 * once married (stops from their own schedule inside the window); outside it they are at the farmhouse. */
export const CANDIDATES = {
  rowan: { work: [H(7, 30), H(17)], dishes: ['mushroom_stew', 'herb_tea'] },
  lio: { work: [H(9), H(17)], dishes: ['berry_tart', 'herb_tea'] },
  fennick: { work: [H(7, 30), H(16, 30)], dishes: ['honey_cake', 'berry_tart'] },
  june: { work: [H(9), H(18)], dishes: ['fish_pie', 'mushroom_stew', 'roast_corn'] },
  wren: { work: [H(11), H(15, 30)], dishes: ['herb_tea', 'honey_cake'] }, // an afternoon walk, notebook in hand
  dessa: { work: [H(14), H(22)], dishes: ['herb_tea', 'honey_cake'], sleepAt: H(23, 30) }, // the stars keep late hours
};
export const CANDIDATE_IDS = Object.keys(CANDIDATES);

/** Shop gating (read by the entries in data/shops.js; romanceWorld keeps it in step with the loaded game). */
export const SHOP_GATE = { posy: false, keepsake: false };

export const STATUS_LABELS = { single: 'Friend', dating: 'Dating', engaged: 'Engaged', married: 'Spouse' };

// ---- lines -----------------------------------------------------------------------------------------
export const POSY_LINES = {
  rowan: ['...For me?', 'I have walked past a thousand flowers and never once thought to tie them up for anyone.', 'Yes. Let us see where the path goes.'],
  lio: ['Oh. Oh no, my hands are covered in paint and you bring me THIS.', 'I am going to paint it. Then I am going to keep it. Then I am going to paint you.', 'Yes, obviously, yes.'],
  fennick: ['A posy, ribbon and all. The bees will be jealous.', 'I would like that very much. Courting, I mean. Slowly, if that suits you.'],
  june: ['You know the kitchen is not a quiet place for flowers.', '...I will put them on the pass where I can see them all night.', 'Fine. Yes. We are courting. Do not tell my father until I do.'],
  wren: ['I had a whole line ready for a moment like this. It is gone.', 'Yes. The answer is yes. I will write the rest down later, where it is safer.'],
  dessa: ['Ribbon, three kinds of bloom, and you chose them in daylight.', 'I accept. I will even try to be awake for some of it.'],
};
export const POSY_GENERIC = ['Oh! For me?', 'Yes. I would like that.'];

/** Said by someone you are already courting, the next time you talk after you court someone else. */
export const JEALOUS_LINES = {
  rowan: ['I hear you gave {other} a posy.', 'I am not one for speeches. I just thought you should know I noticed.'],
  lio: ['So. {other}. With a posy. I am FINE.', '...I painted a very stormy sky this morning. Unrelated.'],
  fennick: ['Word travels faster than bees in this valley. {other} has a posy now.', 'I will not pretend it did not sting.'],
  june: ['{other}? Really?', 'Do not look at me like that. I am chopping onions. That is why.'],
  wren: ['I wrote a poem about {other} this morning. You would not like it.'],
  dessa: ['I charted something odd last night: you, walking {other} home.', 'Stars do not do that to each other, you know.'],
};

export const PROPOSAL_YES = {
  rowan: ['...', 'I have never been surer of anything. Not even of trees.', 'Yes. Let it be on the Green, where everyone can see.'],
  lio: ['Wait. Wait wait wait. Is that - it is. It IS.', 'Yes! A thousand times! I have run out of canvases for how happy I am!'],
  fennick: ['Copper and iron, twisted together. Marta made this, didn\'t she?', 'Yes, {name}. I will tell the bees tonight. It is the custom.'],
  june: ['Do not cry in my kitchen. I am not crying. YOU are.', 'Yes. Of course yes. I am planning the menu already.'],
  wren: ['I have written a hundred endings. None of them were this good.', 'Yes. Yes, {name}.'],
  dessa: ['You asked in daylight. That is how I know you mean it.', 'Yes. I will mark the date on every chart I own.'],
};
export const PROPOSAL_GENERIC = ['Yes. Yes, of course.'];

export const REFUSALS = {
  notCandidate: '{partner} admires it, then hands it back with a kind smile. It is meant for someone special.',
  notReadyPosy: '{partner} blushes and shakes their head. "Not yet. Give it a little more time." (8 hearts)',
  alreadyCourting: 'You are already courting {partner}.',
  married: 'You are married to {spouse}. The posy can stay in your bag.',
  engagedOther: 'You are engaged to {spouse}. Your wedding is on {date}.',
  notDating: '{partner} looks at the band, then at you. "Shouldn\'t we court a while first?"',
  notReadyRing: '{partner} closes your hand around the band. "Ask me again when we are a little surer." (10 hearts)',
  noRoom: '{partner} smiles. "Where would we even put us both? Ask Hazel about a bigger farmhouse first." (Kitchen & Hall)',
  alreadyEngaged: 'You and {partner} are already engaged. The wedding is on {date}.',
};

export const WEDDING_LINES = [
  { speaker: 'Aldous', text: 'Friends, neighbours, and whoever brought the cake: welcome to Hollow Green.' },
  { speaker: 'Aldous', text: 'We are here because {name} and {partner} have decided the valley is better shared.' },
  { speaker: '{partner}', text: 'I said I would not make a speech. I lied. Thank you for choosing me, {name}.' },
  { speaker: 'Aldous', text: 'Then by the old custom of the Green, and the newer custom of everyone cheering: you are wed!' },
  { text: 'The whole village cheers. Someone throws petals. Someone else throws rice, and is told off.' },
  { text: '{partner} will move into the farmhouse tomorrow morning.' },
];

/** What a spouse says (one line a talk). Keys: morning (before 10), evening (after 18), rain, any. */
export const SPOUSE_LINES = {
  rowan: {
    morning: ['I split the kindling already. Go on, the day is waiting.', 'Morning. The oak by the gate has new leaves. Thought you would want to know.'],
    evening: ['Sit. Your boots can wait.', 'Long day? The fire is lit.'],
    rain: ['Rain is good for the roots. And for staying in.'],
    any: ['I am glad it is you.', 'The house sounds different with two of us. Better.'],
  },
  lio: {
    morning: ['I painted the sunrise from the kitchen window. It is your fault it looks so nice.', 'Good morning! There is paint on the kettle. Do not ask.'],
    evening: ['Come see what I did today. No, it is not finished. It is never finished.', 'You have dirt on your nose. Hold still, I need it for a portrait.'],
    rain: ['Rain light is the best light. Stay a minute, be my model.'],
    any: ['I used to paint the river forty times. Now I paint you.', 'Is it strange that I still get nervous when you walk in?'],
  },
  fennick: {
    morning: ['The bees say good morning. Well. They buzzed. I translated.', 'There is honey on the table. Take two spoons, you have earned them.'],
    evening: ['Hives are tucked in. Now it is our turn.', 'Sit with me. The evening is too nice to rush.'],
    rain: ['The bees stay home in the rain. So shall I, today.'],
    any: ['I told the bees about you again. They approve.', 'Slow and steady, {name}. That is how good things grow.'],
  },
  june: {
    morning: ['Eat something. That is not a request.', 'I tested a new breakfast on you. You are welcome.'],
    evening: ['I saved you a plate. Do not tell my father, he thinks I give all the good bits to the tavern.', 'My feet hurt and I am very happy. Both things are true.'],
    rain: ['Rain means soup. Soup means I am happy.'],
    any: ['One day people will travel for my cooking. You came for it first.', 'You taste everything I make. Even the failures. That is love.'],
  },
  wren: {
    morning: ['I wrote three lines before you woke. One of them is about you. The other two are jealous.', 'Good morning. The cat has claimed your side of the bed.'],
    evening: ['Read me something you saw today. Anything.', 'I have been quiet all day, saving words for you.'],
    rain: ['Rain against the window. The best kind of applause.'],
    any: ['I answer my letters now. Mostly. You are a bad influence.', 'I never thought I would like being found.'],
  },
  dessa: {
    morning: ['I am awake. Barely. For you. Mostly for the coffee.', 'Good morning. Is it morning? It feels like morning.'],
    evening: ['Clear sky tonight. Walk with me to the meadow after.', 'I named a faint star after you. Unofficially. Very unofficially.'],
    rain: ['No stars tonight. I will just have to look at you instead.'],
    any: ['The charts make more sense with you around. I cannot explain it scientifically.', 'Do not let me forget lunch. You are the only one who remembers.'],
  },
};
export const SPOUSE_GENERIC = { any: ['Good to see you.'] };

/** Morning notes. {partner} is the spouse. */
export const CHORE_NOTES = {
  water: '{partner} watered {n} of your crops before breakfast.',
  trough: '{partner} put {n} hay in the {building} trough.',
  dish: '{partner} left you a {item} on the table. It is in your bag.',
};
export const MORNING_NOTES = {
  posyInStock: 'Odile has started keeping Ribbon Posies behind the counter. For courting, she says, with a look.',
  keepsakeInStock: 'Marta mentions she can forge a Twinewire Band, if you ever need one. She does not ask why.',
  weddingToday: 'Today is your wedding! Everyone is gathering on Hollow Green from {open}. {partner} is waiting.',
  weddingMissed: 'You missed your own wedding! {partner} forgives you. Everyone will gather again on {date}.',
  movedIn: '{partner} has moved into the farmhouse. Welcome home, both of you.',
};
