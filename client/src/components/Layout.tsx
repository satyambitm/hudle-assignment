import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { signOut, useCustomer } from '../lib/account';
import { api } from '../lib/api';
import { venuesKey } from '../lib/cache';
import { useApi } from '../lib/hooks';

export function Layout() {
  const { pathname, hash, key } = useLocation();
  const customer = useCustomer();
  const previousPath = useRef<string>(undefined);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    // Filter changes keep the same path, so they don't jump to the top.
    else if (previousPath.current !== pathname) window.scrollTo(0, 0);
    previousPath.current = pathname;
  }, [pathname, hash, key]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container">
          <Link to="/" className="logo">
            <img src="/favicon.svg" alt="" width="30" height="30" />
            Courtside
          </Link>
          <nav aria-label="Main">
            <NavLink to="/" end>
              Venues
            </NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            <NavLink to="/admin" className="nav-admin">
              Admin
            </NavLink>
            {customer ? (
              <button type="button" onClick={signOut}>
                Sign out
              </button>
            ) : (
              <NavLink to="/sign-in">Sign in</NavLink>
            )}
          </nav>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

/** Standard page width and spacing, for pages without full-width sections. */
export function PageContainer() {
  return (
    <div className="container page">
      <Outlet />
    </div>
  );
}

function Footer() {
  const { data } = useApi((signal) => api.venues({}, signal), [], { cacheKey: venuesKey() });
  const byCity = new Map<string, Set<string>>();
  for (const { city, sport } of data ?? []) byCity.set(city, (byCity.get(city) ?? new Set()).add(sport));

  return (
    <footer className="site-footer">
      <div className="container">
        {byCity.size > 0 && (
          <nav className="footer-cities" aria-label="Venues by city">
            {[...byCity].sort(([a], [b]) => a.localeCompare(b)).map(([city, sports]) => (
              <section key={city}>
                <h2>{city}</h2>
                <ul>
                  {[...sports].sort().map((sport) => (
                    <li key={sport}>
                      <Link to={`/?${new URLSearchParams({ city, sport })}#venues`}>{sport}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        )}
        <p>
          Courtside is a demo booking app. No payment is taken online. <Link to="/admin">Venue admin</Link>
        </p>
      </div>
    </footer>
  );
}
