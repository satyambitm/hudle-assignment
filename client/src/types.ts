export const SPORTS = [
  'Badminton',
  'Basketball',
  'Cricket',
  'Football',
  'Pickleball',
  'Table Tennis',
  'Tennis',
] as const;
export type Sport = (typeof SPORTS)[number];

export interface VenueInput {
  name: string;
  sport: Sport;
  area: string;
  city: string;
  description: string;
  pricePerHour: number;
  isActive: boolean;
}

export interface Venue extends VenueInput {
  id: number;
}

export interface VenueSummary extends Venue {
  nextOpenSlot: string | null;
}

interface BaseSlot {
  id: number;
  startsAt: string;
  endsAt: string;
  price: number;
}

export interface Slot extends BaseSlot {
  isAvailable: boolean;
}

export interface AdminSlot extends BaseSlot {
  isBlocked: boolean;
  bookedBy: string | null;
  bookingReference: string | null;
}

export interface Customer {
  name: string;
  phone: string;
  email: string;
}

export interface Booking {
  id: number;
  reference: string;
  status: 'confirmed' | 'cancelled';
  amount: number;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  startsAt: string;
  endsAt: string;
  canCancel: boolean;
  venueId: number;
  venueName: string;
  sport: Sport;
  area: string;
  city: string;
}
