import { useState } from 'react';
import { Link } from 'react-router';
import { downloadCalendarEvent } from '../lib/calendar';
import { formatDay, formatPrice, formatTimeRange } from '../lib/format';
import { refreshData, useAction } from '../lib/hooks';
import type { Booking } from '../types';
import { venuePhoto } from '../lib/photos';
import { Photo } from './Photo';
import { Button, Modal } from './ui';

export function BookingCard({
  booking,
  onCancel,
}: {
  booking: Booking;
  onCancel: (booking: Booking) => Promise<unknown>;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <article className={`booking ${booking.canCancel ? '' : 'is-past'}`}>
      <header>
        <span>{booking.canCancel ? 'Confirmed' : booking.status === 'cancelled' ? 'Cancelled' : 'Played'}</span>
        <span className="ref">Ref {booking.reference}</span>
      </header>
      <div className="booking-body">
        <div className="booking-photo">
          <Photo id={venuePhoto(booking.sport, booking.venueId)} sport={booking.sport} sizes="200px" />
        </div>
        <div>
          <h3>
            <Link to={`/venues/${booking.venueId}`}>{booking.venueName}</Link>
          </h3>
          <p className="booking-when">
            {formatDay(booking.startsAt)}, {formatTimeRange(booking.startsAt, booking.endsAt)}
          </p>
          <p className="muted">
            {booking.sport}, {booking.area}, {booking.city}
          </p>
          <p>
            <strong>{formatPrice(booking.amount)}</strong>
            {booking.canCancel && ' to pay at the venue'}
          </p>
        </div>
        {booking.canCancel && (
          <div className="booking-actions">
            <Button variant="secondary" onClick={() => downloadCalendarEvent(booking)}>
              Add to calendar
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(true)}>
              Cancel booking
            </Button>
          </div>
        )}
      </div>
      {confirming && (
        <CancelDialog booking={booking} onCancel={onCancel} onClose={() => setConfirming(false)} />
      )}
    </article>
  );
}

export function CancelDialog({
  booking,
  onCancel,
  onClose,
}: {
  booking: Booking;
  onCancel: (booking: Booking) => Promise<unknown>;
  onClose: () => void;
}) {
  const cancel = useAction(() => onCancel(booking), { onSuccess: onClose, onSettled: refreshData });
  return (
    <Modal title="Cancel this booking?" onClose={onClose}>
      <p>
        {booking.venueName}, {formatDay(booking.startsAt)},{' '}
        {formatTimeRange(booking.startsAt, booking.endsAt)}. The slot opens up for others straight away.
      </p>
      {cancel.error && (
        <div className="notice error" role="alert">
          <p>{cancel.error.message}</p>
        </div>
      )}
      <div className="actions">
        <Button variant="danger" busy={cancel.busy} onClick={() => cancel.run()}>
          {cancel.busy ? 'Cancelling…' : 'Cancel booking'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep it
        </Button>
      </div>
    </Modal>
  );
}
