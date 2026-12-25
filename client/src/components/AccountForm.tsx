import { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useAction } from '../lib/hooks';
import { Button, Field } from './ui';

/** Sign in, or create an account. Anything using `useCustomer` updates by itself afterwards. */
export function AccountForm() {
  const [isNew, setIsNew] = useState(false);
  const [details, setDetails] = useState({ name: '', phone: '', email: '', password: '' });
  const submit = useAction(() => (isNew ? api.signUp(details) : api.signIn(details)));
  const fields = submit.error instanceof ApiError ? submit.error.fields : {};
  const input = (key: keyof typeof details) => ({
    value: details[key],
    required: true,
    onChange: (e: { target: { value: string } }) => setDetails({ ...details, [key]: e.target.value }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit.run();
      }}
    >
      {isNew && (
        <>
          <Field label="Full name" error={fields.name}>
            {(p) => <input {...p} {...input('name')} autoComplete="name" maxLength={100} />}
          </Field>
          <Field label="Mobile number" error={fields.phone}>
            {(p) => <input {...p} {...input('phone')} type="tel" autoComplete="tel" placeholder="98765 43210" />}
          </Field>
        </>
      )}
      <Field label="Email" error={fields.email}>
        {(p) => <input {...p} {...input('email')} type="email" autoComplete="email" />}
      </Field>
      <Field label="Password" error={fields.password} hint={isNew ? 'At least 8 characters.' : undefined}>
        {(p) => (
          <input
            {...p}
            {...input('password')}
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            minLength={isNew ? 8 : undefined}
          />
        )}
      </Field>
      {submit.error && !Object.keys(fields).length && (
        <div className="notice error" role="alert">
          <p>{submit.error.message}</p>
        </div>
      )}
      <div className="actions">
        <Button type="submit" busy={submit.busy}>
          {isNew ? 'Create account' : 'Sign in'}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setIsNew(!isNew);
            submit.reset();
          }}
        >
          {isNew ? 'I already have an account' : 'Create an account'}
        </Button>
      </div>
    </form>
  );
}
