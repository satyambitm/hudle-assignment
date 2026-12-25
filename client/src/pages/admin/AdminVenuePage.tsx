import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, ErrorMessage, Field, Loading } from '../../components/ui';
import { adminApi, ApiError } from '../../lib/api';
import { refreshData, useAction, useApi } from '../../lib/hooks';
import { SPORTS, type Sport, type Venue } from '../../types';
import { SlotManager } from './SlotManager';

export function AdminVenuePage() {
  const { id } = useParams();
  const venue = useApi((signal) => adminApi.venue(id!, signal), [id], { enabled: id !== undefined });

  return (
    <>
      <Link to="/admin/venues" className="back-link">
        ← All venues
      </Link>
      {id === undefined ? (
        <div className="narrow">
          <h1>Add a venue</h1>
          <VenueForm key="new" />
        </div>
      ) : venue.error ? (
        <ErrorMessage error={venue.error} onRetry={venue.reload} />
      ) : !venue.data ? (
        <Loading label="Loading venue" />
      ) : (
        <>
          <h1>{venue.data.name}</h1>
          <div className="admin-venue">
            <SlotManager venueId={venue.data.id} />
            <section>
              <h2>Venue details</h2>
              <VenueForm key={venue.data.id} venue={venue.data} />
            </section>
          </div>
        </>
      )}
    </>
  );
}

function VenueForm({ venue }: { venue?: Venue }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: venue?.name ?? '',
    sport: venue?.sport ?? '',
    area: venue?.area ?? '',
    city: venue?.city ?? '',
    description: venue?.description ?? '',
    pricePerHour: venue ? String(venue.pricePerHour) : '',
    isActive: venue?.isActive ?? true,
  });
  const save = useAction(
    () =>
      adminApi.saveVenue(venue?.id, {
        ...form,
        sport: form.sport as Sport,
        pricePerHour: Number(form.pricePerHour),
      }),
    {
      onSuccess: (saved) => {
        refreshData();
        if (!venue) void navigate(`/admin/venues/${saved.id}`);
      },
    },
  );
  const fields = save.error instanceof ApiError ? save.error.fields : {};
  const change = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch });
    if (save.data) save.reset();
  };

  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <Field label="Venue name" error={fields.name}>
        {(p) => <input {...p} required maxLength={120} value={form.name} onChange={(e) => change({ name: e.target.value })} />}
      </Field>
      <div className="field-pair">
        <Field label="Sport" error={fields.sport}>
          {(p) => (
            <select {...p} required value={form.sport} onChange={(e) => change({ sport: e.target.value as Sport })}>
              <option value="" disabled>
                Choose a sport
              </option>
              {SPORTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
        </Field>
        <Field label="Price per hour (₹)" error={fields.pricePerHour}>
          {(p) => (
            <input
              {...p}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={100000}
              step={1}
              value={form.pricePerHour}
              onChange={(e) => change({ pricePerHour: e.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="field-pair">
        <Field label="Area" error={fields.area}>
          {(p) => <input {...p} required maxLength={160} value={form.area} onChange={(e) => change({ area: e.target.value })} />}
        </Field>
        <Field label="City" error={fields.city}>
          {(p) => <input {...p} required maxLength={80} value={form.city} onChange={(e) => change({ city: e.target.value })} />}
        </Field>
      </div>
      <Field label="Description (optional)" error={fields.description}>
        {(p) => (
          <textarea
            {...p}
            rows={3}
            maxLength={1000}
            value={form.description}
            onChange={(e) => change({ description: e.target.value })}
          />
        )}
      </Field>
      <label className="checkbox">
        <input type="checkbox" checked={form.isActive} onChange={(e) => change({ isActive: e.target.checked })} />
        <span>
          Visible to customers
          <small>Hiding a venue keeps its existing bookings.</small>
        </span>
      </label>
      {save.error && !Object.keys(fields).length && <ErrorMessage error={save.error} />}
      <div className="actions">
        <Button type="submit" busy={save.busy}>
          {venue ? 'Save changes' : 'Add venue'}
        </Button>
        {save.data && (
          <span className="saved" role="status">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
