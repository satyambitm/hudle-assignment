import { expect, it } from 'vitest';
import { calendarEvent } from '../lib/calendar';
import type { Booking } from '../types';

it('creates a calendar event with UTC times and escaped text', () => {
  const event = calendarEvent({
    reference: 'ABCD2345', sport: 'Tennis', venueName: 'Aces; Main', area: 'Saket', city: 'New Delhi',
    createdAt: '2099-01-01T00:00:00.000Z', startsAt: '2099-01-02T12:30:00.000Z', endsAt: '2099-01-02T13:30:00.000Z',
  } as Booking);
  expect(event).toContain('DTSTART:20990102T123000Z\r\nDTEND:20990102T133000Z');
  expect(event).toContain('LOCATION:Aces\\; Main\\, Saket\\, New Delhi');
});
