import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { BookingDialog } from '../components/BookingDialog';
import { DateStrip } from '../components/DateStrip';
import { Photo } from '../components/Photo';
import { SlotGrid } from '../components/SlotGrid';
import { Button, EmptyState, ErrorMessage, Loading } from '../components/ui';
import { VenueCard } from '../components/VenueCard';
import { api, ApiError } from '../lib/api';
import { venuesKey } from '../lib/cache';
import { formatDay, formatPrice, formatTimeRange, isDate, today } from '../lib/format';
import { useApi } from '../lib/hooks';
import { venuePhoto } from '../lib/photos';
import type { Slot, Venue, VenueSummary } from '../types';

export function VenuePage() {
  const id = useParams().id!;
  const [params, setParams] = useSearchParams();
  const requested = params.get('date');
  const date = isDate(requested) && requested >= today() ? requested : today();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [booking, setBooking] = useState<Slot | null>(null); // the slot in the open dialog

  // Venue cards pass along what they already know, so the page opens instantly.
  const known = (useLocation().state as { venue?: VenueSummary } | null)?.venue;
  const venue = useApi<Venue>((signal) => api.venue(id, signal), [id], {
    cacheKey: `venue:${id}`,
    initial: String(known?.id) === id ? known : undefined,
  });
  const slots = useApi((signal) => api.slots(id, date, signal), [id, date], {
    enabled: venue.data !== undefined,
    refreshEvery: 30_000, // pick up slots other people book while this page is open
  });
  // Looked up from fresh data, so a slot that gets taken stops being selected.
  const selected = slots.data?.find((s) => s.id === selectedId && s.isAvailable);

  if (venue.error) {
    const missing = venue.error instanceof ApiError && [400, 404].includes(venue.error.status);
    return (
      <div className="container page">
        {missing ? (
          <EmptyState title="This venue isn’t available">
            <p>It may have been removed.</p>
            <Link className="button primary" to="/">
              Browse venues
            </Link>
          </EmptyState>
        ) : (
          <ErrorMessage error={venue.error} onRetry={venue.reload} />
        )}
      </div>
    );
  }

  if (!venue.data) {
    return (
      <div className="container page">
        <Loading label="Loading venue" />
      </div>
    );
  }

  const { name, sport, area, city, description, pricePerHour } = venue.data;
  const openCount = slots.data?.filter((s) => s.isAvailable).length;
  return (
    <div className="container venue-page">
      <title>{`${name} | Courtside`}</title>
      <Link to="/" className="back-link">
        ← All venues
      </Link>
      <div className="venue-photo" style={{ viewTransitionName: `venue-${venue.data.id}` }}>
        <Photo id={venuePhoto(sport, venue.data.id)} sport={sport} sizes="(max-width: 1240px) 100vw, 1200px" eager />
      </div>
      <div className="venue-columns">
        <div className="venue-main">
          <h1>{name}</h1>
          <p className="venue-place">
            {sport} in {area}, {city}
          </p>
          {description && <p className="venue-description">{description}</p>}

          <section aria-labelledby="slots-title">
            <div className="slots-heading">
              <h2 id="slots-title">Choose a slot</h2>
              {openCount !== undefined && slots.data!.length > 0 && (
                <p className="open-count">{openCount === 1 ? '1 slot open' : `${openCount} slots open`}</p>
              )}
            </div>
            <DateStrip
              value={date}
              onChange={(d) => {
                setSelectedId(null);
                setParams({ date: d }, { replace: true });
              }}
            />
            {slots.error ? (
              <ErrorMessage error={slots.error} onRetry={slots.reload} />
            ) : !slots.data ? (
              <div role="status">
                <span className="visually-hidden">Loading slots…</span>
                <div className="slots" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton skeleton-slot" />)}
                </div>
              </div>
            ) : slots.data.length === 0 ? (
              <EmptyState title="No slots on this date">
                <p>Try another day.</p>
              </EmptyState>
            ) : (
              <SlotGrid slots={slots.data} selectedId={selected?.id} onSelect={(slot) => setSelectedId(slot.id)} />
            )}
          </section>
        </div>

        <aside className={`booking-panel ${selected ? 'has-slot' : ''}`} aria-label="Your booking">
          <p className="panel-price">
            <strong>{formatPrice(selected?.price ?? pricePerHour)}</strong> {selected ? 'to pay at the venue' : '/ hour'}
          </p>
          <p className="panel-slot" aria-live="polite">
            {selected
              ? `${formatDay(selected.startsAt)}, ${formatTimeRange(selected.startsAt, selected.endsAt)}`
              : 'Pick a date and time to continue.'}
          </p>
          <Button disabled={!selected} onClick={() => setBooking(selected ?? null)}>
            Continue
          </Button>
          <p className="panel-note">Free to cancel any time before your slot starts.</p>
        </aside>
      </div>
      <MoreVenues city={city} exceptId={venue.data.id} />
      {booking && <BookingDialog venue={venue.data} slot={booking} onClose={() => setBooking(null)} />}
    </div>
  );
}

function MoreVenues({ city, exceptId }: { city: string; exceptId: number }) {
  const { data } = useApi((signal) => api.venues({ city }, signal), [city], {
    cacheKey: venuesKey({ city }),
  });
  const others = data?.filter((v) => v.id !== exceptId).slice(0, 3) ?? [];
  if (!others.length) return null;
  return (
    <section className="more-venues" aria-labelledby="more-title">
      <h2 id="more-title">More in {city}</h2>
      <ul className="venue-grid">
        {others.map((v) => (
          <li key={v.id}>
            <VenueCard venue={v} />
          </li>
        ))}
      </ul>
    </section>
  );
}
