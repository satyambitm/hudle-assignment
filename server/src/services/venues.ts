import { prisma } from '../db.js';
import type { Prisma, Venue } from '../generated/prisma/client.js';
import { notFound } from '../lib/errors.js';
import type { VenueInput, VenueQuery } from '../lib/validation.js';

const ORDER_BY: Record<VenueQuery['sort'], Prisma.VenueOrderByWithRelationInput[]> = {
  name: [{ name: 'asc' }, { id: 'asc' }],
  price_asc: [{ pricePerHour: 'asc' }, { name: 'asc' }, { id: 'asc' }],
  price_desc: [{ pricePerHour: 'desc' }, { name: 'asc' }, { id: 'asc' }],
};

/** Adds each venue's earliest bookable slot, using one grouped query for the whole list. */
async function withNextOpenSlot(venues: Venue[]) {
  const next = await prisma.slot.groupBy({
    by: ['venueId'],
    where: {
      venueId: { in: venues.map((v) => v.id) },
      startsAt: { gt: new Date() },
      isBlocked: false,
      bookings: { none: { status: 'confirmed' } },
    },
    _min: { startsAt: true },
  });
  const byVenue = new Map(next.map((n) => [n.venueId, n._min.startsAt]));
  return venues.map((v) => ({ ...v, nextOpenSlot: byVenue.get(v.id) ?? null }));
}

export async function listVenues({ q, sport, city, sort }: VenueQuery) {
  // Prisma passes LIKE wildcards through, so escape them to search for the literal text.
  const contains = q?.replace(/[\\%_]/g, '\\$&');
  const matches = { contains, mode: 'insensitive' } as const;
  const venues = await prisma.venue.findMany({
    where: {
      isActive: true,
      sport,
      city: city || undefined,
      ...(contains && {
        OR: [{ name: matches }, { sport: matches }, { area: matches }, { city: matches }],
      }),
    },
    orderBy: ORDER_BY[sort],
  });
  return withNextOpenSlot(venues);
}

/** Sports and cities that have at least one active venue, for the filter controls. */
export async function listFilters() {
  const where = { isActive: true };
  const [sports, cities] = await Promise.all([
    prisma.venue.groupBy({ by: ['sport'], where, orderBy: { sport: 'asc' } }),
    prisma.venue.groupBy({ by: ['city'], where, orderBy: { city: 'asc' } }),
  ]);
  return { sports: sports.map((s) => s.sport), cities: cities.map((c) => c.city) };
}

export async function listAllVenues() {
  return withNextOpenSlot(
    await prisma.venue.findMany({ orderBy: [{ isActive: 'desc' }, { name: 'asc' }, { id: 'asc' }] }),
  );
}

export async function getVenue(id: number, { includeInactive = false } = {}) {
  const venue = await prisma.venue.findUnique({ where: { id } });
  if (!venue || !(venue.isActive || includeInactive)) throw notFound('Venue');
  return venue;
}

export function createVenue(data: VenueInput) {
  return prisma.venue.create({ data });
}

export async function updateVenue(id: number, data: VenueInput) {
  await getVenue(id, { includeInactive: true });
  return prisma.venue.update({ where: { id }, data });
}
