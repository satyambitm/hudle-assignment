import { useState } from 'react';
import { Link } from 'react-router';
import { useCustomer } from '../lib/account';
import { api, ApiError } from '../lib/api';
import { downloadCalendarEvent } from '../lib/calendar';
import { formatDay, formatPrice, formatTimeRange } from '../lib/format';
import { refreshData, useAction } from '../lib/hooks';
import type { Customer, Slot, Venue } from '../types';
import { AccountForm } from './AccountForm';
import { Button, Field, Modal } from './ui';

interface Props {
  venue: Venue;
  slot: Slot;
  onClose: () => void;
}

/** Asks for an account first if needed, keeping the chosen slot. */
export function BookingDialog(props: Props) {
  const customer = useCustomer();
  if (customer) return <BookingForm key={customer.email} {...props} customer={customer} />;
  return (
    <Modal title="Sign in to book" onClose={props.onClose}>
      <Summary {...props} />
      <AccountForm />
    </Modal>
  );
}

function Summary({ venue, slot }: Pick<Props, 'venue' | 'slot'>) {
  return (
    <dl className="summary">
      <div>
        <dt>Venue</dt>
        <dd>{venue.name}</dd>
      </div>
      <div>
        <dt>When</dt>
        <dd>
          {formatDay(slot.startsAt)}, {formatTimeRange(slot.startsAt, slot.endsAt)}
        </dd>
      </div>
      <div>
        <dt>Pay at venue</dt>
        <dd>{formatPrice(slot.price)}</dd>
      </div>
    </dl>
  );
}

function BookingForm({ venue, slot, onClose, customer }: Props & { customer: Customer }) {
  const [details, setDetails] = useState(customer);
  const booking = useAction(() => api.book(slot.id, details), {
    // Success or conflict, the slots on the page behind are now out of date.
    onSettled: refreshData,
  });

  const summary = <Summary venue={venue} slot={slot} />;
  const booked = booking.data;
  if (booked) {
    return (
      <Modal title="You’re booked" onClose={onClose}>
        <p className="reference" role="status">
          Booking reference <strong>{booked.reference}</strong>
        </p>
        {summary}
        <p className="field-hint">
          It’s saved to your account, so you can see or cancel it from any device.
        </p>
        <div className="actions">
          <Link className="button primary" to="/bookings">
            View my bookings
          </Link>
          <Button variant="secondary" onClick={() => downloadCalendarEvent(booked)}>
            Add to calendar
          </Button>
        </div>
      </Modal>
    );
  }

  const error = booking.error instanceof ApiError ? booking.error : null;
  const slotGone = error?.status === 409 || error?.status === 404;
  const input = (key: keyof Customer) => ({
    value: details[key],
    required: true,
    onChange: (e: { target: { value: string } }) => setDetails({ ...details, [key]: e.target.value }),
  });

  return (
    <Modal title="Confirm your slot" onClose={onClose}>
      {summary}
      {slotGone ? (
        <>
          <div className="notice error" role="alert">
            <p>{error.message}</p>
          </div>
          <div className="actions">
            <Button onClick={onClose}>See other slots</Button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            booking.run();
          }}
        >
          <Field label="Full name" error={error?.fields.name}>
            {(p) => <input {...p} {...input('name')} autoComplete="name" maxLength={100} />}
          </Field>
          <Field label="Mobile number" error={error?.fields.phone}>
            {(p) => <input {...p} {...input('phone')} type="tel" autoComplete="tel" placeholder="98765 43210" />}
          </Field>
          <Field label="Email" error={error?.fields.email}>
            {(p) => <input {...p} {...input('email')} type="email" autoComplete="email" />}
          </Field>
          {booking.error && !Object.keys(error?.fields ?? {}).length && (
            <div className="notice error" role="alert">
              <p>{booking.error.message}</p>
            </div>
          )}
          <div className="actions">
            <Button type="submit" busy={booking.busy}>
              {booking.busy ? 'Booking…' : 'Book slot'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
