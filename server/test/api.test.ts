import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { addDays, todayInIndia } from '../src/lib/time.js';

const app = createApp();
const api = request(app);
const tomorrow = addDays(todayInIndia(), 1);
const customer = { name: 'Asha Rao', phone: '+91 98765 43210', email: 'Asha@Example.com' };

let auth: string;
let venueId: number;
let asha: string; // customer tokens
let ravi: string;

const venueBody = {
  name: 'Test Court', sport: 'Badminton', area: 'Indiranagar', city: 'Bengaluru',
  description: '', pricePerHour: 500, isActive: true,
};
const slotsBody = {
  fromDate: tomorrow, toDate: tomorrow, startTime: '18:00', endTime: '21:00', durationMinutes: 60,
};

const admin = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string) =>
  api[method](`/api/admin${path}`).set('Authorization', auth);
const publicSlots = async () =>
  (await api.get(`/api/venues/${venueId}/slots?date=${tomorrow}`).expect(200)).body;
const password = 'correct horse';
const signUp = async (email: string): Promise<string> =>
  (await api.post('/api/auth/signup').send({ ...customer, email, password }).expect(201)).body.token;
const as = (token: string, method: 'get' | 'post', path: string) =>
  api[method](`/api${path}`).set('Authorization', `Bearer ${token}`);
const book = (slotId: number, token = asha, details: object = customer) =>
  as(token, 'post', '/bookings').send({ slotId, ...details });

/** Moves a slot so that it began five minutes ago. */
const startSlot = (id: number) =>
  prisma.slot.update({
    where: { id },
    data: { startsAt: new Date(Date.now() - 5 * 60_000), endsAt: new Date(Date.now() + 55 * 60_000) },
  });

beforeAll(async () => {
  const res = await api.post('/api/admin/login').send({ password: 'test-password' }).expect(200);
  auth = `Bearer ${res.body.token}`;
});

beforeEach(async () => {
  await prisma.$executeRaw`TRUNCATE venues, slots, bookings, customers RESTART IDENTITY`;
  [asha, ravi] = await Promise.all([signUp('asha@example.com'), signUp('ravi@example.com')]);
  venueId = (await admin('post', '/venues').send(venueBody).expect(201)).body.id;
  await admin('post', `/venues/${venueId}/slots`).send(slotsBody).expect(201);
});

afterAll(() => prisma.$disconnect());

describe('venue discovery', () => {
  it('filters venues and hides inactive ones', async () => {
    await admin('post', '/venues').send({ ...venueBody, name: 'Turf', sport: 'Football', area: 'Powai', city: 'Mumbai' });
    await admin('post', '/venues').send({ ...venueBody, name: 'Closed', isActive: false });

    const names = async (query: string) =>
      (await api.get(`/api/venues${query}`).expect(200)).body.map((v: { name: string }) => v.name);
    expect(await names('')).toEqual(['Test Court', 'Turf']);
    expect(await names('?sport=Football')).toEqual(['Turf']);
    expect(await names('?q=indira')).toEqual(['Test Court']);
    expect(await names('?q=%25')).toEqual([]);
  });

  it('returns slots for the chosen date in Indian time', async () => {
    const slots = await publicSlots();
    expect(slots).toHaveLength(3);
    expect(slots[0]).toMatchObject({
      startsAt: `${tomorrow}T12:30:00.000Z`, price: 500, isAvailable: true,
    });
    const other = await api.get(`/api/venues/${venueId}/slots?date=${addDays(tomorrow, 1)}`);
    expect(other.body).toEqual([]);
  });
});

