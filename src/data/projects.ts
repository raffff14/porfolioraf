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
  summary: string;
  points: string[];
  stack: string[];
  images: { src: string; alt: string; width: number; height: number }[];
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
    summary:
      'A farming and village-life game that runs in the browser. You restore an abandoned farm through four seasons, keep animals, fish, explore the mines and get to know 24 villagers.',
    points: [
      'All art is drawn in code and all music is synthesised in the browser, so it ships with no image or audio files.',
      'No libraries: the engine, menus, saves and gamepad support are plain JavaScript and Canvas.',
      'More than 600 automated tests cover the farming, economy, story and save systems.',
    ],
    stack: ['JavaScript', 'Canvas', 'Web Audio', 'Node.js'],
    images: [
      { src: 'img/projects/thistledown-farm.webp', alt: 'The player standing outside a red-roofed farmhouse, with a toolbar, clock and minimap on screen', width: 1280, height: 720 },
      { src: 'img/projects/thistledown-title.webp', alt: 'Thistledown Hollow title screen with a sunrise over green fields', width: 1280, height: 720 },
    ],
      links: [],
  },
  {
    id: 'bigasan-inventory',
    title: 'Bigasan Inventory',
    kind: 'Web app',
    personal: true,
    year: '2026',
    summary:
      'Stock tracking for a rice store with two locations. The stall uses a phone, the warehouse uses a computer, and both see the same numbers as they change.',
    points: [
      'Records sales, deliveries, transfers and stock counts in sacks and kilos.',
      'Stock is checked and updated inside the database, so two people cannot sell the same sack.',
      'Installs on a phone like an app and runs on free hosting.',
    ],
    stack: ['JavaScript', 'Supabase', 'PostgreSQL'],
    images: [
      { src: 'img/projects/bigasan-desktop.webp', alt: 'Bigasan Inventory dashboard on a computer, showing stock totals and rice varieties', width: 1600, height: 1000 },
      { src: 'img/projects/bigasan-phone.webp', alt: 'The same dashboard on a phone', width: 600, height: 1231 },
    ],
      links: [{ label: 'View code', href: 'https://github.com/raffff14/Bigasan' }],
  },
  {
    id: 'fare-finder',
    title: 'Fare Finder',
    kind: 'Browser extension',
    personal: true,
    year: '2026',
    summary:
      'Finds the cheapest flights from Clark and Manila, tracks the prices over time, and alerts you to price drops and seat sales.',
    points: [
      'Compares the advertised sale fare with the lowest real round trip it found.',
      'Combines flights, bags and a place to stay into one whole-trip price.',
      'Needs no account or server. Everything is stored on your own computer.',
    ],
    stack: ['JavaScript', 'Chrome Extensions', 'Manifest V3'],
    images: [
      { src: 'img/projects/fare-finder.webp', alt: 'Fare Finder sales tab comparing advertised fares with real round-trip prices', width: 920, height: 1227 },
    ],
      links: [],
  },
  {
    id: 'solar-billing-dashboard',
    title: 'Solar Billing Dashboard',
    kind: 'Browser extension',
    personal: true,
    year: '2026',
    summary:
      'Adds the numbers a homeowner needs to the Deye solar dashboard: what the next electric bill will be, and how much of it the panels are covering.',
    points: [
      'Projects the bill for the current billing cycle from daily readings.',
      'Shows battery charge history, peak load and how much of the system’s cost has been paid back.',
      'Uses the weather forecast to estimate solar output for the days ahead.',
    ],
    stack: ['JavaScript', 'Chrome Extensions', 'Open-Meteo API'],
    images: [
      { src: 'img/projects/solar.webp', alt: 'Solar Bill panel projecting the bill for this cycle, shown with sample readings', width: 606, height: 808 },
    ],
    note: 'The screenshot uses sample readings.',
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
