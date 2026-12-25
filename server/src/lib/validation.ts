import { z } from 'zod';
import { MAX_PASSWORD_BYTES } from './password.js';
import { daysBetween, toMinutes } from './time.js';

export const SPORTS = [
  'Badminton',
  'Basketball',
  'Cricket',
  'Football',
  'Pickleball',
  'Table Tennis',
  'Tennis',
] as const;

const text = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

export const dateString = z.iso.date('Use a valid date.');
const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 18:30.');

/** Accepts "+91 98765 43210", "098765-43210" etc. and stores 10 digits. */
const phone = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.'));

export const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

export const venueQuery = z.object({
  q: z.string().trim().max(100).optional(),
  sport: z.enum(SPORTS).optional().catch(undefined),
  city: z.string().trim().max(80).optional(),
  sort: z.enum(['name', 'price_asc', 'price_desc']).catch('name'),
});

export const venueInput = z.object({
  name: text('Name', 120),
  sport: z.enum(SPORTS, 'Choose a sport.'),
  area: text('Area', 160),
  city: text('City', 80),
  description: z.string().trim().max(1000, 'Description is too long.').default(''),
  pricePerHour: z
    .number('Enter a price.')
    .int('Use whole rupees.')
    .positive('Price must be more than 0.')
    .max(100_000, 'Price is too high.'),
  isActive: z.boolean().default(true),
});

export const slotsInput = z
  .object({
    fromDate: dateString,
    toDate: dateString,
    startTime: timeString,
    endTime: timeString, // 00:00 means midnight at the end of the day
    durationMinutes: z.number().int().min(15).max(480),
  })
  .superRefine((v, ctx) => {
    const days = daysBetween(v.fromDate, v.toDate);
    if (days < 0) {
      ctx.addIssue({ code: 'custom', path: ['toDate'], message: 'Must be on or after the first date.' });
    } else if (days > 60) {
      ctx.addIssue({ code: 'custom', path: ['toDate'], message: 'Add at most 60 days at a time.' });
    }
    if ((toMinutes(v.endTime) || 1440) - toMinutes(v.startTime) < v.durationMinutes) {
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'Leaves no room for a slot of this length.' });
    }
  });

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const contact = { name: text('Name', 100), phone, email };

export const signupInput = z.object({
  ...contact,
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .refine((v) => Buffer.byteLength(v) <= MAX_PASSWORD_BYTES, 'Password is too long.'),
});

export const loginInput = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(200, 'Password is too long.'),
});

export const adminLoginInput = z.object({ password: z.string().min(1, 'Enter the password.') });

export const bookingInput = z.object({ slotId: z.number().int().positive(), ...contact });

export const adminBookingQuery = z.object({
  venueId: z.coerce.number().int().positive().optional(),
  date: dateString.optional(),
  status: z.enum(['confirmed', 'cancelled']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().default(1),
});

export type VenueInput = z.infer<typeof venueInput>;
export type VenueQuery = z.infer<typeof venueQuery>;
export type SlotsInput = z.infer<typeof slotsInput>;
export type BookingInput = z.infer<typeof bookingInput>;
export type AdminBookingQuery = z.infer<typeof adminBookingQuery>;
