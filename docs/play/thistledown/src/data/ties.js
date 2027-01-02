// Phase 2: ties BETWEEN villagers (beyond family) - friendships, rivalries, crushes and old grudges. Pure data.
// Each tie is one unordered pair. `says` is what each side tells the player about the other (gossip, ≤ 120 chars);
// `chat` holds short over-the-head exchanges played when the two stand near each other (each line ≤ 30 chars,
// the speaker is 'a' or 'b'). Every villager has 2-3 ties. Checked by tests/gossip.test.js.

/** Kinds of tie, and how a loved gift to one side ripples to the other (friendship points, see Gossip.js). */
export const TIE_KINDS = {
  friend: { label: 'Friends', ripple: 10 },
  crush: { label: 'Sweet on each other', ripple: 10 },
  rival: { label: 'Rivals', ripple: -5 },
  grudge: { label: 'An old grudge', ripple: -5 },
};

const tie = (a, b, kind, reason, says, chat) => ({ a, b, kind, reason, says, chat });

export const TIE_LIST = [
  // ---- the children -------------------------------------------------------------------------
  tie('pip', 'maple', 'friend', 'Best kid friends, still arguing about whether moths beat butterflies.',
    { a: "Maple's my best kid friend. She's wrong about moths, but I'm working on it.", b: 'Pip says moths are better than butterflies. We have agreed to be enemies about it, but only on Tuesdays.' },
    [[['a', 'Moths are better.'], ['b', 'Butterflies have COLOURS.'], ['a', 'Moths have FUR.']], [['b', 'Did you find a new bug?'], ['a', 'Two! One bites.'], ['b', 'Show me!']]]),
  tie('pip', 'nell', 'friend', 'Nell keeps promising to take him bug-fishing on the river, whatever his mum says.',
    { a: "Nell says she'll take me fishing for river bugs. Mum says no. Nell says 'we'll see'. I love 'we'll see'.", b: "Pip wants to come fishing for river bugs. His mum says no. I'm working on her. Slowly." },
    [[['a', 'Is it fishing day yet?'], ['b', 'Ask your mum.'], ['a', 'She said ask you.']], [['b', 'Caught you a beetle.'], ['a', 'A WATER one?!'], ['b', 'Keep it secret.']]]),
  tie('maple', 'dessa', 'friend', 'Dessa promised Maple the next new star she finds gets Maple\'s name.',
    { a: "Dessa says I can name the next new star. I've got a list. It's long. Most of them are called Maple.", b: 'Maple has a list of star names. I have read it. Nineteen of them are "Maple". It is a strong list.' },
    [[['a', 'Found my star yet?'], ['b', 'Not yet. Soon.'], ['a', 'I can wait. A bit.']], [['b', 'Look up, after dark.'], ['a', 'Is that one mine?'], ['b', 'That one is a lamp.']]]),
  tie('nell', 'tobin', 'rival', 'Races to the bridge, conkers, snowballs: Nell always wins and Tobin always wants a rematch.',
    { a: "Tobin wants a rematch to the bridge. He's had eleven. Tobin's alright. For a smith. Don't tell him.", b: "Nell beat me to the bridge again. I let her win. I did not let her win. Don't tell my mum." },
    [[['b', 'Rematch. Bridge. Now.'], ['a', "You'll lose."], ['b', 'Not this time.'], ['a', 'Every time.']], [['a', 'Conkers at noon?'], ['b', "I've been practising."], ['a', 'It shows. Badly.']]]),
  // ---- music night and the Kettle -----------------------------------------------------------
  tie('tobin', 'sorrel', 'friend', 'Sorrel is teaching Tobin the fiddle. Slowly. Very slowly.',
    { a: "Sorrel's teaching me the fiddle. I'm getting better. Mum says the horse disagrees.", b: 'Tobin plays like a goose with a grudge. I adore him for it. Do not repeat the goose part.' },
    [[['a', 'I learned the reel!'], ['b', 'Which half?'], ['a', 'The loud half.']], [['b', 'Practised your scales?'], ['a', 'Sort of. Mostly.'], ['b', 'So no.']]]),
  tie('lio', 'sorrel', 'friend', "Lio sketches Sorrel's hands on music night; Sorrel has started showing off.",
    { a: "Sorrel's hands never hold still on music night. I've sketched them thirty times. They keep getting faster.", b: 'Lio sketches my hands while I play. I have started doing flourishes. The tunes have suffered.' },
    [[['a', 'Hold that chord...'], ['b', 'For how long?'], ['a', 'Four more minutes.']], [['b', 'Coming Thursday?'], ['a', 'With charcoal.'], ['b', "I'll do the fast one."]]]),
  tie('lio', 'wren', 'friend', 'They write each other letters from four minutes apart. Paper is braver than feet.',
    { a: 'Wren and I write letters. We live four minutes apart. Her last one was about clouds. I painted it.', b: "Lio's letters come with little paintings in the corner. I keep them in a tin. Don't tell Lio about the tin." },
    [[['a', 'Did you get my letter?'], ['b', "I'm writing back."], ['a', 'Oh! Good. Good.']], [['b', 'Nice... weather.'], ['a', 'Yes. Very... weather.'], ['b', "I'll write it down."]]]),
  tie('wren', 'ambrose', 'friend', 'Ambrose brings her letters she never opens; she leaves him a biscuit on the gatepost.',
    { a: "Ambrose looks so hopeful when he brings my mail. I leave him a biscuit on the gatepost. It's easier than talking.", b: "Wren hasn't opened a letter in years, but there's always a biscuit on her gatepost. I count it as a reply." },
    [[['b', 'Post! For you!'], ['a', 'Thank you. Biscuit?'], ['b', 'You always know.']], [['b', 'Lovely day, Wren!'], ['a', '...Hello, Ambrose.'], ['b', 'She spoke to me!']]]),
  tie('wren', 'rowan', 'friend', 'The two quietest people in the valley. They share a bench and say nothing for an hour.',
    { a: 'Rowan and I sat on the bench by the river for an hour and said nothing. Best conversation I have had all year.', b: 'Wren understands quiet. Not many do. Hazel thinks we are sulking. We are thinking.' },
    [[['b', '...'], ['a', '...'], ['b', 'Good talk.']], [['a', 'The birches?'], ['b', 'Leaning east.'], ['a', 'Hm.']]]),
  tie('ambrose', 'theo', 'friend', "Each believes he is the other's favourite stop; they trade news at the east gate.",
    { a: "Theo thinks he's my favourite stop. He isn't. You are. He gets the most letters, though. I think he writes to himself.", b: "Ambrose brings me news from the whole valley before the ink's dry. In return I tell him which of it's true." },
    [[['a', 'Theo! News!'], ['b', 'Good or juicy?'], ['a', 'Yes.']], [['b', 'Anything for me?'], ['a', 'Three letters.'], ['b', 'All from me?'], ['a', 'Two of them.']]]),
  tie('ambrose', 'calla', 'crush', "Ambrose always times his clinic round for Calla's tea break. Everyone has noticed except Calla.",
    { a: "I always drop the clinic post at half ten. No reason. Calla's tea break is at half ten. Coincidence.", b: "Ambrose brings the clinic post at exactly my tea break, every day. Very efficient man. Why are you smiling?" },
    [[['a', 'Post for the clinic!'], ['b', 'Right on time again.'], ['a', 'Always, for you.'], ['b', 'Oh! ...Tea?']], [['b', 'Long round today?'], ['a', 'Better now. ♥']]]),
  // ---- clinic and night owls ----------------------------------------------------------------
  tie('ines', 'merrit', 'crush', "Ines calls Merrit's tea 'acceptable'. From Ines, that is practically a sonnet.",
    { a: "Merrit's herbal blend is acceptable. Very acceptable. Stop looking at me like that. I'm a doctor.", b: "The doctor says my tea is 'acceptable'. I've had it framed. Well. I've written it on the slate." },
    [[['b', 'Your usual, Doctor?'], ['a', 'If it is acceptable.'], ['b', 'Made it just for you.'], ['a', '...It is. ♥']], [['a', 'Your colour is good.'], ['b', 'Is that a compliment?'], ['a', 'A diagnosis.']]]),
  tie('calla', 'dessa', 'friend', 'The two night owls of the valley swap notes on not sleeping.',
    { a: "Dessa's up all night on purpose. I'm up all night by accident. We meet at dawn and compare.", b: 'Calla and I share the night shift, in a way. She watches patients. I watch Saturn. Both are slow and need patience.' },
    [[['b', 'Long night?'], ['a', 'Is there another kind?'], ['b', 'Not for us.']], [['a', 'Saw any comets?'], ['b', 'One. Saw any sleep?'], ['a', 'One minute.']]]),
  tie('calla', 'agnes', 'friend', "Calla naps through Agnes's Sunday knitting circle every week, and Agnes lets her.",
    { a: "Agnes's knitting circle is the only place I sleep soundly. The clicking is like rain.", b: 'Calla falls asleep in my knitting circle every Sunday. I knit her a pillow. She fell asleep on it.' },
    [[['b', 'Sunday. Biscuits.'], ['a', "I'll be there. Awake."], ['b', 'We shall see.']], [['a', 'How are the knees?'], ['b', 'Older than yours.'], ['a', 'Fair.']]]),
  tie('agnes', 'rosalind', 'friend', "Rosalind brings the biscuits to Agnes's knitting circle and the lists to everything else.",
    { a: "Rosalind brings biscuits to my circle. She also brings a list. We knit, she ticks. It's a good arrangement.", b: "Agnes remembers the old Lantern Nights better than anyone. I write down everything she tells me. She changes it." },
    [[['b', 'Biscuits on Sunday?'], ['a', 'Ginger ones.'], ['b', 'On the list.']], [['a', 'You look busy.'], ['b', 'I always look busy.'], ['a', 'You always are.']]]),
  tie('agnes', 'aldous', 'grudge', 'Agnes has never forgiven the council for letting the lantern posts rust on its watch.',
    { a: "Aldous is a good man and a terrible council. The lantern posts rusted with his minutes on the table.", b: "Agnes Ironroot reminds me at every meeting that the lantern posts rusted under my council. She is not wrong." },
    [[['a', 'Mayor.'], ['b', 'Mrs Ironroot.'], ['a', 'The lantern posts.'], ['b', "It's on the agenda."]], [['b', 'Lovely morning!'], ['a', "It'll do."]]]),
  // ---- the river ------------------------------------------------------------------------------
  tie('corwin', 'aldous', 'grudge', 'Corwin asked the council to rebuild the jetty every spring since the flood.',
    { a: "I've asked Aldous for a jetty every spring since the flood. He writes it down. Beautifully. Every spring.", b: "Corwin has petitioned for a jetty every spring for years. I have all his letters in a folder. It's a thick folder." },
    [[['a', 'About the jetty.'], ['b', 'A subcommittee...'], ['a', 'Fish laugh at you.']], [['b', 'Biting today?'], ['a', 'Better than the council.']]]),
  tie('corwin', 'bram', 'rival', 'Two old rivermen with two versions of every story, and neither will yield.',
    { a: "Bram tells the barge story wrong. The pike was MY pike, and it was bigger. Don't let him tell you otherwise.", b: "Corwin says it was his pike. Corwin also says the river talks. Make of that what you will." },
    [[['b', 'Remember the big pike?'], ['a', 'My big pike.'], ['b', 'Our big pike.'], ['a', 'MY pike.']], [['a', 'River\'s high today.'], ['b', 'Seen it higher.'], ['a', 'So have I. Higher.']]]),
  tie('corwin', 'june', 'friend', "June buys Corwin's trout and swears nobody else's tastes of the river.",
    { a: "June buys my trout. Says it's the best in the valley. It's the only trout in the valley, but I'll take it.", b: "The trout's from Corwin. He brings it in wrapped in a newspaper from four years ago. Every time. Same newspaper." },
    [[['b', 'Trout for Friday?'], ['a', 'Two, if they bite.'], ['b', 'Three. I believe.']], [['a', 'How was the soup?'], ['b', 'Your fish made it.']]]),
  tie('june', 'fennick', 'friend', "Fennick's honey goes into June's cakes; his bees are, he says, very proud.",
    { a: "Fennick's honey makes my cakes. He brings it in jars labelled by bee. I don't ask.", b: 'June buys my honey for her cakes. I have never seen bees so proud. One of them may have become insufferable.' },
    [[['a', 'More honey Monday?'], ['b', 'The bees agreed.'], ['a', 'Thank the bees.']], [['b', 'How was the cake?'], ['a', 'Sold out by noon.'], ['b', "I'll tell the hive."]]]),
  // ---- the square -----------------------------------------------------------------------------
  tie('odile', 'rosalind', 'friend', "Wednesday gossip over Rosalind's garden wall: nothing in the valley escapes the two of them.",
    { a: "Wednesday I gossip with Rosalind over her garden wall. Call it gossip and she'll call it a council briefing.", b: "Odile and I keep the valley's records. Hers are in a ledger. Mine are in my head. Mine are more accurate." },
    [[['a', 'Did you hear...'], ['b', 'Already heard.'], ['a', 'All of it?'], ['b', 'More than you.']], [['b', 'Wall, Wednesday?'], ['a', 'With tea.']]]),
  tie('odile', 'theo', 'rival', 'Theo haggles over every egg; Odile has never once budged.',
    { a: "Theo Calder tries to haggle over every egg. I have never once budged. It's the highlight of his week.", b: "Odile drives a hard bargain. I drive a hard smile. One day she'll crack. Not today. Probably not ever." },
    [[['b', 'Eggs. A deal?'], ['a', 'Full price.'], ['b', 'For a friend?'], ['a', 'Full price.']], [['a', 'Back again, Calder?'], ['b', "Can't stay away."]]]),
  tie('odile', 'dessa', 'grudge', 'Odile thinks anyone who sleeps all afternoon is up to something.',
    { a: "That Dessa sleeps all afternoon and buys candles by the dozen. I'm not saying anything. I'm noticing.", b: 'Odile thinks I am lazy because I sleep in the afternoon. I think she has never seen a meteor shower.' },
    [[['a', 'Candles again?'], ['b', 'For the charts.'], ['a', 'Mm-hm.']], [['b', 'Good morning, Odile.'], ['a', "It's four o'clock."]]]),
  tie('aldous', 'sorrel', 'rival', 'Sorrel practises in the square; Aldous drafts noise bylaws he never quite passes.',
    { a: "Sorrel practises in the square at all hours. I have drafted a bylaw. I have also drafted a request for an encore.", b: "If Aldous complains about the noise, tell him it's a civic performance. He hums along when he thinks I can't see." },
    [[['a', 'About the noise...'], ['b', 'Civic performance.'], ['a', '...Carry on.']], [['b', 'Request, Mayor?'], ['a', 'Something dignified.'], ['b', 'A jig it is!']]]),
  // ---- workshops and the east road ------------------------------------------------------------
  tie('hazel', 'merrit', 'friend', 'Merrit pays for his new bar stools in pie, and Hazel considers it a fair rate.',
    { a: 'Merrit owes me for the new bar stools. He pays in pie. I measured the pie. Fair rate.', b: 'Hazel built my bar stools and I pay her in pie. Best deal either of us ever made.' },
    [[['b', 'Pie for the stools?'], ['a', 'Two more, we\'re square.'], ['b', 'Three. I like you.']], [['a', 'That stool wobbles?'], ['b', 'Only after cider.']]]),
  tie('hazel', 'marta', 'rival', 'Wood against iron: they have argued about the best hinge for twenty years.',
    { a: "Marta says iron hinges outlast wood. I say a good wood peg outlasts Marta's patience. Twenty years and counting.", b: "Hazel Birchwhistle thinks a wooden peg can hold a gate. It can. Badly. For a month. Don't tell her I said 'can'." },
    [[['b', 'Iron hinge. Forever.'], ['a', 'Oak peg. Charming.'], ['b', 'Rusts never.'], ['a', 'Rots gracefully.']], [['a', 'Need a nail?'], ['b', 'I MAKE nails.']]]),
  tie('marta', 'merrit', 'friend', 'Merrit pours fair, and Marta has never once said so to his face.',
    { a: 'Merrit pours fair. Mends kettles badly. I fix them and he pays in cider. Good arrangement.', b: "Marta fixed my big kettle three times this year. Won't take money. I put her cider on the 'forgot' tab." },
    [[['b', 'The kettle again.'], ['a', 'Bring it Tuesday.'], ['b', 'You\'re a marvel.'], ['a', 'Mm.']], [['a', 'Usual.'], ['b', 'Already poured.']]]),
  tie('rowan', 'fennick', 'friend', 'Both have found old lantern posts deep in the woods, and they compare notes.',
    { a: "Fennick found a lantern post in the sunken lane. I found one on the ridge. We don't say much. We nod a lot.", b: 'Rowan knows every tree. I know every flower on them. Between us we know the woods. He does the talking. Joke.' },
    [[['b', 'Limes are flowering.'], ['a', 'East slope first.'], ['b', 'Bees agree.']], [['a', 'Seen another post?'], ['b', 'By the old oak.'], ['a', 'Hm. Good.']]]),
  tie('theo', 'fennick', 'friend', "East-road neighbours: Theo borrows Fennick's bee smoker and always returns it late.",
    { a: "Fennick's my neighbour on the east road. I borrowed his smoker in spring. I'll give it back. Eventually.", b: "Theo borrowed my smoker in spring. The bees have noticed. They are drafting a letter." },
    [[['b', 'My smoker, Theo?'], ['a', 'Tomorrow. Promise.'], ['b', 'You said that in May.']], [['a', 'Bees behaving?'], ['b', 'Better than you.']]]),
  tie('bram', 'ines', 'rival', 'Bram says his back is fine. Ines says it is not. Neither will give an inch.',
    { a: "Dr. Willowmere says my back isn't fine. It's fine. It just creaks a bit when I'm sitting, standing or thinking about it.", b: 'Bram says his back is "fine". It is not fine. I have told him so eleven times. He has nodded eleven times.' },
    [[['b', 'How is the back?'], ['a', 'Fine.'], ['b', 'It is not fine.'], ['a', 'Fine-ish.']], [['a', 'Morning, Doctor!'], ['b', 'You are limping.'], ['a', 'Strolling.']]]),
];

/** Ties keyed by their pair, ids sorted: "aldous|agnes"... */
export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const TIES = Object.fromEntries(TIE_LIST.map((t) => [pairKey(t.a, t.b), t]));

/** The tie between two villagers, or null. */
export function tieBetween(a, b) {
  return TIES[pairKey(a, b)] || null;
}

/** Every tie one villager has: [{ other, kind, reason, says (what this villager says about the other), tie }]. */
export function tiesOf(id) {
  const out = [];
  for (const t of TIE_LIST) {
    if (t.a === id) out.push({ other: t.b, kind: t.kind, reason: t.reason, says: t.says.a, tie: t });
    else if (t.b === id) out.push({ other: t.a, kind: t.kind, reason: t.reason, says: t.says.b, tie: t });
  }
  return out;
}
