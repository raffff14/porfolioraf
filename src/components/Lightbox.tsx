import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface Props {
  src: string;
  alt: string;
  onClose: () => void;
}

export function Lightbox({ src, alt, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog ref={ref} className="lightbox" aria-label={alt} onClose={onClose} onClick={() => ref.current?.close()}>
      <button className="close" aria-label="Close image"><X size={22} /></button>
      <img src={src} alt={alt} />
    </dialog>
  );
}
