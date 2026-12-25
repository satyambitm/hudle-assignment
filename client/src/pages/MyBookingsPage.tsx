import { Link, Navigate } from 'react-router';
import { BookingCard } from '../components/BookingCard';
import { EmptyState, ErrorMessage, Loading } from '../components/ui';
import { useCustomer } from '../lib/account';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';

export function MyBookingsPage() {
  const customer = useCustomer();
  if (!customer) return <Navigate to="/sign-in" replace />;
  return (
    <div className="narrow">
      <title>My bookings | Courtside</title>
      <div className="page-title">
        <h1>My bookings</h1>
        <p>Signed in as {customer.email}</p>
      </div>
      {/* The key starts afresh if someone else signs in. */}
      <Bookings key={customer.email} />
    </div>
  );
}

function Bookings() {
  const bookings = useApi(api.myBookings, []);
  const upcoming = bookings.data?.filter((b) => b.canCancel) ?? [];
  const history = bookings.data?.filter((b) => !b.canCancel).reverse() ?? [];
  const cancel = (b: { reference: string }) => api.cancelBooking(b.reference);

  if (bookings.error) return <ErrorMessage error={bookings.error} onRetry={bookings.reload} />;
  if (!bookings.data) return <Loading label="Loading bookings" />;
  return (
    <>
      <section className="booking-section">
        <h2>Upcoming</h2>
        {upcoming.length ? (
          upcoming.map((b) => <BookingCard key={b.id} booking={b} onCancel={cancel} />)
        ) : (
          <EmptyState title="Nothing coming up">
            <Link className="button primary" to="/">
              Find a venue
            </Link>
          </EmptyState>
        )}
      </section>
      {history.length > 0 && (
        <section className="booking-section">
          <h2>Past and cancelled</h2>
          {history.map((b) => <BookingCard key={b.id} booking={b} onCancel={cancel} />)}
        </section>
      )}
    </>
  );
}
