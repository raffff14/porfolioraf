// Quests (T7 tech quests; M6 will add story quests to the same table). Pure data.
// A quest is offered by letter on the first morning its `offer` condition holds (World.questOffer),
// then completes when its goal is met:
//   deliver: hand `qty` of `item` (or any item with ITEMS[id].artisan === `artisan`) to `to` (talk to them)
//   stat:    World.techStat(stat) >= n (checked each morning and when you open the journal)
// Rewards: gold, friendship points with the giver, items.
// Lanterns stay a village mystery: no quest links them to technology.

export const QUESTS = {
  tobin_desk: {
    giver: 'tobin', title: 'A Desk for Drawings',
    offer: 'ownsTech',
    letter: [
      "Saw the new gear going up on your farm. I've been reading Tinkerfield manuals by the forge light for a year.",
      "I built you a drafting desk - it's in your bag. Put it in the farmhouse and work through a design or two. Tell me how it goes! - Tobin",
    ],
    gift: [['research_desk', 1]],
    goal: { type: 'stat', stat: 'researchDone', n: 1, label: 'Finish a research project' },
    reward: { gold: 300, points: 60 },
    done: "You finished a design? Already? Mum says I should stop reading at the anvil. I say the anvil's patient.",
  },
  merrit_juice: {
    giver: 'merrit', title: 'Something Fresh for the Kettle',
    offer: 'owns:juice_press',
    letter: ["Word is you've got a machine that presses fruit. The Copper Kettle could use something besides cider. Five bottles of juice, any kind? - Merrit"],
    goal: { type: 'deliver', artisan: 'juice', qty: 5, to: 'merrit', label: 'Bring Merrit 5 juices' },
    reward: { gold: 800, points: 80 },
    done: 'Bottled and cold! June wants to try a strawberry glaze already.',
  },
  hazel_bars: {
    giver: 'hazel', title: 'Hinges and Brackets',
    offer: 'owns:arc_furnace',
    letter: ["Marta's forge is booked solid till the season's end. If that furnace of yours can spare ten copper bars, I'll pay fair. - Hazel"],
    goal: { type: 'deliver', item: 'copper_bar', qty: 10, to: 'hazel', label: 'Bring Hazel 10 copper bars' },
    reward: { gold: 900, points: 80, items: [['quality_fertilizer', 10]] },
    done: "Good clean bars. I'll have the meeting hall's shutters hanging straight by Friday.",
  },
  theo_drone: {
    giver: 'theo', title: 'Post by Air',
    offer: 'owns:delivery_drone',
    letter: ["A flying parcel? In Hollowbrook we'd call that witchcraft. Send me something by that drone of yours and I'll believe it. - Theo"],
    goal: { type: 'stat', stat: 'droneGift:theo', n: 1, label: 'Send Theo a gift by delivery drone' },
    reward: { gold: 500, points: 100 },
    done: "It landed on my fence post and beeped at me. I'm telling everyone at market.",
  },
  dessa_solar: {
    giver: 'dessa', title: 'Measuring the Sun',
    offer: 'owns:solar_panel',
    letter: ["Your panels track the same sun I chart every night from the mill. Tell me when they've caught a hundred kilowatt-hours - I'm keeping a ledger. - Dessa"],
    goal: { type: 'stat', stat: 'solarKWh', n: 100, label: 'Make 100 kWh of solar power' },
    reward: { gold: 1000, points: 80 },
    done: 'A hundred! That is more sunlight than this mill has seen used in fifty years.',
  },
  odile_artisan: {
    giver: 'odile', title: 'Shelf Space',
    offer: 'made:artisan',
    letter: ["Customers keep asking whether those jars and bottles are from your farm. Ship twenty of them and I'll clear a whole shelf. - Odile"],
    goal: { type: 'stat', stat: 'artisanShipped', n: 20, label: 'Ship 20 juices or dried goods' },
    reward: { gold: 1500, points: 80 },
    done: "Twenty! I've had to make a sign. 'Local.' People love that word.",
  },
  dessa_stars: {
    giver: 'dessa', title: 'A Second Pair of Eyes',
    offer: 'owns:telescope',
    letter: ["A telescope on a farm! Clear nights are rare enough - log what you see and I'll compare it with my charts. Five sights will do. - Dessa"],
    goal: { type: 'stat', stat: 'skyLogged', n: 5, label: 'Log 5 sights through the telescope' },
    reward: { gold: 1200, points: 100 },
    done: 'Your notes match mine almost to the minute. You have patient eyes.',
  },
  dessa_satellite: {
    giver: 'dessa', title: 'A New Star',
    offer: 'owns:ground_station',
    letter: ["Tobin says you built a dish. If you ever put something up there, tell me - I want to watch it cross my sky. - Dessa"],
    goal: { type: 'stat', stat: 'satsActive', n: 1, label: 'Get a satellite working in orbit' },
    reward: { gold: 1500, points: 100 },
    done: 'I saw it last night, sliding past the Heron. Fifty years of charts and that is the first star I know the name of.',
  },
  tobin_service: {
    giver: 'tobin', title: 'Grease and Patience',
    offer: 'worn',
    after: ['tobin_desk'],
    letter: ["Gear wears. Nothing wrong with that - you just look after it. Use a repair kit, wash your panels, or ask me to come round. Fix up three things and I'll send you some kits. - Tobin"],
    goal: { type: 'stat', stat: 'repairs', n: 3, label: 'Repair, clean or service 3 things' },
    reward: { gold: 0, points: 60, items: [['repair_kit', 3]] },
    done: "See? It's not magic. It's just paying attention.",
  },
};

