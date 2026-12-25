import { Router } from 'express';
import { z } from 'zod';
import { adminLogin } from '../controllers/auth.js';
import { limitAttempts } from '../lib/rate-limit.js';
import { adminBookingQuery, dateString, idParam, slotsInput, venueInput } from '../lib/validation.js';
import { adminMiddleware } from '../middleware/auth.js';
import * as bookings from '../services/bookings.js';
import * as slots from '../services/slots.js';
import * as venues from '../services/venues.js';

export const adminRoutes = Router();

adminRoutes.post('/login', limitAttempts(10), adminLogin);

adminRoutes.use(adminMiddleware);

adminRoutes.get('/venues', async (_req, res) => {
  res.json(await venues.listAllVenues());
});

adminRoutes.post('/venues', async (req, res) => {
  res.status(201).json(await venues.createVenue(venueInput.parse(req.body)));
});

adminRoutes.get('/venues/:id', async (req, res) => {
  res.json(await venues.getVenue(idParam.parse(req.params).id, { includeInactive: true }));
});

adminRoutes.put('/venues/:id', async (req, res) => {
  res.json(await venues.updateVenue(idParam.parse(req.params).id, venueInput.parse(req.body)));
});

adminRoutes.get('/venues/:id/slots', async (req, res) => {
  const { date } = z.object({ date: dateString }).parse(req.query);
  res.json(await slots.listAdminSlots(idParam.parse(req.params).id, date));
});

adminRoutes.post('/venues/:id/slots', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.status(201).json(await slots.createSlots(id, slotsInput.parse(req.body)));
});

adminRoutes.patch('/slots/:id', async (req, res) => {
  const { isBlocked } = z.object({ isBlocked: z.boolean() }).parse(req.body);
  await slots.setSlotBlocked(idParam.parse(req.params).id, isBlocked);
  res.status(204).end();
});

adminRoutes.delete('/slots/:id', async (req, res) => {
  await slots.deleteSlot(idParam.parse(req.params).id);
  res.status(204).end();
});

adminRoutes.get('/bookings', async (req, res) => {
  res.json(await bookings.listAllBookings(adminBookingQuery.parse(req.query)));
});

adminRoutes.post('/bookings/:id/cancel', async (req, res) => {
  res.json(await bookings.cancelBooking(idParam.parse(req.params).id));
});
