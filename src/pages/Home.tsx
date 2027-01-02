import { useState } from 'react';
import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { Building } from '../components/Building';
import { Face } from '../components/Face';
import { JourneyBar } from '../components/JourneyBar';
import { Overview } from '../components/Overview';
import { Room } from '../components/Rooms';
import { Village } from '../components/Village';
import { buildings, places } from '../village/places';

export default function Home() {
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <div className="board">
            <div className="me">
              <img src={asset('img/rafhael.webp')} alt="Rafhael Malabanan, smiling in graduation robes" width={720} height={900} />
              <Face look={0} label="Rafhael as a character in the village" />
            </div>
            <h1>I make AI images and videos, web apps and games.</h1>
            <p>
              I’m Rafhael, from Angeles, Philippines. This is the village from a game I made. Walk around and step inside the
              buildings to see my work.
            </p>
            <p className="actions">
              <button className="wood" onClick={() => setPlaying(true)}>Explore the village</button>
              <Link className="wood pale" to="/#projects">Scroll instead</Link>
            </p>
          </div>
        </div>
        <Village playing={playing} setPlaying={setPlaying} />
      </section>

      <div id="projects">
        <Overview />
        {places.map((p) => (
          <section key={p.id} id={p.id} className={`place on-${p.ground}`}>
            <div className="wrap">
              <header className="signpost">
                <Building name={p.building} scale={buildings[p.building][1] > 60 ? 2 : 3} />
                <h2>{p.title}</h2>
              </header>
              <div className="board"><Room id={p.id} /></div>
            </div>
          </section>
        ))}
      </div>

      <JourneyBar />
    </>
  );
}
