import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, it, vi } from 'vitest';
import { Layout } from '../components/Layout';
import { mockApi } from './mock-api';

it('navigates between pages in browsers where scrollTo returns a promise', async () => {
  vi.stubGlobal('scrollTo', () => Promise.resolve());
  mockApi(() => ({ data: [] }));
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<p>Venue list</p>} />
          <Route path="bookings" element={<p>Booking list</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('link', { name: 'My bookings' }));
  expect(screen.getByText('Booking list')).toBeInTheDocument();
});
