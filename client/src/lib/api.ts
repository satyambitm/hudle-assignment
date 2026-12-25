import axios from 'axios';
import type { AdminSlot, Booking, Customer, Slot, Sport, Venue, VenueInput, VenueSummary } from '../types';
import { accountToken, saveSession, signOut } from './account';
import { read, write } from './storage';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

/** Every call to the backend goes through this axios instance. */
export const http = axios.create({ baseURL: '/api' });

interface RequestOptions {
  body?: unknown;
  params?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

async function request<T>(
  method: string,
  url: string,
  { body, params = {}, headers, signal }: RequestOptions = {},
): Promise<T> {
  try {
    const { data } = await http.request<T>({
      method,
      url,
      data: body,
      params: Object.fromEntries(Object.entries(params).filter(([, value]) => value)), // skip empty filters
      headers,
      signal,
    });
    // The API only sends JSON. Text means something else answered, such as a proxy's error page.
    if (typeof data === 'string' && data) throw new ApiError(502, 'UNKNOWN', FALLBACK_MESSAGE);
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

function toApiError(err: unknown): unknown {
  if (!axios.isAxiosError(err)) return err;
  if (!err.response) {
    return new ApiError(0, 'NETWORK', 'Can’t reach the server. Check your connection and try again.');
  }
  const error = err.response.data?.error;
  return new ApiError(err.response.status, error?.code ?? 'UNKNOWN', error?.message ?? FALLBACK_MESSAGE, error?.fields);
}

async function customerRequest<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await request<T>(method, path, {
      ...options,
      headers: { Authorization: `Bearer ${accountToken() ?? ''}` },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) signOut(); // the session expired
    throw err;
  }
}

type Session = Parameters<typeof saveSession>[0];

export const api = {
  venues: (params: { q?: string; sport?: string; city?: string; sort?: string }, signal?: AbortSignal) =>
    request<VenueSummary[]>('GET', '/venues', { params, signal }),
  filters: (signal?: AbortSignal) =>
    request<{ sports: Sport[]; cities: string[] }>('GET', '/venues/filters', { signal }),
  venue: (id: string, signal?: AbortSignal) => request<Venue>('GET', `/venues/${id}`, { signal }),
  slots: (venueId: string, date: string, signal?: AbortSignal) =>
    request<Slot[]>('GET', `/venues/${venueId}/slots`, { params: { date }, signal }),
  signUp: async (details: Customer & { password: string }) =>
    saveSession(await request<Session>('POST', '/auth/signup', { body: details })),
  signIn: async ({ email, password }: { email: string; password: string }) =>
    saveSession(await request<Session>('POST', '/auth/login', { body: { email, password } })),
  book: (slotId: number, contact: Customer) =>
    customerRequest<Booking>('POST', '/bookings', { body: { slotId, ...contact } }),
  myBookings: (signal?: AbortSignal) => customerRequest<Booking[]>('GET', '/bookings', { signal }),
  cancelBooking: (reference: string) =>
    customerRequest<Booking>('POST', `/bookings/${encodeURIComponent(reference)}/cancel`),
};

const ADMIN_KEY = 'adminToken';
export const isAdminSignedIn = () => read(ADMIN_KEY) !== null;
export const signOutAdmin = () => write(ADMIN_KEY, null);

async function adminRequest<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await request<T>(method, `/admin${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${read(ADMIN_KEY) ?? ''}` },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      signOutAdmin();
      window.dispatchEvent(new Event('admin-signed-out'));
    }
    throw err;
  }
}

export interface NewSlots {
  fromDate: string;
  toDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export const adminApi = {
  signIn: async (password: string) => {
    const { token } = await request<{ token: string }>('POST', '/admin/login', { body: { password } });
    write(ADMIN_KEY, token);
  },
  venues: (signal?: AbortSignal) => adminRequest<VenueSummary[]>('GET', '/venues', { signal }),
  venue: (id: string, signal?: AbortSignal) => adminRequest<Venue>('GET', `/venues/${id}`, { signal }),
  saveVenue: (id: number | undefined, input: VenueInput) =>
    id === undefined
      ? adminRequest<Venue>('POST', '/venues', { body: input })
      : adminRequest<Venue>('PUT', `/venues/${id}`, { body: input }),
  slots: (venueId: number, date: string, signal?: AbortSignal) =>
    adminRequest<AdminSlot[]>('GET', `/venues/${venueId}/slots`, { params: { date }, signal }),
  addSlots: (venueId: number, input: NewSlots) =>
    adminRequest<{ created: number; skipped: number }>('POST', `/venues/${venueId}/slots`, { body: input }),
  setBlocked: (slotId: number, isBlocked: boolean) =>
    adminRequest<void>('PATCH', `/slots/${slotId}`, { body: { isBlocked } }),
  deleteSlot: (slotId: number) => adminRequest<void>('DELETE', `/slots/${slotId}`),
  bookings: (
    params: { venueId?: string; date?: string; status?: string; q?: string; page?: number },
    signal?: AbortSignal,
  ) =>
    adminRequest<{ bookings: Booking[]; total: number; page: number; pageCount: number }>(
      'GET',
      '/bookings',
      { params, signal },
    ),
  cancelBooking: (id: number) => adminRequest<Booking>('POST', `/bookings/${id}/cancel`),
};
