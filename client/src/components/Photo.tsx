import { useState } from 'react';
import { photoUrl } from '../lib/photos';
import type { Sport } from '../types';
import { CourtArt } from './CourtArt';

/** A decorative photo that falls back to a drawing of the sport's court if it can't load. */
export function Photo({ id, sport, sizes, eager = false }: { id: string; sport: Sport; sizes: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <CourtArt sport={sport} />;
  return (
    <img
      className="photo"
      src={photoUrl(id, 900)}
      srcSet={[400, 900, 1600, 2400].map((w) => `${photoUrl(id, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
    />
  );
}