// ---------------------------------------------------------------------------------------------
// M6: story, side, exploration, collection, festival, hidden and achievement quests.
// Extra fields (all optional): kind, desc, goals (several objectives; `goal` still works for one),
// days (deadline after the offer), hidden (offered silently, no letter), giverName (no villager giver).
// Goal types added in M6:
//   talk:  chat with `to` (their usual chat is replaced by `lines` the first time)
//   flag:  World.flags[flag] is set
//   have:  `qty` of `item` in the bag (kept)
//   stat:  as before; `relative: true` counts only from the day the quest was offered
//   deliver: as before, plus `tag` (see story.js NEED_TAGS)
// Offer conditions added: 'start', 'day:N', 'lanterns:N', 'flag:x', 'season:spring'.
// The lanterns stay a village mystery: none of these touch technology or the mines.
Object.assign(QUESTS, {
  // ---- main story: the Twelve Lanterns --------------------------------------------------------
  story_ledger: {
    kind: 'story', giver: 'aldous', title: 'Twelve Dark Hills', offer: 'day:2',
    desc: 'The council has dusted off the old Restoration Ledger. It stands on a lectern in the village square.',
    letter: [
      'Dear neighbour - the council has voted (four to one; Fennick abstained on principle) to reopen the Restoration Ledger.',
      'Twelve works to set the valley right, written down long ago. The old agreement says each finished work relights a lantern on the hills. Do come and read it - it is on the lectern by the notice board. - Mayor Aldous Penhallow',
    ],
    goals: [{ type: 'flag', flag: 'ledger.read', label: 'Read the Restoration Ledger in the square' }],
    reward: { gold: 200, points: 40 },
    done: 'Splendid! Every donation counts. The crew works overnight, and the lanterns... well. We shall see.',
  },
  story_first_light: {
    kind: 'story', giver: 'agnes', title: 'The First Light', offer: 'flag:ledger.read', after: ['story_ledger'],
    desc: 'Agnes remembers the lanterns burning. Finish one Restoration Ledger work and see what happens at dusk.',
    letter: ["Marta read me the Ledger. Twelve works, twelve lanterns. I'm too old to carry stone, but I'm not too old to hope. Finish one, dear. Just one. - Agnes"],
    goals: [{ type: 'stat', stat: 'lanterns', n: 1, label: 'Finish a Ledger work and relight a lantern' }],
    reward: { gold: 300, points: 80 },
    done: 'I saw it from my window. One light on the hill. I sat up till it was morning, just to make sure it stayed.',
  },
  story_key: {
    kind: 'story', giver: 'hazel', title: 'The Brass Key', offer: 'lanterns:3', after: ['story_first_light'],
    desc: 'The lost brass lantern key has hung on the notice board for ten years. Hazel offered the reward. Ask her about it.',
    letter: ["Three lanterns lit. Three! I've had a key on my wall for ten years that I think belongs up the mountain path. Come and see me. - Hazel"],
    goals: [{ type: 'talk', to: 'hazel', label: 'Ask Hazel about the brass key', lines: [
      { text: "Here. The brass key. Someone dropped it by the old path the winter the lanterns went dark.", emotion: 'neutral' },
      { text: "I kept the notice up so whoever lost it would come back. Nobody did. I think it's for the keepers' gate, past the rockslide on the Ridge.", emotion: 'sad' },
      { text: "Take it. If anyone's going to open that gate, it should be the one who keeps lighting lanterns.", emotion: 'happy' },
    ] }],
    reward: { gold: 0, points: 60, items: [['lantern_key', 1]], flags: ['story.key'] },
    done: 'Clear the rockslide first, mind. The Ledger has it down as "the Keepers\' Path".',
  },
  story_path: {
    kind: 'story', giver: 'hazel', title: 'Up the Closed Path', offer: 'start', after: ['story_key'],
    desc: 'The path to Keepers\' Rise is blocked by a rockslide on the Ridge, then a locked gate. You have the key.',
    goals: [
      { type: 'flag', flag: 'restored.keepers_path', label: "Finish the Keepers' Path on the Ledger" },
      { type: 'flag', flag: 'rise.gate', label: 'Unlock the keepers\' gate with the brass key' },
      { type: 'flag', flag: 'visited.rise', label: "Climb to Keepers' Rise" },
    ],
    reward: { gold: 500, points: 60 },
    done: "You went up? What's it like? No - don't tell me. I'll go and see for myself. Someday.",
  },
  story_journal: {
    kind: 'story', giver: null, giverName: 'Found', title: "The Keepers' Journal", offer: 'flag:page.any', hidden: true,
    desc: 'Loose pages from the keepers\' journal are scattered around the valley. Six, if the numbering is right.',
    goals: [{ type: 'stat', stat: 'pages', n: 6, label: 'Find the journal pages' }],
    reward: { gold: 600, items: [['journal', 1]] },
    done: 'Six pages. You bind them together with a bit of twine. They answer some questions and leave the biggest one open.',
  },
  story_tongs: {
    kind: 'story', giver: 'marta', title: 'Tongs Back to the Keeper', offer: 'flag:story.tongs',
    desc: 'The lantern tongs from the keepers\' lodge carry the smith family\'s mark. Show them to Marta.',
    goals: [
      { type: 'have', item: 'keepers_tongs', qty: 1, label: "Keep the keepers' tongs" },
      { type: 'talk', to: 'marta', label: 'Show the tongs to Marta', lines: [
        { text: '...Where did you find these.', emotion: 'surprised' },
        { text: "That's my father's mark. The hammer and the note. He made them for the keepers the year I was born.", emotion: 'sad' },
        { text: "The gap on my rack - I always thought they were lost. They weren't lost. They were waiting.", emotion: 'neutral' },
        { text: "Keep them. You'll need them for the big one on the summit. Then bring them back here. That's how it was done.", emotion: 'happy' },
      ] },
    ],
    reward: { gold: 0, points: 120 },
    done: "I'll make a new hook for the rack. Next to the old one.",
  },
  story_song: {
    kind: 'story', giver: 'agnes', title: 'The Lantern Song', offer: 'lanterns:6', after: ['story_first_light'],
    desc: 'Agnes is trying to remember the lantern song. Others in the village may remember a verse each.',
    letter: ["Half the lanterns! I've been humming all week, but the song won't come back whole. Corwin, Merrit and Fennick were all there on the old Lantern Nights. Would you ask them? - Agnes"],
    goals: [
      { type: 'talk', to: 'corwin', label: 'Ask Corwin for a verse', lines: [
        { text: 'The lantern song? Aye. The river verse. "Light on the bend, light on the hill, steer by the one that is burning still."', emotion: 'neutral' },
        { text: "Don't make me sing it. That's Agnes's job.", emotion: 'blush' },
      ] },
      { type: 'talk', to: 'merrit', label: 'Ask Merrit for a verse', lines: [
        { text: 'The tavern verse! Everyone shouted it. "Down from the Rise with the frost in our hair, one for the road and a light for the stair!"', emotion: 'happy' },
      ] },
      { type: 'talk', to: 'fennick', label: 'Ask Fennick for a verse', lines: [
        { text: 'I wrote it down. Of course I wrote it down. "Twelve on the hills and the keepers between, keep what you\'re given and give what you\'ve been."', emotion: 'neutral' },
        { text: 'I never understood the last line. I have been trying for twelve years.', emotion: 'sad' },
      ] },
      { type: 'talk', to: 'agnes', label: 'Bring the verses back to Agnes', after: 3, lines: [
        { text: 'The river, the stair, the hills. Oh. Oh, there it is. I had the tune all along. I just needed the words.', emotion: 'happy' },
        { text: "I'll sing it. When they're all lit, up on the Rise. Not a moment before.", emotion: 'neutral' },
      ] },
    ],
    reward: { gold: 400, points: 120 },
    done: 'Every word. I remember every word.',
  },
  story_twelve: {
    kind: 'story', giver: 'aldous', title: 'Twelve Lights', offer: 'lanterns:9', after: ['story_first_light'],
    desc: 'Nine lanterns burn. The last works on the Ledger are the hardest. The Great Lantern needs oil, wicks and the keepers\' tongs.',
    letter: ["Nine lanterns, neighbour! The council is beside itself. Fennick has voted in favour of something for the first time in recorded history. Three more. - Aldous"],
    goals: [{ type: 'stat', stat: 'lanterns', n: 12, label: 'Relight all twelve lanterns' }],
    reward: { gold: 2000, points: 100 },
    done: "Lantern Night! On the twenty-eighth of winter, on the Rise. The whole village. I shall wear the sash.",
  },
  story_night: {
    kind: 'story', giver: 'wren', title: 'Lantern Night', offer: 'lanterns:12', after: ['story_twelve'],
    desc: 'All twelve lanterns burn. Go up to Keepers\' Rise on the evening of Winter 28 - and Wren has a bottle she has been saving.',
    letter: ['The bottle in my cellar says "To be opened when the twelfth lantern burns again." It burns. Come up the Rise on Lantern Night, then come to the tavern after. - Wren'],
    goals: [
      { type: 'flag', flag: 'night.attended', label: 'Go to Lantern Night on Keepers\' Rise' },
      { type: 'talk', to: 'wren', label: 'Open the keepers\' bottle with Wren', lines: [
        { text: 'Inside the bottle is no wine at all - just a rolled-up letter, dry as the day it was sealed.', emotion: 'surprised' },
        { text: '"If you are reading this, the lanterns burn and the valley kept its promise. We could not come down. We are sorry for that, and for the dark years."', emotion: 'neutral' },
        { text: '"Do not look for us. Look after each other. The lanterns were never really for the boats. - the keepers"', emotion: 'sad' },
        { text: "...Never really for the boats. I don't know what that means. I think I'm glad I don't.", emotion: 'neutral' },
      ] },
    ],
    reward: { gold: 5000, points: 150, items: [['keepers_lantern', 1]] },
    done: 'Same time next year? Bring the tongs back to Marta first. That\'s how it was done.',
  },

  // ---- villager side quests -------------------------------------------------------------------
  rosalind_beds: {
    kind: 'npc', giver: 'rosalind', title: 'Something to Plant', offer: 'day:4',
    desc: 'Rosalind wants to start a cutting bed and needs a few spring things to get going.',
    letter: ["My dear - could you bring me five strawberries? Not for eating. Well. Not ALL for eating. I'm starting a cutting bed. - Rosalind"],
    goal: { type: 'deliver', item: 'strawberry', qty: 5, to: 'rosalind', label: 'Bring Rosalind 5 strawberries' },
    days: 14,
    reward: { gold: 400, points: 80, items: [['strawberry_seeds', 10]] },
    done: 'Perfect! Three for the bed, two for me. Gardening is about balance.',
  },
  june_taste: {
    kind: 'npc', giver: 'june', title: 'Taste Test', offer: 'day:8',
    desc: 'June is collecting cooked dishes "for research".',
    letter: ["I'm writing a cookbook! Well. A list. Bring me anything you've cooked and I'll put your name next to it. - June"],
    goal: { type: 'deliver', tag: 'any_food', qty: 1, to: 'june', label: 'Bring June any cooked dish' },
    days: 10,
    reward: { gold: 300, points: 80 },
    done: "Into the list it goes. Page one. There's only page one so far, but still.",
  },
  corwin_practice: {
    kind: 'npc', giver: 'corwin', title: 'Derby Practice', offer: 'season:summer',
    desc: 'Corwin thinks you need practice before the Wend Derby on Summer 20.',
    letter: ["Derby's on the twentieth. Catch ten fish before then and you won't embarrass yourself. Much. - Corwin"],
    goals: [{ type: 'stat', stat: 'fishCaught', n: 10, relative: true, label: 'Catch 10 fish before the Derby' }],
    days: 19,
    reward: { gold: 500, points: 80, items: [['bait', 30]] },
    done: 'Ten. Good. Now forget it all and just fish.',
  },
  theo_wool: {
    kind: 'npc', giver: 'theo', title: 'A Warm Winter', offer: 'season:fall',
    desc: "Theo is knitting jumpers for the Hollowbrook cousins and is short of wool.",
    letter: ["Fall already, and the cousins in Hollowbrook want jumpers. Five wool would do it. - Theo"],
    goal: { type: 'deliver', item: 'wool', qty: 5, to: 'theo', label: 'Bring Theo 5 wool' },
    days: 28,
    reward: { gold: 900, points: 100 },
    done: 'Five! That is five jumpers. Or one very big jumper. I will ask the cousins.',
  },
  ines_tea: {
    kind: 'npc', giver: 'ines', title: 'Clinic Supplies', offer: 'day:10',
    desc: 'Dr. Ines wants herb tea and salves stocked before the busy season.',
    letter: ['The clinic shelves are bare. Three herbal salves would make my week. - Dr. Ines'],
    goal: { type: 'deliver', item: 'herbal_salve', qty: 3, to: 'ines', label: 'Bring Dr. Ines 3 herbal salves' },
    days: 21,
    reward: { gold: 450, points: 80 },
    done: 'Labelled, shelved, and already one used. Maple.',
  },
  pip_finds: {
    kind: 'npc', giver: 'pip', title: "Pip's Nature Box", offer: 'day:6',
    desc: 'Pip is filling a box with "interesting things from the woods".',
    letter: ['I have a NATURE BOX. It needs a fiddlehead and a morel. A morel is a mushroom that looks like a brain. - Pip'],
    goals: [
      { type: 'deliver', item: 'fiddlehead', qty: 1, to: 'pip', label: 'Bring Pip a fiddlehead' },
      { type: 'deliver', item: 'morel', qty: 1, to: 'pip', label: 'Bring Pip a morel' },
    ],
    reward: { gold: 250, points: 100 },
    done: 'It DOES look like a brain! This is the best box.',
  },

  // ---- exploration, collection, festival and achievement goals ------------------------------
  explore_valley: {
    kind: 'exploration', giver: 'fennick', title: 'Mapping the Valley', offer: 'day:3',
    desc: 'Fennick is redrawing the valley map and wants someone to walk it.',
    letter: ["I am redrawing the valley map. The old one has a sea monster on it. Visit these places and tell me they're still there. - Fennick"],
    goals: [
      { type: 'flag', flag: 'visited.hearthwood', label: 'Visit Hearthwood' },
      { type: 'flag', flag: 'visited.ridge', label: 'Visit Greystone Ridge' },
      { type: 'flag', flag: 'visited.green', label: 'Visit the Hollow Green' },
      { type: 'flag', flag: 'visited.tavern', label: 'Visit the Copper Kettle' },
    ],
    reward: { gold: 500, points: 60 },
    done: 'All still there. I have removed the sea monster. Reluctantly.',
  },
  collect_fish: {
    kind: 'collection', giver: 'nell', title: 'A Fish of Every Kind', offer: 'day:5',
    desc: 'Nell keeps a fish chart on the stone house wall. Help her fill in the gaps.',
    letter: ['My fish chart has gaps. Catch eight different kinds and I\'ll colour them in. - Nell'],
    goals: [{ type: 'stat', stat: 'fishSpecies', n: 8, label: 'Catch 8 kinds of fish' }],
    reward: { gold: 1000, points: 80 },
    done: 'Eight colours! Corwin says the chart is "garish". He looks at it every morning.',
  },
  collect_forage: {
    kind: 'collection', giver: 'rowan', title: 'Forager\'s Year', offer: 'day:5',
    desc: 'Rowan wants a list of everything the woods give, season by season.',
    goals: [{ type: 'stat', stat: 'forageKinds', n: 8, label: 'Forage 8 kinds of wild food' }],
    reward: { gold: 800, points: 60 },
    done: 'Eight! I only knew about five. Two of them I was eating wrong.',
  },
  farm_challenge: {
    kind: 'farming', giver: 'rowan', title: 'Green Thumbs', offer: 'day:3',
    desc: 'Rowan bets you can\'t bring in a hundred crops by the end of your first summer.',
    letter: ["A hundred crops by the end of summer. I bet you can't. I'll pay up if you do. - Rowan"],
    goals: [{ type: 'stat', stat: 'harvested', n: 100, label: 'Harvest 100 crops' }],
    days: 55,
    reward: { gold: 1500, points: 80, items: [['quality_fertilizer', 20]] },
    done: 'A hundred! I owe you. I always owe someone.',
  },
  festival_ribbon: {
    kind: 'festival', giver: 'aldous', title: 'A Ribbon for the Wall', offer: 'day:1',
    desc: 'Win first place in any festival contest.',
    goals: [{ type: 'stat', stat: 'festivalWins', n: 1, label: 'Win a festival contest' }],
    reward: { gold: 1000, points: 60 },
    done: 'Blue ribbon! I have a frame for that. I have a frame for everything.',
  },
  festival_games: {
    kind: 'festival', giver: 'pip', title: 'Fair Games', offer: 'day:1',
    desc: 'Play every festival game: Petal Catch, Ring Toss and the Snowball Toss.',
    goals: [
      { type: 'flag', flag: 'played.petals', label: 'Play Petal Catch (Blossom Fair)' },
      { type: 'flag', flag: 'played.toss', label: 'Play Ring Toss (Harvest Fair)' },
      { type: 'flag', flag: 'played.snowball', label: 'Play Snowball Toss (Frostfall)' },
    ],
    reward: { gold: 600, points: 80 },
    done: 'You played them ALL. You are officially a fair person. That is a pun.',
  },
  achieve_shipper: {
    kind: 'achievement', giver: null, giverName: 'Milestone', title: 'Valley Supplier', offer: 'start',
    desc: 'Ship 25,000g worth of goods from your farm.',
    goals: [{ type: 'stat', stat: 'shippedGold', n: 25000, label: 'Ship 25,000g of goods' }],
    reward: { gold: 2500 },
    done: 'The valley eats well thanks to you.',
  },
  achieve_friends: {
    kind: 'achievement', giver: null, giverName: 'Milestone', title: 'Good Neighbour', offer: 'start',
    desc: 'Reach 4 hearts with 6 villagers.',
    goals: [{ type: 'stat', stat: 'friends4', n: 6, label: 'Reach 4 hearts with 6 villagers' }],
    reward: { gold: 2000 },
    done: 'Half the village waves when you walk past now.',
  },

  // ---- hidden quests (found, not offered) ---------------------------------------------------
  hidden_fountain: {
    kind: 'hidden', giver: 'bram', title: 'Forty Coppers', offer: 'flag:story.fountain&lanterns:3', hidden: true,
    desc: 'Someone has been putting coins in the fountain every spring. Bram looks shifty about it.',
    goals: [{ type: 'talk', to: 'bram', label: 'Ask Bram about the fountain coins', lines: [
      { text: "...You saw the coins. Fine. It's me. Forty coppers every spring, for the lanterns.", emotion: 'blush' },
      { text: 'Mum thinks it\'s silly. It probably is. But three of them are lit now, so.', emotion: 'neutral' },
    ] }],
    reward: { gold: 40, points: 100 },
    done: "Don't tell Pip. She'll want to do it too, and she'll use buttons.",
  },
  hidden_view: {
    kind: 'hidden', giver: null, giverName: 'Found', title: 'All Twelve at Once', offer: 'lanterns:12', hidden: true,
    desc: 'Stand on the summit of Keepers\' Rise after dark and look out over the valley.',
    goals: [{ type: 'flag', flag: 'story.view', label: 'See all twelve lanterns from the summit at night' }],
    reward: { gold: 1200 },
    done: 'Twelve points of light, and between them the valley you helped mend.',
  },
});

