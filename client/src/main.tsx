import '@fontsource-variable/figtree/index.css';
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createRoutesFromElements, Link, Navigate, Route } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Layout, PageContainer } from './components/Layout';
import { Button, EmptyState } from './components/ui';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminVenuePage } from './pages/admin/AdminVenuePage';
import { AdminVenuesPage } from './pages/admin/AdminVenuesPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { SignInPage } from './pages/SignInPage';
import { VenuePage } from './pages/VenuePage';
import { VenuesPage } from './pages/VenuesPage';

function NotFound() {
  return (
    <EmptyState title="Page not found">
      <Link className="button primary" to="/">
        Browse venues
      </Link>
    </EmptyState>
  );
}

function Crashed() {
  return (
    <div className="container page">
      <EmptyState title="Something went wrong">
        <p>Reloading usually fixes it. Your bookings are safe.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </EmptyState>
    </div>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />} errorElement={<Crashed />}>
      <Route index element={<VenuesPage />} />
      <Route path="venues/:id" element={<VenuePage />} />
      <Route element={<PageContainer />}>
        <Route path="bookings" element={<MyBookingsPage />} />
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/venues" replace />} />
          <Route path="venues" element={<AdminVenuesPage />} />
          <Route path="venues/new" element={<AdminVenuePage />} />
          <Route path="venues/:id" element={<AdminVenuePage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Route>
  ),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
