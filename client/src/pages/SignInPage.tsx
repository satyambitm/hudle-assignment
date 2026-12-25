import { Navigate } from 'react-router';
import { AccountForm } from '../components/AccountForm';
import { useCustomer } from '../lib/account';

export function SignInPage() {
  if (useCustomer()) return <Navigate to="/bookings" replace />;
  return (
    <div className="panel sign-in">
      <title>Your account | Courtside</title>
      <h1>Your account</h1>
      <p className="muted">Sign in to book slots and see your bookings on any device.</p>
      <AccountForm />
    </div>
  );
}
