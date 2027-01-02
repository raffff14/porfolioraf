import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { asset } from '../asset';
import { shelves } from '../data/books';

const all = shelves.flatMap((s) => s.books.map((book) => ({ ...book, shelf: s.name })));
const cover = (id: string) => asset(`img/covers/${id}.webp`);

export function Bookshelf() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const book = index === null ? null : all[index];

  useEffect(() => {
    if (book && !dialog.current!.open) dialog.current!.showModal();
  }, [book]);

  const step = (by: number) => setIndex((i) => (i! + by + all.length) % all.length);

  return (
    <div className="bookcase">
      {shelves.map((s) => (
        <section key={s.name} aria-label={s.name}>
          <h3>{s.name}</h3>
          <ul className="shelf-books">
            {s.books.map((b) => (
              <li key={b.id}>
                <button onClick={() => setIndex(all.findIndex((x) => x.id === b.id))}>
                  <img src={cover(b.id)} alt={b.title} width={720} height={563} loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {book && (
        <dialog
          ref={dialog}
          className="picked"
          aria-labelledby="picked-title"
          onClose={() => setIndex(null)}
          onClick={(e) => e.target === e.currentTarget && dialog.current!.close()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') step(1);
            if (e.key === 'ArrowLeft') step(-1);
          }}
        >
          <div className="board">
            <img key={book.id} src={cover(book.id)} alt={`Cover of ${book.title}`} width={720} height={563} />
            <div className="prose">
              <p className="soft">{book.shelf}</p>
              <h3 id="picked-title">{book.title}</h3>
              <p>{book.about}</p>
              <p><a href={`https://www.magicstory.com/products/${book.id}`} target="_blank" rel="noreferrer">Look inside at Magic Story</a></p>
              <p className="demo-buttons">
                <button className="wood" onClick={() => step(-1)}><ChevronLeft size={18} />Back</button>
                <button className="wood" onClick={() => step(1)}>Next<ChevronRight size={18} /></button>
              </p>
            </div>
            <button className="close" aria-label="Put the book back" onClick={() => dialog.current!.close()}><X size={22} /></button>
          </div>
        </dialog>
      )}
    </div>
  );
}
