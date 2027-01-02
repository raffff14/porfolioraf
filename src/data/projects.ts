export interface ProjectLink {
  label: string;
  href: string;
}

export interface FeaturedProject {
  id: string;
  title: string;
  kind: string;
  /** Built for myself, not for a client or class. */
  personal?: boolean;
  year: string;
  /** One line for the overview. */
  short: string;
  summary: string;
  problem: string;
  built: string;
  hard: string;
  stack: string[];
  images: { src: string; alt: string; width: number; height: number }[];
  clip: { src: string; poster: string; alt: string; width: number; height: number };
  /** Runs on the site, in front of the page. */
  play?: { label: string; href: string; hint: string; keyboard?: boolean }[];
  /** Shown under the details. */
  note?: string;
  links: ProjectLink[];
}

export interface SchoolProject {
  title: string;
  role: string;
  summary: string;
  stack: string[];
  image: string;
  alt: string;
  links: ProjectLink[];
  /** A demo that plays on the page. */
  video?: string;
}

export const featured: FeaturedProject[] = [
  {
    id: 'thistledown-hollow',
    title: 'Thistledown Hollow',
    kind: 'Browser game',
    personal: true,
    year: '2026',
    short: 'A farming and village-life game, drawn entirely in code.',
    summary:
      'A farming and village-life game that runs in the browser. You restore an abandoned farm through four seasons, keep animals, fish, explore the mines and get to know 24 villagers.',
    problem: 'I wanted a full farming game that runs in a browser with nothing to install.',
    built: 'Farming, animals, fishing, mines, festivals and robots, with 24 villagers who keep their own daily schedules.',
    hard: 'Making it all without files. Every picture is drawn in code and every sound is made in the browser. More than 600 automated tests keep it working.',
    stack: ['JavaScript', 'Canvas', 'Web Audio', 'Node.js'],
    images: [
      { src: 'img/projects/thistledown-farm.webp', alt: 'The player standing outside a red-roofed farmhouse, with a toolbar, clock and minimap on screen', width: 1280, height: 720 },
      { src: 'img/projects/thistledown-title.webp', alt: 'Thistledown Hollow title screen with a sunrise over green fields', width: 1280, height: 720 },
    ],
    clip: { src: 'video/clips/thistledown.mp4', poster: 'img/projects/clip-thistledown.webp', alt: 'Harvesting radishes, walking through the greenhouse and reaching the village at dusk', width: 1280, height: 720 },
    play: [
      { label: 'Play the full game', href: 'play/thistledown/index.html', hint: 'Arrows or WASD to move, E to interact, C to use a tool, Esc for the menu', keyboard: true },
      { label: 'Visit a finished farm', href: 'play/thistledown/finished.html', hint: 'Arrows or WASD to move, E to interact, C to use a tool, Esc for the menu', keyboard: true },
    ],
    links: [],
  },
  {
    id: 'bigasan-inventory',
    title: 'Bigasan Inventory',
    kind: 'Web app',
    personal: true,
    year: '2026',
    short: 'Stock tracking for a rice store. Try the demo.',
    summary:
      'Stock tracking for a rice store with two locations. The stall uses a phone, the warehouse uses a computer, and both see the same numbers as they change.',
    problem: 'Rice is kept in two places, a stall and a warehouse, and it is easy to lose count between them.',
    built: 'An app that records sales, deliveries, transfers and counts in sacks and kilos, on a phone or a computer.',
    hard: 'Two people saving at the same moment. Each change is checked and saved in one step inside the database, so the same sack cannot be sold twice.',
    stack: ['JavaScript', 'Supabase', 'PostgreSQL'],
    images: [
      { src: 'img/projects/bigasan-desktop.webp', alt: 'Bigasan Inventory dashboard on a computer, showing stock totals and rice varieties', width: 1600, height: 1000 },
      { src: 'img/projects/bigasan-phone.webp', alt: 'The same dashboard on a phone', width: 600, height: 1231 },
    ],
    clip: { src: 'video/clips/bigasan.mp4', poster: 'img/projects/clip-bigasan.webp', alt: 'Selling two kilos of Dinorado rice and watching the stock go down', width: 1120, height: 700 },
    play: [{ label: 'Try the demo', href: 'play/bigasan/index.html', hint: 'Sample rice only. Nothing you do here is saved.' }],
    links: [{ label: 'View code', href: 'https://github.com/raffff14/Bigasan' }],
  },
  {
    id: 'fare-finder',
    title: 'Fare Finder',
    kind: 'Browser extension',
    personal: true,
    year: '2026',
    short: 'Finds the real price behind a seat sale.',
    summary:
      'Finds the cheapest flights from Clark and Manila, tracks the prices over time, and alerts you to price drops and seat sales.',
    problem: 'Seat sale adverts show a one-way base fare. The real round trip costs much more.',
    built: 'A browser extension that checks real round trips from Clark and Manila, adds bags and a place to stay, and alerts you when prices drop.',
    hard: 'Choosing what to look up. There are hundreds of date pairs and only a limited number of checks, so it plans which dates are worth checking first.',
    stack: ['JavaScript', 'Chrome Extensions', 'Manifest V3'],
    images: [
      { src: 'img/projects/fare-finder.webp', alt: 'Fare Finder sales tab comparing advertised fares with real round-trip prices', width: 920, height: 1227 },
    ],
    note: 'The fares in the clip are made up.',
    clip: { src: 'video/clips/fare-finder.mp4', poster: 'img/projects/clip-fare-finder.webp', alt: 'Going through the cheapest trip, the fare calendar, destinations abroad and price history', width: 690, height: 920 },
    links: [],
  },
  {
    id: 'solar-billing-dashboard',
    title: 'Solar Billing Dashboard',
    kind: 'Browser extension',
    personal: true,
    year: '2026',
    short: 'Turns solar readings into your next electric bill.',
    summary:
      'Adds the numbers a homeowner needs to the Deye solar dashboard: what the next electric bill will be, and how much of it the panels are covering.',
    problem: 'The Deye solar dashboard shows energy, but not what the next electric bill will be.',
    built: 'A panel on the dashboard that projects the bill for the current cycle and shows how much of the system’s cost has been paid back.',
    hard: 'Getting the numbers. The extension reads them from the dashboard’s own charts, with backup methods for when a chart cannot be read directly.',
    stack: ['JavaScript', 'Chrome Extensions', 'Open-Meteo API'],
    images: [
      { src: 'img/projects/solar.webp', alt: 'Solar Bill panel projecting the bill for this cycle, shown with sample readings', width: 606, height: 808 },
    ],
    note: 'The clip and picture use sample readings.',
    clip: { src: 'video/clips/solar.mp4', poster: 'img/projects/clip-solar.webp', alt: 'The projected bill, the payback figures and dark mode', width: 680, height: 690 },
    links: [],
  },
];

