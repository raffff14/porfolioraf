import { asset } from '../asset';

/** A pixel portrait from the village. Column 0 is Rafhael. */
export function Face({ look, label }: { look: number; label?: string }) {
  return (
    <span
      className="face"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ backgroundImage: `url("${asset('img/village/faces.png')}")`, backgroundPosition: `${(look / 7) * 100}% 0` }}
    />
  );
}
