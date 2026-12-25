import { Link } from 'react-router';
import { EmptyState, ErrorMessage, Loading } from '../../components/ui';
import { adminApi } from '../../lib/api';
import { formatDay, formatPrice, formatTime } from '../../lib/format';
import { useApi } from '../../lib/hooks';

export function AdminVenuesPage() {
  const venues = useApi(adminApi.venues, []);
  return (
    <>
      <div className="title-row">
        <h1>Venues</h1>
        <Link className="button primary" to="/admin/venues/new">
          Add venue
        </Link>
      </div>
      {venues.error ? (
        <ErrorMessage error={venues.error} onRetry={venues.reload} />
      ) : !venues.data ? (
        <Loading label="Loading venues" />
      ) : venues.data.length === 0 ? (
        <EmptyState title="No venues yet">
          <p>Add your first venue, then open slots for it.</p>
        </EmptyState>
      ) : (
        <ul className="rows">
          {venues.data.map((v) => (
            <li key={v.id} className="row">
              <div>
                <h2>
                  <Link to={`/admin/venues/${v.id}`}>{v.name}</Link>
                  {!v.isActive && <span className="tag">Hidden</span>}
                </h2>
                <p className="muted">
                  {v.sport}, {v.area}, {v.city} · {formatPrice(v.pricePerHour)} / hour
                </p>
                <p className="muted">
                  {v.nextOpenSlot
                    ? `Next open slot: ${formatDay(v.nextOpenSlot)}, ${formatTime(v.nextOpenSlot)}`
                    : 'No open slots'}
                </p>
              </div>
              <Link className="button secondary" to={`/admin/venues/${v.id}`} aria-label={`Manage ${v.name}`}>
                Manage
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