describe('booking', () => {
  it('creates a booking and makes the slot unavailable', async () => {
    const [slot] = await publicSlots();
    const res = await book(slot.id).expect(201);
    expect(res.body).toMatchObject({
      status: 'confirmed', amount: 500, customerPhone: '9876543210', customerEmail: 'asha@example.com',
    });
    expect((await publicSlots())[0].isAvailable).toBe(false);

    const second = await book(slot.id).expect(409);
    expect(second.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  it('lets exactly one of many simultaneous requests win', async () => {
    const [slot] = await publicSlots();
    const results = await Promise.all(Array.from({ length: 20 }, () => book(slot.id)));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(19);
  });

  it('has a database rule against double booking, whatever the code does', async () => {
    const [slot] = await publicSlots();
    await book(slot.id).expect(201);
    const data = {
      slotId: slot.id, customerName: 'x', customerPhone: 'x', customerEmail: 'x', amount: 1,
    };
    await prisma.booking.create({ data: { ...data, reference: 'OLD', status: 'cancelled' } });
    await expect(prisma.booking.create({ data: { ...data, reference: 'NEW' } })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('reports which details are invalid', async () => {
    const [slot] = await publicSlots();
    const res = await book(slot.id, asha, { name: ' ', phone: '12345', email: 'nope' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'phone']);
  });

  it('refuses slots that have started, are blocked, or belong to an inactive venue', async () => {
    const [started, blocked, inactive] = await publicSlots();
    await startSlot(started.id);
    expect((await book(started.id).expect(409)).body.error.code).toBe('SLOT_STARTED');

    await admin('patch', `/slots/${blocked.id}`).send({ isBlocked: true }).expect(204);
    await book(blocked.id).expect(409);

    await admin('put', `/venues/${venueId}`).send({ ...venueBody, isActive: false }).expect(200);
    await book(inactive.id).expect(404);
  });
});

describe('accounts', () => {
  it('signs in with the email in any case, and never returns or stores the password', async () => {
    const res = await api.post('/api/auth/login').send({ email: 'ASHA@example.com', password }).expect(200);
    expect(res.body.customer).toEqual({ name: 'Asha Rao', phone: '9876543210', email: 'asha@example.com' });
    await as(res.body.token, 'get', '/bookings').expect(200);
    const { passwordHash } = await prisma.customer.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(passwordHash).toMatch(/^\$2b\$12\$/);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await api.post('/api/auth/login').send({ email: 'asha@example.com', password: 'nope' }).expect(401);
    const unknown = await api.post('/api/auth/login').send({ email: 'x@example.com', password }).expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('refuses a second account with the same email, and invalid details', async () => {
    const again = await api.post('/api/auth/signup').send({ ...customer, password }).expect(409);
    expect(again.body.error.code).toBe('EMAIL_TAKEN');
    const res = await api.post('/api/auth/signup').send({ name: '', phone: '1', email: 'x', password: 'short' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password', 'phone']);
  });

  it('refuses passwords longer than bcrypt can use', async () => {
    const send = (password: string) =>
      api.post('/api/auth/signup').send({ ...customer, email: 'long@example.com', password });
    expect((await send('a'.repeat(73)).expect(400)).body.error.fields).toHaveProperty('password');
    await send('é'.repeat(37)).expect(400); // 74 bytes
    await send('a'.repeat(72)).expect(201);
  });

  it('creates one account when the same email signs up twice at once', async () => {
    const send = () => api.post('/api/auth/signup').send({ ...customer, email: 'new@example.com', password });
    const statuses = (await Promise.all([send(), send()])).map((r) => r.status);
    expect(statuses.sort()).toEqual([201, 409]);
  });

  it('refuses changed, expired and malformed tokens', async () => {
    const sign = (options: jwt.SignOptions, secret = 'test-secret-test-secret') =>
      `Bearer ${jwt.sign({ userId: 1, role: 'customer' }, secret, options)}`;
    const status = async (header: string) => (await api.get('/api/bookings').set('Authorization', header)).status;
    expect(await status(sign({ expiresIn: '1h' }))).toBe(200);
    expect(await status(sign({ expiresIn: -1 }))).toBe(401);
    expect(await status(sign({ expiresIn: '1h' }, 'another-secret-entirely'))).toBe(401);
    expect(await status(`Bearer ${asha}x`)).toBe(401);
    expect(await status(asha)).toBe(401);
  });

  it('keeps customer and admin tokens apart', async () => {
    await api.get('/api/admin/bookings').set('Authorization', `Bearer ${asha}`).expect(401);
    await api.get('/api/bookings').set('Authorization', auth).expect(401);
  });

  it('needs an account to book', async () => {
    const [slot] = await publicSlots();
    await api.post('/api/bookings').send({ slotId: slot.id, ...customer }).expect(401);
    await api.get('/api/bookings').expect(401);
  });
});

describe('my bookings', () => {
  it('shows customers only their own bookings', async () => {
    const [a, b] = await publicSlots();
    await book(a.id).expect(201);
    await book(b.id, ravi).expect(201);
    const mine = await as(asha, 'get', '/bookings').expect(200);
    expect(mine.body).toHaveLength(1);
  });

  it('cancels a booking, frees the slot, and allows rebooking', async () => {
    const [slot] = await publicSlots();
    const { reference } = (await book(slot.id)).body;
    const cancel = `/bookings/${reference}/cancel`;

    await api.post(`/api${cancel}`).expect(401);
    await as(ravi, 'post', cancel).expect(404);
    expect((await as(asha, 'post', cancel).expect(200)).body.status).toBe('cancelled');
    await as(asha, 'post', cancel).expect(409);

    expect((await publicSlots())[0].isAvailable).toBe(true);
    await book(slot.id, ravi).expect(201);
  });

  it('does not cancel a booking that has started', async () => {
    const [slot] = await publicSlots();
    const { reference } = (await book(slot.id)).body;
    await startSlot(slot.id);
    await as(asha, 'post', `/bookings/${reference}/cancel`).expect(409);
  });
});

describe('admin', () => {
  it('requires a valid session', async () => {
    await api.get('/api/admin/bookings').expect(401);
    await api.get('/api/admin/bookings').set('Authorization', 'Bearer nope').expect(401);
    await api.post('/api/admin/login').send({ password: 'wrong' }).expect(401);
  });

  it('skips overlapping slots when adding more', async () => {
    const res = await admin('post', `/venues/${venueId}/slots`)
      .send({ ...slotsBody, startTime: '17:30', endTime: '22:30' });
    expect(res.body).toEqual({ created: 1, skipped: 4 });
  });

  it('supports windows that end at midnight and pro-rates the price', async () => {
    const res = await admin('post', `/venues/${venueId}/slots`)
      .send({ ...slotsBody, startTime: '21:00', endTime: '00:00', durationMinutes: 90 });
    expect(res.body).toEqual({ created: 2, skipped: 0 });
    expect((await publicSlots()).at(-1).price).toBe(750);
  });

  it('protects booked slots and slots with history', async () => {
    const [slot, unused] = await publicSlots();
    const { id } = (await book(slot.id)).body;
    await admin('patch', `/slots/${slot.id}`).send({ isBlocked: true }).expect(409);
    await admin('delete', `/slots/${slot.id}`).expect(409);
    await admin('post', `/bookings/${id}/cancel`).expect(200);
    await admin('delete', `/slots/${slot.id}`).expect(409);
    await admin('delete', `/slots/${unused.id}`).expect(204);
  });

  it('keeps the booked amount when the venue price changes, and filters bookings', async () => {
    const [slot] = await publicSlots();
    await book(slot.id).expect(201);
    await admin('put', `/venues/${venueId}`).send({ ...venueBody, pricePerHour: 900 }).expect(200);

    const res = await admin('get', `/bookings?date=${tomorrow}&status=confirmed&q=asha`).expect(200);
    expect(res.body).toMatchObject({ total: 1, bookings: [{ amount: 500, venueName: 'Test Court' }] });
    expect((await admin('get', '/bookings?status=cancelled')).body.total).toBe(0);
  });
});
