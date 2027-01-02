export interface PublishedBook {
  /** Also the cover's file name in public/img/covers, and the address on magicstory.com. */
  id: string;
  title: string;
  about: string;
}

export const shelves: { name: string; books: PublishedBook[] }[] = [
  {
    name: 'Adventures and birthdays',
    books: [
      { id: 'the-brickyard-dream', title: 'The Brickyard Dream', about: 'A young racer takes the wheel at the Indianapolis Motor Speedway.' },
      { id: 'the-birthday-gift-grabber', title: 'The Birthday Gift-Grabber', about: 'A chase through space after a monkey who steals birthday presents.' },
      { id: 'the-princess-the-birthday-balloons', title: 'The Princess & The Birthday Balloons', about: 'Enchanted balloons lead a princess to her birthday surprises.' },
      { id: 'the-princess-within', title: 'The Princess Within', about: 'A princess finds that courage and kindness were hers all along.' },
      { id: 'the-great-birthday-expedition', title: 'The Great Birthday Expedition', about: 'A birthday treasure hunt through the jungle with animal friends.' },
    ],
  },
  {
    name: 'Cinderella',
    books: [
      { id: 'cinderella-and-the-forever-friend', title: 'Cinderella and the Forever Friend', about: 'Book 1. Cinderella and her best friend get an invitation to the ball.' },
      { id: 'cinderella-and-the-patient-stag', title: 'Cinderella and the Patient Stag', about: 'Book 2. Freeing a silver stag takes patience and gentle hands.' },
      { id: 'cinderella-and-the-true-treasure', title: 'Cinderella and the True Treasure', about: 'Book 3. A clever fox leads a treasure hunt through the forest.' },
      { id: 'cinderella-and-the-misunderstood-wolf', title: 'Cinderella and the Misunderstood Wolf', about: 'Book 4. The scary wolf turns out to need help.' },
      { id: 'cinderella-and-the-listening-owl', title: 'Cinderella and the Listening Owl', about: 'Book 5. A wise owl guides the way through fog and starlight.' },
      { id: 'cinderella-and-the-crows-second-chance', title: 'Cinderella and the Crow’s Second Chance', about: 'Book 6. A mischievous crow is forgiven and gets to try again.' },
    ],
  },
  {
    name: 'The Defender',
    books: [
      { id: 'the-defender-the-beginning', title: 'The Defender: The Beginning', about: 'Book 1. A child becomes a superhero whose power is kindness.' },
      { id: 'the-defender-vs-tantrum-man', title: 'The Defender vs Tantrum Man', about: 'Book 2. Calm words against very big feelings.' },
      { id: 'the-defender-vs-tv-man', title: 'The Defender vs TV Man', about: 'Book 3. Winning family time back from the screens.' },
      { id: 'the-defender-vs-selfish-man', title: 'The Defender vs Selfish Man', about: 'Book 4. A villain who keeps everything learns to share.' },
      { id: 'the-defender-vs-messy-man', title: 'The Defender vs Messy Man', about: 'Book 5. Cleaning up, and finishing what you started.' },
      { id: 'the-defender-vs-picky-eater', title: 'The Defender vs Picky Eater', about: 'Book 6. Being brave enough to try a new food.' },
    ],
  },
  {
    name: 'Theo faith stories',
    books: [
      { id: 'cookies', title: 'Cookies', about: 'Pausing, praying and saying sorry when anger bubbles up.' },
      { id: 'the-psalm-of-the-good-shepherd', title: 'The Psalm of the Good Shepherd', about: 'Psalm 23, told as a bedtime story.' },
      { id: 'the-day-you-got-rich', title: 'The Day You Got Rich', about: 'Finding out that family is the real treasure.' },
      { id: 'when-you-only-see-footprints', title: 'When You Only See Footprints', about: 'Being carried through the hard days.' },
      { id: 'the-tickles-of-god', title: 'The Tickles of God', about: 'Joy, laughter and small acts of kindness.' },
      { id: 'my-guardian-angel-is-real', title: 'My Guardian Angel Is Real', about: 'Comfort and courage at bedtime.' },
      { id: 'a-few-minutes-with-jesus', title: 'A Few Minutes with Jesus', about: 'Prayer as a warm conversation.' },
      { id: 'your-life-has-an-echo', title: 'Your Life Has an Echo', about: 'How one kind act travels further than you think.' },
      { id: 'why-am-i-here', title: 'Why Am I Here?', about: 'A big question about purpose, answered gently.' },
      { id: 'the-wisdom-of-the-ant', title: 'The Wisdom of the Ant', about: 'Teamwork and hard work, learned from an ant.' },
      { id: 'i-want-to-be-a-saint', title: 'I Want to Be a Saint', about: 'Loving others through everyday choices.' },
      { id: 'god-dreamed-you-up-then-created-you', title: 'God Dreamed You Up, Then Created You', about: 'Every child was made on purpose.' },
      { id: 'god-called-me-by-my-name', title: 'God Called Me by My Name', about: 'Being known and loved by name.' },
      { id: 'making-good-decisions', title: 'Making Good Decisions', about: 'Choosing well, one small decision at a time.' },
    ],
  },
];
