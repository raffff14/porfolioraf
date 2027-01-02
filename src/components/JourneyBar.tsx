import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { buildings, places } from '../village/places';
import { Building } from './Building';

const ROWS = { down: 0, left: 1, right: 2 };
const stop = (i: number) => ((i + 0.5) / places.length) * 100;

/** A strip of the village at the foot of the page. The character walks along it as the page scrolls. */
export function JourneyBar() {
  const walker = useRef<HTMLSpanElement>(null);
  const [here, setHere] = useState(-1);
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    let frame = 0;
    let rest = 0;
    let quiet = 0;
    let previous = scrollY;
    const pose = (row: number, column: number) => {
      walker.current!.style.backgroundPosition = `${(column / 31) * 100}% ${(row / 3) * 100}%`;
    };
    const update = () => {
      frame = 0;
      const line = scrollY + innerHeight * 0.45;
      const tops = places.map((p) => document.getElementById(p.id)!.getBoundingClientRect().top + scrollY);
      const end = document.documentElement.scrollHeight - innerHeight * 0.55;
      let i = tops.findLastIndex((top) => top <= line);
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = places.length - 1;
      setHere(i);
      const from = i < 0 ? 0 : tops[i];
      const to = tops[i + 1] ?? end;
      const along = i < 0 ? stop(0) * Math.min(1, line / tops[0]) : stop(i) + (stop(1) - stop(0)) * Math.min(i === places.length - 1 ? 0.3 : 1, Math.max(0, (line - from) / (to - from)));
      walker.current!.style.left = `${along}%`;
      if (scrollY !== previous) {
        setWalking(true);
        clearTimeout(quiet);
        quiet = window.setTimeout(() => setWalking(false), 900);
        pose(scrollY > previous ? ROWS.right : ROWS.left, Math.floor(performance.now() / 110) % 4);
      }
      previous = scrollY;
      clearTimeout(rest);
      rest = window.setTimeout(() => pose(ROWS.down, 0), 160);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rest);
      clearTimeout(quiet);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <nav className={`journey${here < 0 ? ' away' : ''}${walking ? ' walking' : ''}`} aria-label="Places on this page">
      {places.map((p, i) => (
        <Link key={p.id} to={`/#${p.id}`} aria-label={p.title} aria-current={i === here ? 'location' : undefined}>
          <span className="stop-name" aria-hidden="true">{p.label}</span>
          <Building name={p.building} scale={Math.min(1, 46 / buildings[p.building][1], 44 / buildings[p.building][0])} />
        </Link>
      ))}
      <span className="walker" ref={walker} style={{ backgroundImage: `url("${asset('img/village/people.png')}")` }} />
    </nav>
  );
}
