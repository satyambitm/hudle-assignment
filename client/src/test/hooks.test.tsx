import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { api } from '../lib/api';
import { refreshData, useApi } from '../lib/hooks';
import { mockApi, type Reply } from './mock-api';

it('ignores a slow answer to an earlier request', async () => {
  const answers = new Map<string, (reply: Reply) => void>();
  mockApi((request) => new Promise((resolve) => answers.set(request.url!, resolve)));
  const { result, rerender } = renderHook(({ id }) => useApi((signal) => api.venue(id, signal), [id]), {
    initialProps: { id: '1' },
  });
  await waitFor(() => expect(answers.has('/venues/1')).toBe(true));
  rerender({ id: '2' });
  await waitFor(() => expect(answers.has('/venues/2')).toBe(true));
  await act(async () => answers.get('/venues/2')!({ data: { name: 'Second' } }));
  await act(async () => answers.get('/venues/1')!({ data: { name: 'First' } }));
  expect(result.current.data).toEqual({ name: 'Second' });
});

it('reloads after data changes', async () => {
  let count = 0;
  mockApi(() => ({ data: [++count] }));
  const { result } = renderHook(() => useApi(api.myBookings, []));
  await waitFor(() => expect(result.current.data).toEqual([1]));
  act(refreshData);
  await waitFor(() => expect(result.current.data).toEqual([2]));
});

it('retries when the server fails, but not when something is missing', async () => {
  let calls = 0;
  mockApi(() => (++calls === 1 ? { status: 503, data: '' } : { data: [] }));
  const flaky = renderHook(() => useApi(api.myBookings, []));
  await waitFor(() => expect(flaky.result.current.data).toEqual([]), { timeout: 3000 });
  flaky.unmount();

  calls = 0;
  mockApi(() => (calls++, { status: 404, data: { error: { code: 'NOT_FOUND', message: 'Venue not found.' } } }));
  const missing = renderHook(() => useApi((signal) => api.venue('9', signal), []));
  await waitFor(() => expect(missing.result.current.error?.message).toBe('Venue not found.'));
  expect(calls).toBe(1);
});
