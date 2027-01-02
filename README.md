# Rafhael Malabanan: portfolio

React, TypeScript and Vite. Live at https://raffff14.github.io/portfolioraf/

## Edit it

- `src/data/projects.ts`: every project. A new featured project also needs a place in `src/village/places.ts` and a demo in `src/components/Demos.tsx`.
- `public/play/thistledown`: a copy of the full game. To update it, copy `index.html`, `src` and `tools/showcase.js` from the game folder again. `finished.html` starts on a finished farm.
- `public/play/bigasan`: a demo copy of Bigasan. `demo.js` stands in for the database with sample rice, so it never connects to the real store.
- `public/video/clips`: the short clip for each project.
- `src/data/profile.ts`: experience, education, skills, certificates and contact details.
- `resume/resume.html`: the resume. After editing, print it from a browser as a PDF and save it as `public/Rafhael-Malabanan-Resume.pdf`.
- `src/data/books.ts`: the bookshelf. Each book needs a cover in `public/img/covers`.
- `src/village/places.ts`: the village signs, each place's building and room, and what each villager says.
- `src/components/Rooms.tsx`: what you see inside each place. The page and the game both use it.
- `src/components/Demos.tsx`: the small things to try under each project.
- `src/data/gallery.ts`: image names for the gallery page. Each needs a file in `public/gallery/thumb` and `public/gallery/full`.

## Run it

    npm install
    npm run dev
    npm run build    # writes the site to docs/
