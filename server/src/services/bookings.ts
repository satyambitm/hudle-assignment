import { randomInt } from 'node:crypto';
import { prisma } from '../db.js';
import { Prisma } from '../generated/prisma/client.js';
import { conflict, notFound } from '../lib/errors.js';
import { istInstant } from '../lib/time.js';
import type { AdminBookingQuery, BookingInput } from '../lib/validation.js';
import { lockSlot, slotPrice } from './slots.js';

// No 0/O or 1/I/L, so references are easy to read out over the phone.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newReference = () =>
  Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const include = { slot: { include: { venue: true } } } satisfies Prisma.BookingInclude;
type BookingWithSlot = Prisma.BookingGetPayload<{ include: typeof include }>;

/** The shape the API returns. */
function present({ slot, ...booking }: BookingWithSlot) {
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    amount: booking.amount,
    createdAt: booking.createdAt,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone,
    customerEmail: booking.customerEmail,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    canCancel: booking.status === 'confirmed' && slot.startsAt > new Date(),
    venueId: slot.venue.id,
    venueName: slot.venue.name,
    sport: slot.venue.sport,
    area: slot.venue.area,
    city: slot.venue.city,
  };
}

const slotTaken = () =>
  conflict('SLOT_UNAVAILABLE', 'This slot was just taken. Please choose another one.');

export async function createBooking(input: BookingInput, customerId: number) {
  try {
    return await prisma.$transaction(async (tx) => {
      // People booking the same slot at once queue up here; the first one through gets it.
      const slot = await lockSlot(tx, input.slotId);
      if (!slot.venue.isActive) throw notFound('Slot');
      if (slot.startsAt <= new Date()) throw conflict('SLOT_STARTED', 'This slot has already started.');
      if (slot.isBlocked || slot.isBooked) throw slotTaken();

      const booking = await tx.booking.create({
        data: {
          reference: newReference(),
          slotId: slot.id,
          customerId,
          customerName: input.name,
          customerPhone: input.phone,
          customerEmail: input.email,
          amount: slotPrice(slot.venue.pricePerHour, slot),
        },
        include,
      });
      return present(booking);
    });
  } catch (err) {
    // Backstop: the unique index rejects a second confirmed booking whatever the code above does.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw slotTaken();
    throw err;
  }
}

export async function listCustomerBookings(customerId: number) {
  const bookings = await prisma.booking.findMany({
    where: { customerId },
    include,
    orderBy: [{ slot: { startsAt: 'asc' } }, { id: 'asc' }],
  });
  return bookings.map(present);
}

/** Cancelling frees the slot straight away. The conditions in the update make repeat calls safe. */
export async function cancelBooking(id: number) {
  const now = new Date();
  const { count } = await prisma.booking.updateMany({
    where: { id, status: 'confirmed', slot: { startsAt: { gt: now } } },
    data: { status: 'cancelled', cancelledAt: now },
  });
  const booking = await prisma.booking.findUnique({ where: { id }, include });
  if (!booking) throw notFound('Booking');
  if (!count) {
    throw conflict('NOT_CANCELLABLE', 'Only upcoming, confirmed bookings can be cancelled.');
  }
  return present(booking);
}

/** Someone else's booking gets the same answer as one that doesn't exist. */
export async function cancelOwnBooking(reference: string, customerId: number) {
  const booking = await prisma.booking.findUnique({
    where: { reference: reference.toUpperCase(), customerId },
  });
  if (!booking) throw notFound('Booking');
  return cancelBooking(booking.id);
}

const PAGE_SIZE = 25;

export async function listAllBookings({ venueId, date, status, q, page }: AdminBookingQuery) {
  const matches = { contains: q?.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } as const;
  // Undefined filters are ignored by Prisma.
  const where: Prisma.BookingWhereInput = {
    status,
    slot: {
      venueId,
      startsAt: date ? { gte: istInstant(date, 0), lt: istInstant(date, 1440) } : undefined,
    },
    ...(q && {
      OR: [
        { reference: matches },
        { customerName: matches },
        { customerPhone: matches },
        { customerEmail: matches },
      ],
    }),
  };
  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include,
      orderBy: [{ slot: { startsAt: 'desc' } }, { id: 'desc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.booking.count({ where }),
  ]);
  return {
    bookings: bookings.map(present),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
