import { Link } from 'react-router';
import { dateOf, formatDay, formatPrice, formatTime } from '../lib/format';
import { venuePhoto } from '../lib/photos';
import type { VenueSummary } from '../types';
import { Photo } from './Photo';

export function VenueCard({ venue }: { venue: VenueSummary }) {
  // Open on the first day that has a slot, not on an empty today.
  const date = venue.nextOpenSlot ? `?date=${dateOf(venue.nextOpenSlot)}` : '';
  return (
    <Link to={`/venues/${venue.id}${date}`} state={{ venue }} className="venue-card" viewTransition>
      {/* The venue page's photo has the same name, so the browser animates one into the other. */}
      <div className="venue-card-photo" style={{ viewTransitionName: `venue-${venue.id}` }}>
        <Photo
          id={venuePhoto(venue.sport, venue.id)}
          sport={venue.sport}
          sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 400px"
        />
        <span className="photo-tag">
          {venue.nextOpenSlot
            ? `Next: ${formatDay(venue.nextOpenSlot)}, ${formatTime(venue.nextOpenSlot)}`
            : 'Fully booked'}
        </span>
      </div>
      <div className="venue-card-text">
        <h3>{venue.name}</h3>
        <p className="price">
          <strong>{formatPrice(venue.pricePerHour)}</strong> / hr
        </p>
        <p className="muted">
          {venue.sport} in {venue.area}, {venue.city}
        </p>
      </div>
    </Link>
  );
}

export function VenueGridSkeleton() {
  return (
    <div role="status">
      <span className="visually-hidden">Loading venues…</span>
      <div className="venue-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <div className="venue-card-photo skeleton" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
          </div>
        ))}
      </div>
    </div>
  );
}
