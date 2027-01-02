import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { asset } from '../asset';
import type { FeaturedProject } from '../data/projects';

/** A short silent recording. It plays while it is on screen, unless the visitor paused it or prefers less motion. */
export function Clip({ src, poster, alt, width, height }: FeaturedProject['clip']) {
  const ref = useRef<HTMLVideoElement>(null);
  const wanted = useRef(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current!;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
      else if (wanted.current) video.play().catch(() => {});
    }, { threshold: 0.35 });
    seen.observe(video);
    return () => seen.disconnect();
  }, []);

  const toggle = () => {
    wanted.current = !playing;
    if (playing) ref.current!.pause();
    else ref.current!.play().catch(() => {});
  };

  return (
    <div className={height > width ? 'clip tall' : 'clip'}>
      <video ref={ref} src={asset(src)} poster={asset(poster)} aria-label={alt} width={width} height={height} muted loop playsInline preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button onClick={toggle} aria-label={playing ? 'Pause the clip' : 'Play the clip'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
    </div>
  );
}
