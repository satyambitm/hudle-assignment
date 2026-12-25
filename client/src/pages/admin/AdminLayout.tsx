import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Button, Field } from '../../components/ui';
import { adminApi, isAdminSignedIn, signOutAdmin } from '../../lib/api';
import { useAction } from '../../lib/hooks';

export function AdminLayout() {
  const [signedIn, setSignedIn] = useState(isAdminSignedIn);

  useEffect(() => {
    const onSignedOut = () => setSignedIn(false); // the session expired
    window.addEventListener('admin-signed-out', onSignedOut);
    return () => window.removeEventListener('admin-signed-out', onSignedOut);
  }, []);

  if (!signedIn) return <SignIn onSignedIn={() => setSignedIn(true)} />;
  return (
    <>
      <title>Admin | Courtside</title>
      <div className="admin-bar">
        <nav className="tabs" aria-label="Admin">
          <NavLink to="/admin/venues">Venues and slots</NavLink>
          <NavLink to="/admin/bookings">Bookings</NavLink>
        </nav>
        <Button
          variant="quiet"
          onClick={() => {
            signOutAdmin();
            setSignedIn(false);
          }}
        >
          Sign out
        </Button>
      </div>
      <Outlet />
    </>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('');
  const signIn = useAction(() => adminApi.signIn(password), { onSuccess: onSignedIn });
  return (
    <form
      className="panel sign-in"
      onSubmit={(e) => {
        e.preventDefault();
        signIn.run();
      }}
    >
      <title>Admin sign in | Courtside</title>
      <h1>Admin sign in</h1>
      <Field label="Password" error={signIn.error?.message}>
        {(p) => (
          <input
            {...p}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <Button type="submit" busy={signIn.busy}>
        Sign in
      </Button>
    </form>
  );
}
