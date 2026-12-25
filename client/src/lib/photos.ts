import type { Sport } from '../types';

/**
 * Free stock photos served by Unsplash (https://unsplash.com/license).
 * `tile` represents the sport; `venues` are places to play, shared out between venues.
 */
const PHOTOS: Record<Sport, { tile: string; venues: string[] }> = {
  Badminton: {
    tile: '1626224583764-f87db24ac4ea',
    venues: ['1775993167284-8e6a6e56ab69', '1783266503722-973f579d9b5a'],
  },
  Basketball: {
    tile: '1546519638-68e109498ffc',
    venues: ['1609513677385-5d2b049d9431', '1649706473901-69f5b7830241'],
  },
  Cricket: {
    tile: '1540747913346-19e32dc3e97e',
    venues: ['1625401586060-f12be3d7cc57'],
  },
  Football: {
    tile: '1782974396379-c86aa9cf3c1c',
    venues: ['1431324155629-1a6deb1dec8d'],
  },
  Pickleball: {
    tile: '1693142518820-78d7a05f1546',
    venues: ['1778180883854-fc3093702a4f'],
  },
  'Table Tennis': {
    tile: '1646978567314-32cfd5a8854e',
    venues: ['1708268418738-4863baa9cf72'],
  },
  Tennis: {
    tile: '1627314387807-df615e8567de',
    venues: ['1554068865-24cecd4e34b8', '1567220720374-a67f33b2a6b9'],
  },
};

export const HERO_PHOTO = PHOTOS.Badminton.tile;
export const sportPhoto = (sport: Sport) => PHOTOS[sport].tile;
export function venuePhoto(sport: Sport, venueId: number) {
  const { venues } = PHOTOS[sport];
  return venues[venueId % venues.length]!;
}

export const photoUrl = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`;
