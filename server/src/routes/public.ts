import { Router } from 'express';
import { z } from 'zod';
import { login, signup } from '../controllers/auth.js';
import { limitAttempts } from '../lib/rate-limit.js';
import { bookingInput, dateString, idParam, venueQuery } from '../lib/validation.js';
import { authMiddleware } from '../middleware/auth.js';
import * as bookings from '../services/bookings.js';
import * as slots from '../services/slots.js';
import * as venues from '../services/venues.js';

export const publicRoutes = Router();

publicRoutes.get('/venues', async (req, res) => {
  res.json(await venues.listVenues(venueQuery.parse(req.query)));
});

publicRoutes.get('/venues/filters', async (_req, res) => {
  res.json(await venues.listFilters());
});

publicRoutes.get('/venues/:id', async (req, res) => {
  res.json(await venues.getVenue(idParam.parse(req.params).id));
});

publicRoutes.get('/venues/:id/slots', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { date } = z.object({ date: dateString }).parse(req.query);
  res.json(await slots.listPublicSlots(id, date));
});

publicRoutes.post('/auth/signup', limitAttempts(20), signup);
publicRoutes.post('/auth/login', limitAttempts(20), login);

publicRoutes.post('/bookings', limitAttempts(60), authMiddleware, async (req, res) => {
  res.status(201).json(await bookings.createBooking(bookingInput.parse(req.body), req.userId));
});

publicRoutes.get('/bookings', authMiddleware, async (req, res) => {
  res.json(await bookings.listCustomerBookings(req.userId));
});

publicRoutes.post('/bookings/:reference/cancel', limitAttempts(30), authMiddleware, async (req, res) => {
  const { reference } = z.object({ reference: z.string().max(20) }).parse(req.params);
  res.json(await bookings.cancelOwnBooking(reference, req.userId));
});
