import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { cache } from '../lib/cache';
import { refreshData, useApi } from '../lib/hooks';
import { mockApi, type Reply } from './mock-api';

afterEach(() => vi.useRealTimers());

it('shows the cached copy first, then the latest from the server', async () => {
  cache.set('venue:1', { name: 'Old name' });
  let answer!: (reply: Reply) => void;
  mockApi(() => new Promise((resolve) => (answer = resolve)));
  const { result } = renderHook(() => useApi((signal) => api.venue('1', signal), [], { cacheKey: 'venue:1' }));
  expect(result.current.data).toEqual({ name: 'Old name' });
  await waitFor(() => expect(answer).toBeDefined());
  await act(async () => answer({ data: { name: 'New name' } }));
  expect(result.current.data).toEqual({ name: 'New name' });
  expect(cache.get('venue:1')).toEqual({ name: 'New name' });
});

it('forgets a venue that no longer exists', async () => {
  cache.set('venue:1', { name: 'Gone' });
  mockApi(() => ({ status: 404, data: { error: { code: 'NOT_FOUND', message: 'Venue not found.' } } }));
  const { result } = renderHook(() => useApi((signal) => api.venue('1', signal), [], { cacheKey: 'venue:1' }));
  await waitFor(() => expect(result.current.error?.message).toBe('Venue not found.'));
  expect(cache.get('venue:1')).toBeUndefined();
});

it('only saves requests that ask to be cached', async () => {
  mockApi(() => ({ data: [{ customerPhone: '9876543210' }] }));
  const { result } = renderHook(() => useApi(api.myBookings, []));
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(JSON.stringify(localStorage)).not.toContain('9876543210');
});

it('expires, clears when data changes, and survives damaged storage', () => {
  vi.useFakeTimers();
  cache.set('a', 1);
  vi.advanceTimersByTime(9 * 60 * 1000);
  expect(cache.get('a')).toBe(1);
  vi.advanceTimersByTime(60 * 1000);
  expect(cache.get('a')).toBeUndefined();

  cache.set('b', 2);
  refreshData();
  expect(cache.get('b')).toBeUndefined();

  localStorage.setItem('cache-v1', '{broken');
  expect(cache.get('b')).toBeUndefined();
});