export const school: SchoolProject[] = [
  {
    title: 'Angelite Forecast',
    role: 'Team project',
    summary: 'Forecasts university enrollment by department, major and semester, and compares several prediction models side by side.',
    stack: ['React', 'Flask', 'scikit-learn', 'XGBoost'],
    image: 'img/projects/angelite.webp',
    alt: 'Angelite Forecast showing enrollment predictions as line charts',
    links: [{ label: 'View code', href: 'https://github.com/VurnKambal/AngeliteForecast' }],
  },
  {
    title: 'Invocation',
    video: 'video/invocation.mp4',
    role: 'Team project',
    summary: 'A Genshin Impact themed gacha game where the cards you draw are NFTs.',
    stack: ['React', 'Express', 'Web3', 'MongoDB'],
    image: 'img/projects/invocation.webp',
    alt: 'Invocation home page with a night sky over a city',
    links: [
      { label: 'View code', href: 'https://github.com/VurnKambal/InvocationCloud' },
    ],
  },
  {
    title: 'Think Fast',
    video: 'video/thinkfast.mp4',
    role: 'Team project',
    summary: 'A quick quiz and reaction game for mobile.',
    stack: ['Flutter', 'Dart'],
    image: 'img/projects/thinkfast.webp',
    alt: 'Think Fast login screen on a purple background',
    links: [
      { label: 'View code', href: 'https://github.com/VurnKambal/Appdev' },
    ],
  },
  {
    title: 'OS Simulator',
    role: 'Class project',
    summary: 'Shows how an operating system schedules processes, divides memory into partitions and replaces pages.',
    stack: ['JavaScript', 'HTML', 'CSS'],
    image: 'img/projects/scheduler.webp',
    alt: 'Simulator with forms for memory partitions and processor scheduling',
    links: [{ label: 'View code', href: 'https://github.com/raffff14/Opsysfun' }],
  },
  {
    title: 'UberStock',
    role: 'Class project',
    summary: 'Predicts the closing price of Uber stock with multiple linear regression, in a desktop app.',
    stack: ['Python', 'pandas', 'Tkinter'],
    image: 'img/projects/uberstock.webp',
    alt: 'UberStock plotting actual against predicted prices',
    links: [{ label: 'View code', href: 'https://github.com/raffff14/Uberstock' }],
  },
];
