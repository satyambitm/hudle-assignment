import { formatPrice, formatTime, formatTimeRange, hourOf } from '../lib/format';
import type { Slot } from '../types';

const PERIODS = [
  { name: 'Morning', until: 12 },
  { name: 'Afternoon', until: 17 },
  { name: 'Evening', until: 24 },
];

export function SlotGrid({
  slots,
  selectedId,
  onSelect,
}: {
  slots: Slot[];
  selectedId?: number;
  onSelect: (slot: Slot) => void;
}) {
  let from = 0;
  return PERIODS.map(({ name, until }) => {
    const start = from;
    from = until;
    const group = slots.filter((s) => hourOf(s.startsAt) >= start && hourOf(s.startsAt) < until);
    if (!group.length) return null;
    return (
      <section key={name} className="slot-group" aria-label={name}>
        <h3>{name}</h3>
        <ul className="slots">
          {group.map((slot) => (
            <li key={slot.id}>
              <button
                type="button"
                className="slot"
                aria-pressed={slot.id === selectedId}
                disabled={!slot.isAvailable}
                aria-label={`${formatTimeRange(slot.startsAt, slot.endsAt)}, ${
                  slot.isAvailable ? formatPrice(slot.price) : 'unavailable'
                }`}
                onClick={() => onSelect(slot)}
              >
                <strong>{formatTime(slot.startsAt)}</strong>
                <span className="slot-end">to {formatTime(slot.endsAt)}</span>
                <span className="slot-price">{slot.isAvailable ? formatPrice(slot.price) : 'Booked'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
