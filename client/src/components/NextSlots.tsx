import { Link } from 'react-router';
import { api } from '../lib/api';
import { venuesKey } from '../lib/cache';
import { dateOf, formatDay, formatPrice, formatTime } from '../lib/format';
import { useApi } from '../lib/hooks';

/** The soonest open slot at each venue, like a departures board. */
export function NextSlots() {
  const { data } = useApi((signal) => api.venues({}, signal), [], { cacheKey: venuesKey() });
  const soonest = (data ?? [])
    .flatMap((v) => (v.nextOpenSlot ? [{ ...v, nextOpenSlot: v.nextOpenSlot }] : []))
    .sort((a, b) => a.nextOpenSlot.localeCompare(b.nextOpenSlot))
    .slice(0, 5);
  if (!soonest.length) return null;

  return (
    <section className="board" aria-labelledby="board-title">
      <h2 id="board-title">Next open slots</h2>
      <ul>
        {soonest.map((v) => (
          <li key={v.id}>
            <Link to={`/venues/${v.id}?date=${dateOf(v.nextOpenSlot)}`}>
              <strong className="board-time">{formatTime(v.nextOpenSlot)}</strong>
              <span className="board-day">{formatDay(v.nextOpenSlot)}</span>
              <span className="board-venue">
                <strong>{v.name}</strong>
                <span>
                  {v.sport}, {v.city}
                </span>
              </span>
              <span className="board-price">{formatPrice(v.pricePerHour)} / hr</span>
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12h16M13 5l7 7-7 7" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
