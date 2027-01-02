import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { featured } from '../data/projects';
import { PlayButtons } from './PlayButtons';

/** Every main project in one row, for visitors in a hurry. */
export function Overview() {
  return (
    <section className="place overview on-meadow" aria-labelledby="overview-title">
      <div className="wrap">
        <header className="signpost"><h2 id="overview-title">Projects at a glance</h2></header>
        <ul className="board cards">
          {featured.map((p) => (
            <li key={p.id}>
              <Link to={`/#${p.id}`}>
                <img src={asset(p.clip.poster)} alt="" loading="lazy" />
                <h3>{p.title}</h3>
              </Link>
              <p>{p.short}</p>
              {p.play ? <PlayButtons project={p} first /> : <p className="actions"><Link className="wood pale" to={`/#${p.id}`}>Watch the clip</Link></p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
