import { useState } from 'react';
import { asset } from '../asset';
import { Lightbox } from './Lightbox';

/** An image that opens larger when selected. */
export function Picture({ src, full = src, alt, className = '' }: { src: string; full?: string; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={`image-button ${className}`} onClick={() => setOpen(true)}>
        <img src={asset(src)} alt={alt} loading="lazy" />
      </button>
      {open && <Lightbox src={asset(full)} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}
