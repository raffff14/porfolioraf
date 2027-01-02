import { useState } from 'react';
import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { Lightbox } from '../components/Lightbox';
import { galleryImages } from '../data/gallery';
import { caption } from './caption';

export default function Gallery() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="place on-stone">
      <div className="wrap"><div className="board">
      <p className="links"><Link to="/#content-work">Back to portfolio</Link></p>
      <h1 className="page-title">AI image gallery</h1>
      <p className="lead">{galleryImages.length} images I generated for Kaizenaire articles. Select one to see it larger.</p>
      <div className="gallery">
        {galleryImages.map((n) => (
          <button key={n} className="image-button" onClick={() => setOpen(n)}>
            <img src={asset(`gallery/thumb/${n}.webp`)} alt={caption(n)} loading="lazy" />
          </button>
        ))}
      </div>
      {open && <Lightbox src={asset(`gallery/full/${open}.webp`)} alt={caption(open)} onClose={() => setOpen(null)} />}
      </div></div>
    </section>
  );
}
