import type { CSSProperties } from 'react';
import { asset } from '../asset';
import { buildings, type BuildingName } from '../village/places';

export function Building({ name, scale }: { name: BuildingName; scale: number }) {
  const [width, height] = buildings[name];
  const art = (time: string) => `url("${asset(`img/village/buildings/${name}-${time}.png`)}")`;
  return <span className="building" aria-hidden="true" style={{ width: width * scale, height: height * scale, '--day': art('day'), '--night': art('night') } as CSSProperties} />;
}
