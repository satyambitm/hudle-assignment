import type { Booking } from '../types';

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** An iCalendar event, which Google, Apple and Outlook calendars can all open. */
export function calendarEvent(booking: Booking): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Courtside//Bookings//EN',
    'BEGIN:VEVENT',
    `UID:${booking.reference}@courtside`,
    `DTSTAMP:${stamp(booking.createdAt)}`,
    `DTSTART:${stamp(booking.startsAt)}`,
    `DTEND:${stamp(booking.endsAt)}`,
    `SUMMARY:${escape(`${booking.sport} at ${booking.venueName}`)}`,
    `LOCATION:${escape(`${booking.venueName}, ${booking.area}, ${booking.city}`)}`,
    `DESCRIPTION:${escape(`Booking reference ${booking.reference}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadCalendarEvent(booking: Booking) {
  const url = URL.createObjectURL(new Blob([calendarEvent(booking)], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `courtside-${booking.reference}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
