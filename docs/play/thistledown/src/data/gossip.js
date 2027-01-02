// Phase 2: village gossip - what villagers say about what the player has done, and about each other. Pure data.
// Topics are worked out from real World state in src/systems/Gossip.js. Each topic has lines per villager id
// (most specific), per voice (a villager's way of talking), or 'any'. {name}-style slots are filled from the
// topic's facts. Lines ≤ 120 characters. Lore rule: the Wayfinder Lanterns stay a village mystery.

/** How each villager talks, for lines written per personality. */
export const VOICE = {
  pip: 'child', maple: 'child', nell: 'child',
  odile: 'warm', ambrose: 'warm', rosalind: 'warm', hazel: 'warm', theo: 'warm', merrit: 'warm', calla: 'warm', sorrel: 'warm', aldous: 'warm', june: 'warm', tobin: 'warm',
  marta: 'dry', agnes: 'dry', corwin: 'dry', ines: 'dry', rowan: 'dry', bram: 'dry',
  wren: 'dreamy', lio: 'dreamy', dessa: 'dreamy', fennick: 'dreamy',
};

/** Who cared most about each restoration (they talk about it in the first person). {project} drops a leading "The". */
export const PROJECT_OWNER = {
  fountain_beds: 'rosalind', old_well: 'rowan', wend_landing: 'corwin', footbridge: 'hazel', sunken_lane: 'fennick',
  tavern_cellar: 'merrit', bandstand: 'sorrel', show_pens: 'theo', ridge_shelter: 'hazel', keepers_path: 'tobin',
  keepers_lodge: 'agnes', great_lantern: 'aldous',
};

/**
 * Topics in priority order (first is most pressing). `fresh` = days a piece of news stays worth repeating;
 * `weight` = how likely it is to be picked over the others. Lines: { [npcId], owner, [voice], any }.
 */
