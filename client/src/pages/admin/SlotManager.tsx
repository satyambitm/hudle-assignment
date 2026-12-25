import { useState } from 'react';
import { Button, ErrorMessage, Field, Loading } from '../../components/ui';
import { DateStrip } from '../../components/DateStrip';
import { adminApi, ApiError } from '../../lib/api';
import { addDays, formatPrice, formatTimeRange, today } from '../../lib/format';
import { refreshData, useAction, useApi } from '../../lib/hooks';
import type { AdminSlot } from '../../types';

export function SlotManager({ venueId }: { venueId: number }) {
  const [date, setDate] = useState(today);
  const slots = useApi((signal) => adminApi.slots(venueId, date, signal), [venueId, date]);

  return (
    <section>
      <h2>Slots</h2>
      <DateStrip value={date} onChange={setDate} />
      {slots.error ? (
        <ErrorMessage error={slots.error} onRetry={slots.reload} />
      ) : !slots.data ? (
        <Loading label="Loading slots" />
      ) : slots.data.length === 0 ? (
        <p className="muted no-slots">No slots on this date. Add some below.</p>
      ) : (
        <ul className="rows slot-rows">
          {slots.data.map((slot) => <SlotRow key={slot.id} slot={slot} />)}
        </ul>
      )}
      <AddSlots key={date} venueId={venueId} date={date} />
    </section>
  );
}

function SlotRow({ slot }: { slot: AdminSlot }) {
  const change = useAction(
    (action: 'block' | 'unblock' | 'delete') =>
      action === 'delete' ? adminApi.deleteSlot(slot.id) : adminApi.setBlocked(slot.id, action === 'block'),
    { onSettled: refreshData },
  );
  const time = formatTimeRange(slot.startsAt, slot.endsAt);
  const started = Date.parse(slot.startsAt) <= Date.now();
  const status = slot.bookedBy ? 'Booked' : started ? 'Past' : slot.isBlocked ? 'Blocked' : 'Open';

  return (
    <li className="row">
      <div>
        <strong>{time}</strong>
        <p className="muted">
          <span className={`status ${status.toLowerCase()}`}>{status}</span>{' '}
          {slot.bookedBy ? `${slot.bookedBy} · ${slot.bookingReference}` : formatPrice(slot.price)}
        </p>
        {change.error && (
          <p className="field-error" role="alert">
            {change.error.message}
          </p>
        )}
      </div>
      {!slot.bookedBy && !started && (
        <div className="row-actions">
          <Button
            variant="quiet"
            busy={change.busy}
            aria-label={`${slot.isBlocked ? 'Unblock' : 'Block'} ${time}`}
            onClick={() => change.run(slot.isBlocked ? 'unblock' : 'block')}
          >
            {slot.isBlocked ? 'Unblock' : 'Block'}
          </Button>
          <Button
            variant="quiet"
            busy={change.busy}
            aria-label={`Delete ${time}`}
            onClick={() => change.run('delete')}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

function AddSlots({ venueId, date }: { venueId: number; date: string }) {
  const [form, setForm] = useState({
    fromDate: date,
    toDate: date,
    startTime: '06:00',
    endTime: '22:00',
    durationMinutes: 60,
  });
  const add = useAction(() => adminApi.addSlots(venueId, form), { onSuccess: refreshData });
  const fields = add.error instanceof ApiError ? add.error.fields : {};
  const change = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });

  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        add.run();
      }}
    >
      <h3>Add slots</h3>
      <div className="field-pair">
        <Field label="From date" error={fields.fromDate}>
          {(p) => (
            <input
              {...p}
              type="date"
              required
              min={today()}
              value={form.fromDate}
              onChange={(e) =>
                change({
                  fromDate: e.target.value,
                  toDate: e.target.value > form.toDate ? e.target.value : form.toDate,
                })
              }
            />
          )}
        </Field>
        <Field label="To date" error={fields.toDate}>
          {(p) => (
            <input
              {...p}
              type="date"
              required
              min={form.fromDate}
              max={form.fromDate ? addDays(form.fromDate, 60) : undefined}
              value={form.toDate}
              onChange={(e) => change({ toDate: e.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="field-triple">
        <Field label="Opens" error={fields.startTime}>
          {(p) => (
            <input {...p} type="time" required value={form.startTime} onChange={(e) => change({ startTime: e.target.value })} />
          )}
        </Field>
        <Field label="Closes" error={fields.endTime}>
          {(p) => (
            <input {...p} type="time" required value={form.endTime} onChange={(e) => change({ endTime: e.target.value })} />
          )}
        </Field>
        <Field label="Slot length">
          {(p) => (
            <select {...p} value={form.durationMinutes} onChange={(e) => change({ durationMinutes: Number(e.target.value) })}>
              {[30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {add.error && !Object.keys(fields).length && <ErrorMessage error={add.error} />}
      <div className="actions">
        <Button type="submit" busy={add.busy}>
          Add slots
        </Button>
        {add.data && (
          <span className="saved" role="status">
            {add.data.created} added
            {add.data.skipped > 0 && `, ${add.data.skipped} skipped (past or overlapping)`}
          </span>
        )}
      </div>
    </form>
  );
}
