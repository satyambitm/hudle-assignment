import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { NextSlots } from '../components/NextSlots';
import { Photo } from '../components/Photo';
import { Button, EmptyState, ErrorMessage } from '../components/ui';
import { VenueCard, VenueGridSkeleton } from '../components/VenueCard';
import { api } from '../lib/api';
import { venuesKey } from '../lib/cache';
import { useApi } from '../lib/hooks';
import { HERO_PHOTO, sportPhoto } from '../lib/photos';

export function VenuesPage() {
  // Filters live in the URL so results can be shared and the back button works.
  const [params, setParams] = useSearchParams();
  const sport = params.get('sport') ?? '';
  const city = params.get('city') ?? '';
  const sort = params.get('sort') ?? '';
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);

  const setFilter = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const clearFilters = () => setParams({}, { replace: true });

  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => setFilter('q', search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = useApi(api.filters, [], { cacheKey: 'filters' });
  const venues = useApi((signal) => api.venues({ q, sport, city, sort }, signal), [q, sport, city, sort], {
    cacheKey: q ? undefined : venuesKey({ sport, city, sort }), // free-text searches aren't worth keeping
    keepPrevious: true,
  });

  return (
    <div className="container home">
      <title>Find a venue | Courtside</title>
      <section className="hero">
        <Photo id={HERO_PHOTO} sport="Badminton" sizes="100vw" eager />
        <div className="hero-text">
          <h1>
            <span>Find a court.</span> <span>Get a game.</span>
          </h1>
          <p>See what’s open near you and book it in under a minute.</p>
        </div>
        <form
          className="search-bar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setFilter('q', search.trim());
            document.getElementById('venues')?.scrollIntoView();
          }}
        >
          <label>
            <span>Venue or area</span>
            <input
              type="search"
              placeholder="Try Koramangala"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            <span>City</span>
            <select value={city} onChange={(e) => setFilter('city', e.target.value)}>
              <option value="">Anywhere</option>
              {filters.data?.cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <Button type="submit">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            Search
          </Button>
        </form>
      </section>

      <section aria-labelledby="sports-title">
        <h2 id="sports-title">Pick your sport</h2>
        <div className="sport-rail">
          {filters.data?.sports.map((s) => (
            <button
              key={s}
              type="button"
              className="sport-tile"
              aria-pressed={s === sport}
              onClick={() => setFilter('sport', s === sport ? '' : s)}
            >
              <Photo id={sportPhoto(s)} sport={s} sizes="200px" />
              <span>{s}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="venues" aria-labelledby="venues-title">
        <div className="title-row">
          <h2 id="venues-title">
            {sport || 'All'} venues{city && ` in ${city}`}
          </h2>
          <div className="title-tools">
            {(sport || city || q) && (
              <Button variant="quiet" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
            <select aria-label="Sort by" value={sort} onChange={(e) => setFilter('sort', e.target.value)}>
              <option value="">Name, A to Z</option>
              <option value="price_asc">Price, low to high</option>
              <option value="price_desc">Price, high to low</option>
            </select>
          </div>
        </div>
        {venues.error ? (
          <ErrorMessage error={venues.error} onRetry={venues.reload} />
        ) : !venues.data ? (
          <VenueGridSkeleton />
        ) : venues.data.length === 0 ? (
          <EmptyState title="No venues match">
            <p>Try a different search, or clear the filters.</p>
            <Button variant="secondary" onClick={clearFilters}>
              Show all venues
            </Button>
          </EmptyState>
        ) : (
          <ul className="venue-grid" aria-busy={venues.isStale}>
            {venues.data.map((venue) => (
              <li key={venue.id}>
                <VenueCard venue={venue} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <NextSlots />
    </div>
  );
}
