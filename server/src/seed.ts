import { fileURLToPath } from 'node:url';
import { prisma } from './db.js';
import { addDays, todayInIndia } from './lib/time.js';
import type { VenueInput } from './lib/validation.js';
import { createSlots } from './services/slots.js';
import { createVenue } from './services/venues.js';

type DemoVenue = Omit<VenueInput, 'isActive'> & { hours: [string, string]; duration: number };

const VENUES: DemoVenue[] = [
  {
    name: 'Smash Point Arena', sport: 'Badminton', area: 'Koramangala 5th Block', city: 'Bengaluru',
    pricePerHour: 450, hours: ['06:00', '23:00'], duration: 60,
    description: 'Synthetic mat court with anti-glare lighting. Non-marking shoes only. Rackets can be rented at the desk.',
  },
  {
    name: 'Greenfield Turf', sport: 'Football', area: 'HSR Layout Sector 2', city: 'Bengaluru',
    pricePerHour: 1600, hours: ['06:00', '00:00'], duration: 60,
    description: '6-a-side artificial turf with floodlights, bibs and match balls included. Parking for 20 cars.',
  },
  {
    name: 'Baseline Tennis Club', sport: 'Tennis', area: 'Vasant Kunj', city: 'New Delhi',
    pricePerHour: 700, hours: ['06:00', '21:00'], duration: 60,
    description: 'Outdoor hard court, resurfaced this year. Floodlit after sunset. Changing rooms and drinking water on site.',
  },
  {
    name: 'The Cricket Box', sport: 'Cricket', area: 'Saket', city: 'New Delhi',
    pricePerHour: 1400, hours: ['07:00', '23:00'], duration: 120,
    description: 'Fully netted box cricket for up to 8-a-side. Bats, stumps and tennis balls provided.',
  },
  {
    name: 'Hoop District', sport: 'Basketball', area: 'Bandra West', city: 'Mumbai',
    pricePerHour: 1200, hours: ['07:00', '22:00'], duration: 60,
    description: 'Indoor wooden full court with a digital scoreboard. Suitable for 5-on-5 games and team practice.',
  },
  {
    name: 'Dink House', sport: 'Pickleball', area: 'Powai', city: 'Mumbai',
    pricePerHour: 800, hours: ['06:00', '22:00'], duration: 60,
    description: 'Cushioned acrylic court. Paddles and balls are included, so beginners can just turn up.',
  },
  {
    name: 'Spin Studio', sport: 'Table Tennis', area: 'Indiranagar', city: 'Bengaluru',
    pricePerHour: 300, hours: ['09:00', '22:00'], duration: 60,
    description: 'Air-conditioned room with an ITTF-approved table. Bats available on request.',
  },
  {
    name: 'Shuttle Hall Andheri', sport: 'Badminton', area: 'Andheri East', city: 'Mumbai',
    pricePerHour: 550, hours: ['06:00', '22:00'], duration: 60,
    description: 'Wooden court with a synthetic mat and high ceiling. Two minutes from the metro station.',
  },
];

const DAYS = 30;

/** Adds demo venues with a month of slots. Does nothing if there are venues already. */
export async function seed() {
  if (await prisma.venue.count()) {
    console.log('Venues already exist, skipping demo data');
    return;
  }
  const today = todayInIndia();
  for (const { hours, duration, ...venue } of VENUES) {
    const { id } = await createVenue({ ...venue, isActive: true });
    await createSlots(id, {
      fromDate: today,
      toDate: addDays(today, DAYS - 1),
      startTime: hours[0],
      endTime: hours[1],
      durationMinutes: duration,
    });
  }
  console.log(`Added ${VENUES.length} demo venues with ${DAYS} days of slots`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await seed();
  await prisma.$disconnect();
}