// ---- generated requests: daily (notice board), weekly (Mondays) and seasonal (day 1) --------
/** Villagers who post notice-board requests, and what they might want. `from` picks the item pool. */
export const REQUEST_POSTERS = ['odile', 'rowan', 'maple', 'merrit', 'june', 'corwin', 'nell', 'theo', 'rosalind', 'ines', 'fennick', 'hazel', 'wren', 'sorrel'];
export const REQUEST_LINES = [
  'Could anyone spare {qty} {item}? Will pay fair. - {who}',
  'WANTED: {qty} {item}, by {due}. Ask for {who}.',
  '{who} needs {qty} {item} for a recipe. Today-ish.',
  'Looking for {qty} {item}. No questions asked. Well, one question. - {who}',
];
/** Weekly and seasonal goals (stat counted from the day posted). */
export const WEEKLY_GOALS = [
  { stat: 'harvested', n: 40, title: 'Harvest Week', label: 'Harvest 40 crops this week', reward: 600 },
  { stat: 'fishCaught', n: 12, title: 'Fish Week', label: 'Catch 12 fish this week', reward: 600 },
  { stat: 'foraged', n: 15, title: 'Gathering Week', label: 'Forage 15 things this week', reward: 500 },
  { stat: 'shippedGold', n: 4000, title: 'Market Week', label: 'Ship 4,000g of goods this week', reward: 750 },
  { stat: 'giftsGiven', n: 10, title: 'Kindness Week', label: 'Give 10 gifts this week', reward: 500 },
];
export const SEASON_GOALS = {
  spring: { stat: 'harvested', n: 120, title: 'Spring Planting Challenge', label: 'Harvest 120 crops this spring', reward: 1500 },
  summer: { stat: 'fishCaught', n: 40, title: 'Summer on the Water', label: 'Catch 40 fish this summer', reward: 1500 },
  fall: { stat: 'shippedGold', n: 30000, title: 'Harvest Moon Market', label: 'Ship 30,000g of goods this fall', reward: 2000 },
  winter: { stat: 'foraged', n: 30, title: 'Winter Stores', label: 'Forage 30 things this winter', reward: 1500 },
};
export const QUEST_KINDS = { story: 'Story', npc: 'Side', side: 'Side', daily: 'Request', weekly: 'Request', seasonal: 'Request', collection: 'Side', exploration: 'Side', farming: 'Side', festival: 'Festival', hidden: 'Side', achievement: 'Side' };

