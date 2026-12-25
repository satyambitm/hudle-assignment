import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it } from 'vitest';
import { saveSession } from '../lib/account';
import { VenuePage } from '../pages/VenuePage';
import { mockApi, type Reply } from './mock-api';

const venue = {
  id: 1, name: 'Smash Point', sport: 'Badminton', area: 'Koramangala', city: 'Bengaluru',
  description: '', pricePerHour: 500, isActive: true,
};
const slots = [
  { id: 10, startsAt: '2099-01-01T12:30:00Z', endsAt: '2099-01-01T13:30:00Z', price: 500, isAvailable: true },
  { id: 11, startsAt: '2099-01-01T13:30:00Z', endsAt: '2099-01-01T14:30:00Z', price: 500, isAvailable: false },
];
const json = (data: unknown, status = 200): Reply => ({ data, status });
const customer = { name: 'Asha Rao', phone: '9876543210', email: 'asha@example.com' };
let bookingResponse: () => Reply;
let bookingToken: unknown;

beforeEach(() => {
  saveSession({ token: 'saved-token', customer });
  mockApi(({ url, method, headers }) => {
    if (url?.startsWith('/auth/')) return json({ token: 'new-token', customer });
    if (method === 'post') {
      bookingToken = headers.Authorization;
      return bookingResponse();
    }
    if (url === '/venues') return json([]);
    return json(url === '/venues/1/slots' ? slots : venue);
  });
  render(
    <MemoryRouter initialEntries={['/venues/1?date=2099-01-01']}>
      <Routes>
        <Route path="/venues/:id" element={<VenuePage />} />
      </Routes>
    </MemoryRouter>,
  );
});

async function chooseSlot() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /^6:00.*₹500/ }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  return user;
}

async function submitBooking() {
  const user = await chooseSlot();
  await user.click(screen.getByRole('button', { name: 'Book slot' }));
}

it('shows slots in Indian time and disables unavailable ones', async () => {
  expect(await screen.findByRole('button', { name: /^6:00/ })).toBeEnabled();
  expect(screen.getByRole('button', { name: /unavailable/ })).toBeDisabled();
});

it('fills in the account’s details', async () => {
  await chooseSlot();
  expect(screen.getByLabelText('Full name')).toHaveValue('Asha Rao');
  expect(screen.getByLabelText('Mobile number')).toHaveValue('9876543210');
});

it('asks for an account first, then carries on with the same slot', async () => {
  bookingResponse = () => json({ reference: 'ABCD2345' }, 201);
  act(() => saveSession(null));
  const user = await chooseSlot();
  expect(screen.queryByRole('button', { name: 'Book slot' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Create an account' }));
  await user.type(screen.getByLabelText('Full name'), 'Asha Rao');
  await user.type(screen.getByLabelText('Mobile number'), '9876543210');
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct horse');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  await user.click(await screen.findByRole('button', { name: 'Book slot' }));
  expect(await screen.findByText('ABCD2345')).toBeInTheDocument();
  expect(bookingToken).toBe('Bearer new-token');
});

it('asks to sign in again when the session has expired', async () => {
  bookingResponse = () => json({ error: { code: 'UNAUTHENTICATED', message: 'Please sign in to continue.' } }, 401);
  await submitBooking();
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
});

it('shows the booking reference after booking', async () => {
  bookingResponse = () => json({ reference: 'ABCD2345' }, 201);
  await submitBooking();
  expect(await screen.findByText('ABCD2345')).toBeInTheDocument();
});

it('offers other slots when someone else got there first', async () => {
  bookingResponse = () => json({ error: { code: 'SLOT_UNAVAILABLE', message: 'This slot was just taken.' } }, 409);
  await submitBooking();
  expect(await screen.findByRole('alert')).toHaveTextContent('This slot was just taken.');
  expect(screen.getByRole('button', { name: 'See other slots' })).toBeInTheDocument();
});

it('puts validation errors next to the field', async () => {
  bookingResponse = () =>
    json({ error: { code: 'VALIDATION', message: 'x', fields: { phone: 'Enter a 10-digit Indian mobile number.' } } }, 400);
  await submitBooking();
  expect(await screen.findByLabelText('Mobile number')).toHaveAccessibleDescription(/10-digit/);
});
