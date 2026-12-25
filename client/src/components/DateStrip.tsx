import { useEffect, useRef } from 'react';
import { addDays, today } from '../lib/format';

const DAYS = 14;
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });
const full = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' });

/** Two weeks of one-tap dates, plus a native picker for anything further out. */
export function DateStrip({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const selected = useRef<HTMLButtonElement>(null);
  const start = today();
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(start, i));

  useEffect(() => {
    const button = selected.current;
    const strip = button?.parentElement;
    if (button && strip) strip.scrollLeft = button.offsetLeft - strip.clientWidth / 2 + button.offsetWidth / 2;
  }, [value]);

  return (
    <div className="date-picker">
      <div className="date-strip" role="group" aria-label="Choose a date">
        {dates.map((date) => {
          const d = new Date(date);
          return (
            <button
              key={date}
              ref={date === value ? selected : undefined}
              type="button"
              className="date"
              aria-pressed={date === value}
              aria-label={full.format(d)}
              onClick={() => onChange(date)}
            >
              <span>{date === start ? 'Today' : weekday.format(d)}</span>
              <strong>{d.getUTCDate()}</strong>
              <span>{month.format(d)}</span>
            </button>
          );
        })}
      </div>
      <label className="other-date">
        <span>Pick another date</span>
        <input
          type="date"
          value={value}
          min={start}
          onChange={(e) => e.target.value >= start && onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