// ---- Wendmouth Strand and the Glimmer Dell: hidden quests, found by going there ---------------------
Object.assign(QUESTS, {
  hidden_tides: {
    kind: 'hidden', giver: null, giverName: 'Found', title: 'Between the Tides', offer: 'flag:visited.wendmouth', hidden: true,
    desc: 'Twice a day the sea pulls back from Wendmouth Strand and uncovers rock pools, flats and a long sandbar. The tide board on the strand says when.',
    goals: [
      { type: 'flag', flag: 'coast.pool', label: 'Search a rock pool at low tide' },
      { type: 'flag', flag: 'coast.seafish', label: 'Catch a fish from the sea' },
      { type: 'flag', flag: 'coast.chest', label: 'Find what lies at the far end of the sandbar' },
    ],
    reward: { gold: 600 },
    done: 'Pools, fish and a sea chest: the strand keeps its secrets for anyone who reads the tides.',
  },
  hidden_dell: {
    kind: 'hidden', giver: null, giverName: 'Found', title: 'The Glimmer Dell', offer: 'flag:found.dell', hidden: true,
    desc: 'Behind the old hawthorn north of the Hearthwood lake lies a sunny dell nobody in the village talks about.',
    goals: [
      { type: 'flag', flag: 'dell.stump', label: 'Cut heartwood from an ancient stump (iron axe or better)' },
      { type: 'flag', flag: 'dell.moths', label: 'Meet the glow-moths on a clear summer night' },
    ],
    reward: { gold: 800 },
    done: 'Some places are worth keeping quiet about. This is one of them.',
  },
});

// ---- market day: a hidden quest, found by making your first sale at your stall (src/world/marketWorld.js) ----
Object.assign(QUESTS, {
  hidden_stall: {
    kind: 'hidden', giver: null, giverName: 'Found', title: 'Stallholder', offer: 'flag:market.firstSale', hidden: true,
    desc: 'Your first sale at the Monday market! Pip says the best stallholders know what everyone likes.',
    goals: [
      { type: 'stat', stat: 'marketSold', n: 25, label: 'Sell 25 things at your market stall' },
      { type: 'flag', flag: 'market.lovedSale', label: 'Sell a villager something they love' },
    ],
    reward: { gold: 500 },
    done: 'Half the village plans its Monday around your stall now.',
  },
});
