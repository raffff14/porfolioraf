import { useState } from 'react';
import { Download, Play, Shuffle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { shelves } from '../data/books';
import { galleryImages } from '../data/gallery';
import { articles, certificates, email, galleryPreview, phones, posters, resume, skills, timeline } from '../data/profile';
import { featured, school, type ProjectLink } from '../data/projects';
import { caption } from '../pages/caption';
import { Bookshelf } from './Bookshelf';
import { Clip } from './Clip';
import { ContactForm } from './ContactForm';
import { FareDemo, FarmDemo, SolarDemo, StockDemo } from './Demos';
import { Picture } from './Picture';
import { PlayButtons } from './PlayButtons';

const list = (items: string[]) => new Intl.ListFormat('en').format(items);
const demos: Record<string, () => JSX.Element> = {
  'thistledown-hollow': FarmDemo,
  'bigasan-inventory': StockDemo,
  'fare-finder': FareDemo,
  'solar-billing-dashboard': SolarDemo,
};

function Links({ links, title }: { links: ProjectLink[]; title: string }) {
  if (!links.length) return null;
  return (
    <p className="links">
      {links.map((l) => <a key={l.label} href={l.href} target="_blank" rel="noreferrer" aria-label={`${l.label}: ${title}`}>{l.label}</a>)}
    </p>
  );
}

function ResumeLink() {
  return <p className="actions"><a className="wood" href={asset(resume)} download><Download size={18} /> Download resume</a></p>;
}

function Project({ id }: { id: string }) {
  const p = featured.find((f) => f.id === id)!;
  const [shown, setShown] = useState(0);
  // The clip comes first, then the pictures.
  const image = p.images[shown - 1];
  const Demo = demos[id];
  return (
    <div className="project">
      <div className="project-main">
        <div className="shots">
          {image
            ? <Picture key={image.src} src={image.src} alt={image.alt} className={image.height > image.width ? 'tall' : ''} />
            : <Clip {...p.clip} />}
          <div className="thumbs">
            {[p.clip.poster, ...p.images.map((i) => i.src)].map((src, i) => (
              <button key={src} aria-pressed={i === shown} aria-label={i ? `Show picture ${i}` : 'Show the clip'} onClick={() => setShown(i)}>
                <img src={asset(src)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
        <div className="prose">
          {p.personal && <p className="personal">Personal project, made for myself</p>}
          <p className="lead">{p.summary}</p>
          <PlayButtons project={p} />
          <dl className="story">
            <dt>The problem</dt><dd>{p.problem}</dd>
            <dt>What I built</dt><dd>{p.built}</dd>
            <dt>The hard part</dt><dd>{p.hard}</dd>
          </dl>
          <p className="soft">{p.kind}, {p.year}. Built with {list(p.stack)}.{p.note && ` ${p.note}`}</p>
          <Links links={p.links} title={p.title} />
        </div>
      </div>
      <Demo />
    </div>
  );
}

function Books() {
  return (
    <>
      <p className="lead">
        At Magic Story I make art for personalised children’s books, where the reader is the hero. These {shelves.reduce((n, s) => n + s.books.length, 0)} are
        published. Pick one off the shelf.
      </p>
      <Bookshelf />
      <h3>How I make them</h3>
      <p>I direct each scene with AI image tools, then check that faces, clothes and props stay the same from one page to the next.</p>
      <p>
        To keep a whole book consistent, I wrote Claude Code skills that record each character’s colours, outfit and props from
        the approved designs. Every new page starts from that record.
      </p>
    </>
  );
}

function pickImages() {
  const pool = [...galleryImages];
  return Array.from({ length: 6 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}

function AiStudio({ inGame }: { inGame?: boolean }) {
  const [round, setRound] = useState(0);
  const [images, setImages] = useState(galleryPreview);
  return (
    <>
      <p className="lead">
        I generate images and videos with AI, from a first idea to the finished piece. At Kaizenaire I made article images and
        social posts this way, and wrote guides built to rank in search. I work with Claude Code, ChatGPT, Grok, Higgsfield and
        other AI tools.
      </p>
      <div className="wall" key={round}>
        {images.map((n) => <Picture key={n} src={`gallery/thumb/${n}.webp`} full={`gallery/full/${n}.webp`} alt={caption(n)} />)}
      </div>
      <p className="demo-buttons">
        <button className="wood" onClick={() => { setImages(pickImages()); setRound(round + 1); }}><Shuffle size={18} />Show me six more</button>
        {!inGame && <Link className="wood pale" to="/gallery">See all {galleryImages.length}</Link>}
      </p>
      <h3>Social posts</h3>
      <div className="posters">{posters.map((p) => <Picture key={p.src} {...p} />)}</div>
      <h3>Articles</h3>
      <ul>{articles.map((a) => <li key={a.href}><a href={a.href} target="_blank" rel="noreferrer">{a.title}</a></li>)}</ul>
    </>
  );
}

function University() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const p = school[index];
  return (
    <div className="school">
      <div className="shelf" role="group" aria-label="University projects">
        {school.map((s, i) => (
          <button key={s.title} className="wood" aria-pressed={i === index} onClick={() => { setIndex(i); setPlaying(false); }}>{s.title}</button>
        ))}
      </div>
      <div className="project-main" key={p.title}>
        <div className="shots">
          {playing && p.video ? (
            <video src={asset(p.video)} controls autoPlay playsInline />
          ) : (
            <Picture src={p.image} alt={p.alt} />
          )}
        </div>
        <div className="prose">
          <h3>{p.title}</h3>
          <p className="lead">{p.summary}</p>
          <p className="soft">{p.role} built with {list(p.stack)}.</p>
          {p.video && !playing && <p><button className="wood" onClick={() => setPlaying(true)}><Play size={18} />Play the demo</button></p>}
          <Links links={p.links} title={p.title} />
        </div>
      </div>
    </div>
  );
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
function usedIn(skill: string) {
  const found = [...featured, ...school].filter((p) => p.stack.some((s) => same(s, skill))).map((p) => p.title);
  if (['Claude Code', 'AI image generation', 'Higgsfield'].includes(skill)) found.push('the picture books');
  return found;
}

function Experience() {
  const [skill, setSkill] = useState('JavaScript');
  return (
    <div className="about">
      <div>
        <ResumeLink />
        <ol className="timeline">
          {timeline.map((t) => (
            <li key={t.title}>
              <span className="soft">{t.period}</span>
              <div><h3>{t.title}</h3><p className="soft">{t.place}</p><p>{t.detail}</p></div>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h3 className="bag-title">What’s in my bag</h3>
        <p>Pick a yellow one to see where I used it.</p>
        <p className="used" role="status"><b>{skill}</b>: {list(usedIn(skill))}</p>
        {skills.map((s) => (
          <div key={s.group} className="bag">
            <h4>{s.group}</h4>
            <ul>
              {s.items.map((item) => (
                <li key={item}>{usedIn(item).length ? <button aria-pressed={item === skill} onClick={() => setSkill(item)}>{item}</button> : <span>{item}</span>}</li>
              ))}
            </ul>
          </div>
        ))}
        <div className="bag"><h4>Certificates</h4><p>{list(certificates)}</p></div>
      </div>
    </div>
  );
}

function Contact() {
  return (
    <div className="contact">
      <div>
        <p className="lead">Need pictures, videos, a website or a game? Send me a message, or reach me directly.</p>
        <p><a href={`mailto:${email}`}>{email}</a></p>
        {phones.map((p) => <p key={p}><a href={`tel:${p.replace(/\s/g, '')}`}>{p}</a></p>)}
        <ResumeLink />
      </div>
      <ContactForm />
    </div>
  );
}

/** The work itself. The page and the village both show it. */
export function Room({ id, inGame }: { id: string; inGame?: boolean }) {
  if (id === 'books') return <Books />;
  if (id === 'content-work') return <AiStudio inGame={inGame} />;
  if (id === 'university') return <University />;
  if (id === 'experience') return <Experience />;
  if (id === 'contact') return <Contact />;
  return <Project id={id} />;
}
