// M7 farmhouse upgrades (ordered from Hazel, built in HOUSE_DAYS). Pure data.
export const HOUSE_DAYS = 3;
export const HOUSE_TIERS = [
  { name: 'Farmhouse', desc: 'One room, a stove that lights on the second try, and a lot of potential.' },
  { name: 'Kitchen & Hall', gold: 10000, mats: [['wood', 200], ['stone', 50]], desc: 'A proper kitchen with a fridge (ingredients in it count for cooking) and more room to breathe.' },
  { name: 'Bedroom Wing', gold: 80000, mats: [['hardwood', 60], ['wood', 150]], desc: 'A second room off the main one - a bedroom, a study, whatever you like.' },
  { name: 'Cellar Room', gold: 160000, mats: [['hardwood', 100], ['stone', 200], ['clay', 40]], desc: 'A cool stone room at the back for barrels, shelves and quiet.' },
];

/** Extra farm buildings Hazel builds (ordered as kits, like the coop and barn). */
export const FARM_STRUCTURES = {
  greenhouse: { name: 'Greenhouse', price: 15000, fw: 6, fh: 5, door: 2, days: 3, interior: 'greenhouse', desc: 'Glass walls and soil beds. Anything grows in here, whatever the season.' },
  shed: { name: 'Shed', price: 6000, fw: 4, fh: 3, door: 1, days: 2, interior: 'shed', desc: 'A snug timber room to fill however you like.' },
};
