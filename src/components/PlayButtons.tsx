import { useEffect, useRef, useState } from 'react';
import { Gamepad2, X } from 'lucide-react';
import { asset } from '../asset';
import type { FeaturedProject } from '../data/projects';

type Playable = NonNullable<FeaturedProject['play']>[number];

/** The real project, running in front of the page. */
function Player({ title, item, onClose }: { title: string; item: Playable; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog ref={ref} className="player" aria-label={title} onClose={onClose}>
      <header>
        <b>{title}</b>
        <span>{item.hint}</span>
        <button className="wood" onClick={() => ref.current?.close()}><X size={18} /> Close</button>
      </header>
      <iframe ref={frame} src={asset(item.href)} title={title} allow="autoplay; fullscreen" onLoad={() => frame.current?.contentWindow?.focus()} />
    </dialog>
  );
}

export function PlayButtons({ project, first }: { project: FeaturedProject; first?: boolean }) {
  const [open, setOpen] = useState<Playable | null>(null);
  if (!project.play) return null;
  const items = first ? project.play.slice(0, 1) : project.play;
  const keyboard = items.some((i) => i.keyboard);
  return (
    <>
      <p className={keyboard ? 'actions needs-keys' : 'actions'}>
        {items.map((i, n) => (
          <button key={i.href} className={n ? 'wood pale' : 'wood'} onClick={() => setOpen(i)}>{!n && <Gamepad2 size={20} />} {i.label}</button>
        ))}
      </p>
      {keyboard && <p className="keys-note soft">The game needs a keyboard. Open this page on a computer to play.</p>}
      {open && <Player title={project.title} item={open} onClose={() => setOpen(null)} />}
    </>
  );
}
