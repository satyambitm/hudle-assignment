import { useState } from 'react';
import { CancelDialog } from '../../components/BookingCard';
import { Button, EmptyState, ErrorMessage, Loading } from '../../components/ui';
import { adminApi } from '../../lib/api';
import { formatDay, formatPrice, formatTimeRange } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import type { Booking } from '../../types';

const NO_FILTERS = { venueId: '', date: '', status: '', q: '' };

export function AdminBookingsPage() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const venues = useApi(adminApi.venues, []);
  const bookings = useApi((signal) => adminApi.bookings({ ...filters, page }, signal), [filters, page], {
    keepPrevious: true,
  });
  const change = (patch: Partial<typeof filters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };

  return (
    <>
      <div className="title-row">
        <h1>Bookings</h1>
        {bookings.data && <p className="muted">{bookings.data.total} found</p>}
      </div>
      <div className="filters admin-filters">
        <input
          type="search"
          aria-label="Search bookings"
          placeholder="Name, phone, email or reference"
          value={filters.q}
          onChange={(e) => change({ q: e.target.value })}
        />
        <select aria-label="Venue" value={filters.venueId} onChange={(e) => change({ venueId: e.target.value })}>
          <option value="">All venues</option>
          {venues.data?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <select aria-label="Status" value={filters.status} onChange={(e) => change({ status: e.target.value })}>
          <option value="">Any status</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input type="date" aria-label="Slot date" value={filters.date} onChange={(e) => change({ date: e.target.value })} />
      </div>

      {bookings.error ? (
        <ErrorMessage error={bookings.error} onRetry={bookings.reload} />
      ) : !bookings.data ? (
        <Loading label="Loading bookings" />
      ) : bookings.data.bookings.length === 0 ? (
        <EmptyState title="No bookings found">
          {Object.values(filters).some(Boolean) && (
            <Button variant="secondary" onClick={() => change(NO_FILTERS)}>
              Clear filters
            </Button>
          )}
        </EmptyState>
      ) : (
        <>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Slot</th>
                <th scope="col">Venue</th>
                <th scope="col">Customer</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {bookings.data.bookings.map((b) => (
                <tr key={b.id}>
                  <td data-label="Slot">
                    <strong>{formatDay(b.startsAt)}</strong>
                    <div className="muted">{formatTimeRange(b.startsAt, b.endsAt)}</div>
                  </td>
                  <td data-label="Venue">
                    {b.venueName}
                    <div className="muted ref">{b.reference}</div>
                  </td>
                  <td data-label="Customer">
                    {b.customerName}
                    <div className="muted">
                      <a href={`tel:+91${b.customerPhone}`}>{b.customerPhone}</a>
                    </div>
                    <div className="muted">{b.customerEmail}</div>
                  </td>
                  <td data-label="Amount">{formatPrice(b.amount)}</td>
                  <td data-label="Status">
                    <span className={`status ${b.status}`}>{b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</span>
                  </td>
                  <td className="table-action">
                    {b.canCancel && (
                      <Button
                        variant="quiet"
                        aria-label={`Cancel booking ${b.reference}`}
                        onClick={() => setCancelling(b)}
                      >
                        Cancel
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {bookings.data.pageCount > 1 && (
            <nav className="pager" aria-label="Pages">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span>
                Page {page} of {bookings.data.pageCount}
              </span>
              <Button variant="secondary" disabled={page >= bookings.data.pageCount} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </nav>
          )}
        </>
      )}
      {cancelling && (
        <CancelDialog
          booking={cancelling}
          onCancel={(b) => adminApi.cancelBooking(b.id)}
          onClose={() => setCancelling(null)}
        />
      )}
    </>
  );
}