export const GOSSIP = {
  birthday: {
    weight: 6, emotion: 'happy',
    close: [ // speaker is family, a friend or sweet on them
      "It's {name}'s birthday today. Between you and me, {name} loves {loved}.",
      "Don't tell {name} I told you, but it's their birthday. Something like {loved} would make their day.",
    ],
    child: ["It's {name}'s BIRTHDAY! Are you getting a present? I'm making a card. It has a bug on it."],
    any: ["Somebody told me it's {name}'s birthday today. Pass it on.", "It's {name}'s birthday. Everyone pretends they forgot, then there's cake."],
  },
  gift: {
    weight: 5, fresh: 3,
    friend: ["{name} showed me what you gave them. Twice. You've made a friend there.", "I hear you spoiled {name}. Good. Somebody should."],
    crush: ["You gave {name} a present? Did they... say anything about me? No? Right. Good. Fine.", "{name} was smiling all day. Was that you? ...What did you give them, exactly? Asking for me."],
    rival: ["I hear you gave {name} a present. Hmph. Not that I'm keeping count.", "So {name} gets presents now. I'll remember that. I remember everything."],
    grudge: ["So you're friendly with {name} now. Well. Everyone's entitled to a mistake.", "A gift for {name}? Hm. You're new here. You'll learn."],
  },
  // the player's courtship (Relationships.stage: dating / engaged / married); {partner} is the villager
  dating: {
    weight: 5, fresh: 7, emotion: 'happy',
    child: ['Are you and {partner} going to get MARRIED? Nell says yes. I said I would ask.'],
    warm: ["You and {partner}! Don't look so surprised, the whole valley knew before you did.", 'I hear {partner} has a posy on the windowsill. I wonder who could have given it.'],
    dry: ['So. You and {partner}. Good. Be kind to each other. That is all the advice I have.'],
    dreamy: ['You and {partner}. I wrote it in my notebook, very small, in the corner. It looked right there.'],
  },
  engaged: {
    weight: 6, fresh: 10, emotion: 'happy',
    child: ['A WEDDING! Will there be cake? There has to be cake. I am asking for everyone.'],
    warm: ["Engaged to {partner}! I've already started a list. Several lists.", 'A wedding on the Green! The whole village is talking about nothing else.'],
    dry: ['Engaged, I hear. Marta made the band, did she? Then it will last.'],
    dreamy: ['A wedding. I will wear the good coat. It has been waiting for a reason.'],
    rosalind: ["Engaged! I have a list for the wedding already, and a list for the list. Leave it all to me."],
  },
  married: {
    weight: 3, fresh: 7, emotion: 'happy',
    child: ["You live with {partner} now! Is it fun? Do you have to share the blanket?"],
    warm: ['How is married life? You and {partner} look very well on it.', "Married to {partner}! Come by the Kettle together sometime. I'll buy the first round."],
    dry: ['Married life suits you both. Mind you keep it that way.'],
    dreamy: ['I saw you and {partner} walking home last night. It looked like a painting someone finally finished.'],
  },
  festival_win: {
    weight: 4, fresh: 5, emotion: 'happy',
    child: ['You WON at the {festival}! You got a prize! Can I hold it?', "Everyone's talking about you winning the {festival}. Even the grown-ups."],
    warm: ['First place at the {festival}! The whole Kettle drank to you.', 'Our {festival} champion! Sit down, sit down. The first cider is on the house.'],
    dry: ['Heard you took first at the {festival}. Good. Don\'t let it go to your head.', "First at the {festival}. Not bad for a newcomer."],
    dreamy: ['I heard you won at the {festival}. I would have hidden behind the tent. You were very brave.'],
    theo: ["You beat me at the {festival}. I want you to know I'm taking it extremely well. Rematch next year."],
  },
  giant: {
    weight: 4, fresh: 5,
    child: ['Is it TRUE there is a {crop} on your farm as big as a cart? Can I sit on it?', 'Ambrose says your {crop} is bigger than him. I need to see it.'],
    warm: ['Everyone is talking about your giant {crop}! Ambrose says it could feed the whole village.', 'A {crop} the size of a cart! Bring a slice of it to the Kettle, would you?'],
    dry: ["Heard there's a {crop} on your farm the size of a shed. Don't let Theo near it. He'll want to measure it."],
    dreamy: ['A giant {crop}. I keep imagining it in the moonlight. It must look like a sleeping animal.'],
    theo: ["A giant {crop}. On YOUR farm. I've been growing for twenty years. I'm fine. I'm completely fine."],
  },
  restored: {
    weight: 3, fresh: 7, emotion: 'happy',
    owner: ['Have you seen the {project}? I went back to look three times today. Thank you. Truly.', 'The {project}! I keep finding excuses to walk that way.'],
    child: ['You fixed the {project}! I went to see it first thing. Well, second. {owner} was first.'],
    warm: ["Did you see the {project}? {owner} hasn't stopped smiling since. The whole village owes you.", "Everyone says the {project} was your doing. Don't be modest. I'd brag."],
    dry: ['Saw the {project} this morning. Good, solid work. {owner} pretends not to be pleased. {owner} is very pleased.'],
    dreamy: ['I walked past the {project} at dawn. It all looked like it had always been there. That is the best kind of mending.'],
  },
  lanterns_all: {
    weight: 4, fresh: 14, emotion: 'happy',
    agnes: ["Twelve lights on twelve hills. I never thought I'd see it again. Sit down a minute. Let an old woman look at you."],
    child: ['All the lanterns are lit! I counted them from the bridge. Twelve! I counted twice.'],
    warm: ['Twelve lanterns burning. People in Hollowbrook can see them, I hear. They say the valley looks like it woke up.'],
    dry: ['All twelve lit. The old keepers would have liked you. Hm. I said it. Don\'t make it a thing.'],
    dreamy: ['I sat up all night watching the twelve lanterns. They flicker in turn, like they are talking to each other.'],
  },
  dell: {
    weight: 3, fresh: 7,
    child: ['You found a secret glade with glowing moths? Take me. Please. I will be SO quiet.'],
    warm: ['Glimmer Dell! I thought it was a story to keep children in at night. And you just walked in.'],
    dry: ['So the Dell is real. My grandmother said so. Nobody believed her either.'],
    dreamy: ['Glimmer Dell. Even the name sounds like a held breath. Is it true the moths glow?'],
  },
  coast: {
    weight: 2, fresh: 7,
    child: ["You went all the way to the SEA? Did you see a whale? Corwin says there's a whale. Nell says he made it up."],
    warm: ['Wendmouth! Nobody has walked down to the strand in years. Bring back some sea glass for the windowsill.'],
    dry: ['Wendmouth Strand. Mind the tides down there. The sea is not the river. It does not care who you are.'],
    dreamy: ['You found the sea. I have painted it from memory for years. I suppose I should go and check.'],
    corwin: ["You've been to the strand. Smelled the salt? Real fishing, that. Bring me back a story."],
  },
  market: {
    weight: 2, fresh: 3,
    child: ['I saw your stall at the market! You had a sign and everything. I want a stall. For bugs.'],
    warm: ['Your market stall was the talk of Monday. Folk from Hollowbrook asked who grows it.', 'Saw your stall at the bridge market. You sold out fast. Odile looked a little worried.'],
    dry: ["Heard your stall did good trade on Monday. Fair prices, they say. Keep it that way."],
    dreamy: ['Your stall at the market looked like a painting. All those colours in rows.'],
    odile: ['Your stall did well on Monday. Very well. I am not worried. I am a store. Stores do not worry.'],
  },
  storm: {
    weight: 3, emotion: 'sad',
    child: ['THUNDER! I am not scared. I am just staying close to the door.'],
    warm: ['Nasty storm. Tie down anything loose on that farm of yours, and come in for something warm after.'],
    dry: ['Storm. Stay off the ridge, keep away from the river, and check your animals at dusk.'],
    dreamy: ['Storms make the whole valley sound like it is thinking out loud.'],
  },
  storm_coming: {
    weight: 2,
    child: ['Ambrose says a storm is coming tomorrow. I am going to count the seconds after the lightning.'],
    warm: ['Ambrose says there is a storm on the way tomorrow. Get your crops watered and your gates latched.'],
    dry: ['Storm tomorrow. You can smell it. Do your outside work today.'],
    dreamy: ['The air is very still. There will be a storm tomorrow, I think. The bees know it too.'],
  },
};

/** Bubble-chat fallback exchanges by tie kind, used when a tie has none left to say. 'a' and 'b' are the pair. */
export const CHAT_FALLBACK = {
  friend: [[['a', 'Morning!'], ['b', 'Morning! Tea later?'], ['a', 'Always.']], [['b', 'Heard the news?'], ['a', 'Tell me everything.']]],
  crush: [[['a', 'Oh! Hello.'], ['b', 'Hello... you.'], ['a', '♥']]],
  rival: [[['a', 'You again.'], ['b', 'Me again.']], [['b', 'Hmph.'], ['a', 'Hmph yourself.']]],
  grudge: [[['a', 'Hm.'], ['b', 'Hm.']]],
};

/** Talking about the weather and the season in bubbles (no tie needed), used for a little extra colour. */
export const CHAT_WEATHER = {
  rain: [['a', 'Wet one.'], ['b', 'Good for the beds.']],
  storm: [['a', 'Hear that thunder?'], ['b', 'Get indoors!']],
  snow: [['a', 'Snow again!'], ['b', 'Mind the ice.']],
};
