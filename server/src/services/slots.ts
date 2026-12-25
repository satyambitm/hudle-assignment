import { prisma } from '../db.js';
import type { Prisma } from '../generated/prisma/client.js';
import { conflict, notFound } from '../lib/errors.js';
import { addDays, daysBetween, istInstant, toMinutes } from '../lib/time.js';
import type { SlotsInput } from '../lib/validation.js';
import { getVenue } from './venues.js';

/** Price of a slot in whole rupees, pro-rated from the venue's hourly price. */
export function slotPrice(pricePerHour: number, slot: { startsAt: Date; endsAt: Date }): number {
  return Math.round((pricePerHour * (slot.endsAt.getTime() - slot.startsAt.getTime())) / 3_600_000);
}

function findSlots(venueId: number, date: string) {
  return prisma.slot.findMany({
    where: { venueId, startsAt: { gte: istInstant(date, 0), lt: istInstant(date, 1440) } },
    include: { bookings: { where: { status: 'confirmed' } } }, // at most one
    orderBy: { startsAt: 'asc' },
  });
}

/** Upcoming slots on a date for customers. Blocked and booked look the same to them: unavailable. */
export async function listPublicSlots(venueId: number, date: string) {
  const venue = await getVenue(venueId);
  const now = new Date();
  return (await findSlots(venueId, date))
    .filter((slot) => slot.startsAt > now)
    .map((slot) => ({
      id: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      price: slotPrice(venue.pricePerHour, slot),
      isAvailable: !slot.isBlocked && slot.bookings.length === 0,
    }));
}

export async function listAdminSlots(venueId: number, date: string) {
  const venue = await getVenue(venueId, { includeInactive: true });
  return (await findSlots(venueId, date)).map((slot) => ({
    id: slot.id,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    price: slotPrice(venue.pricePerHour, slot),
    isBlocked: slot.isBlocked,
    bookedBy: slot.bookings[0]?.customerName ?? null,
    bookingReference: slot.bookings[0]?.reference ?? null,
  }));
}

/**
 * Fills each day's window with back-to-back slots. Anything in the past or overlapping
 * an existing slot is skipped, so repeating a request is harmless.
 */
export async function createSlots(venueId: number, input: SlotsInput) {
  await getVenue(venueId, { includeInactive: true });

  const open = toMinutes(input.startTime);
  const close = toMinutes(input.endTime) || 1440;
  const now = new Date();
  const data: Prisma.SlotCreateManyInput[] = [];
  let total = 0;
  for (let day = 0; day <= daysBetween(input.fromDate, input.toDate); day++) {
    const date = addDays(input.fromDate, day);
    for (let at = open; at + input.durationMinutes <= close; at += input.durationMinutes) {
      total++;
      const startsAt = istInstant(date, at);
      if (startsAt <= now) continue;
      data.push({ venueId, startsAt, endsAt: istInstant(date, at + input.durationMinutes) });
    }
  }

  // skipDuplicates is ON CONFLICT DO NOTHING, which also covers the slots_no_overlap constraint.
  const { count } = await prisma.slot.createMany({ data, skipDuplicates: true });
  return { created: count, skipped: total - count };
}

/**
 * Locks the slot row until the transaction ends, so booking a slot and changing it
 * can't happen at the same time. Prisma has no API for row locks, hence the raw query.
 */
export async function lockSlot(tx: Prisma.TransactionClient, id: number) {
  await tx.$queryRaw`SELECT id FROM slots WHERE id = ${id} FOR UPDATE`;
  const slot = await tx.slot.findUnique({ where: { id }, include: { venue: true, bookings: true } });
  if (!slot) throw notFound('Slot');
  return { ...slot, isBooked: slot.bookings.some((b) => b.status === 'confirmed') };
}

const slotBooked = () =>
  conflict('SLOT_BOOKED', 'This slot has a booking. Cancel the booking first.');

export async function setSlotBlocked(id: number, isBlocked: boolean) {
  await prisma.$transaction(async (tx) => {
    const slot = await lockSlot(tx, id);
    if (slot.isBooked) throw slotBooked();
    await tx.slot.update({ where: { id }, data: { isBlocked } });
  });
}

export async function deleteSlot(id: number) {
  await prisma.$transaction(async (tx) => {
    const slot = await lockSlot(tx, id);
    if (slot.isBooked) throw slotBooked();
    if (slot.bookings.length) {
      throw conflict(
        'SLOT_HAS_HISTORY',
        'This slot has cancelled bookings on record, so it can’t be deleted. Block it instead.',
      );
    }
    await tx.slot.delete({ where: { id } });
  });
}
