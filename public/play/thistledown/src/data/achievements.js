// M7 achievements: checked against World stats (techStat/storyStat/collection stats). Pure data.
// stat names: see World.techStat, storyWorld.storyStat and homeWorld.homeStat.
import { CROPS } from './crops.js';
import { FISH } from './fish.js';
import { MONSTERS } from './mines.js';
import { DISHES } from './cooking.js';
import { ARTIFACTS, NEW_MINERALS, RARE_ITEMS, MINERAL_IDS } from './collections.js';

const n = (o) => Object.keys(o).length;
export const MUSEUM_TOTAL = n(ARTIFACTS) + n(RARE_ITEMS) + MINERAL_IDS.length;
const A = (name, desc, stat, n, gold = 0) => ({ name, desc, stat, n, gold });

export const ACHIEVEMENTS = {
  first_harvest: A('First Harvest', 'Harvest your first crop.', 'harvested', 1),
  green_fingers: A('Green Fingers', 'Harvest 500 crops.', 'harvested', 500, 1000),
  every_crop: A('Every Seed Sown', 'Harvest every kind of crop.', 'cropKinds', n(CROPS), 3000),
  first_catch: A('First Catch', 'Catch a fish.', 'fishCaught', 1),
  angler: A('Valley Angler', 'Catch every kind of fish.', 'fishSpecies', n(FISH), 3000),
  forager: A('Forager', 'Forage 100 wild things.', 'foraged', 100, 500),
  home_cook: A('Home Cook', 'Cook 10 dishes.', 'cookedTotal', 10),
  chef: A('Valley Chef', 'Cook every dish.', 'cookedKinds', n(DISHES), 2500),
  maker: A('Maker', 'Craft 50 things.', 'craftedTotal', 50, 500),
  shipper: A('Market Regular', 'Ship 10,000g of goods.', 'shippedGold', 10000),
  tycoon: A('Thistledown Tycoon', 'Ship 250,000g of goods.', 'shippedGold', 250000, 5000),
  deep_10: A('Into the Deep', 'Reach floor 10 of the mines.', 'deepest', 10),
  deep_60: A('The Bottom', 'Reach floor 60 of the mines.', 'deepest', 60, 3000),
  monster_hunter: A('Monster Hunter', 'Defeat 100 monsters.', 'kills', 100, 1000),
  bestiary: A('Field Notes', 'Defeat one of every monster.', 'monsterKinds', n(MONSTERS), 2000),
  friend: A('A Friend', 'Reach 4 hearts with a villager.', 'friends4', 1),
  beloved: A('Beloved', 'Reach 8 hearts with 5 villagers.', 'friends8', 5, 3000),
  rancher: A('Rancher', 'Own 6 animals.', 'animals', 6, 1000),
  first_light: A('First Light', 'Relight a Wayfinder Lantern.', 'lanterns', 1),
  twelve: A('Twelve Lights', 'Relight all twelve lanterns.', 'lanterns', 12, 5000),
  journal: A('Loose Pages', 'Find all six journal pages.', 'pages', 6),
  ribbon: A('Blue Ribbon', 'Win a festival contest.', 'festivalWins', 1),
  digger: A('Digger', 'Dig up 20 things from dig spots.', 'dug', 20),
  curator: A('Curator', 'Donate 10 things to the Valley Archive.', 'donated', 10),
  full_archive: A('A Complete Archive', 'Fill every case in the Valley Archive.', 'donated', MUSEUM_TOTAL, 10000),
  homebody: A('Homebody', 'Upgrade your farmhouse.', 'houseTier', 1),
  manor: A('Manor Farm', 'Upgrade your farmhouse three times.', 'houseTier', 3, 5000),
  decorator: A('Decorator', 'Place 20 pieces of furniture.', 'furniturePlaced', 20),
  greenhouse: A('Under Glass', 'Build a greenhouse.', 'greenhouse', 1),
  researcher: A('Inventor', 'Finish 5 research projects.', 'researchDone', 5, 1000),
};
export const ACHIEVEMENT_ORDER = Object.keys(ACHIEVEMENTS);
