import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { AuthCard } from '../components/auth/AuthCard';
import { AuthField } from '../components/auth/AuthField';
import { ApiError } from '../lib/api';
import { registerSchema, type RegisterForm } from '../lib/auth-schemas';

export function RegisterPage() {
  const { createAccount, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async ({ username, email, password }: RegisterForm) => {
    setError(null);
    try {
      await createAccount(username, email, password);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('That username or email is already in use');
      } else if (err instanceof ApiError && err.status === 429) {
        setError('Too many attempts. Wait a minute and try again.');
      } else {
        setError('Something went wrong. Try again.');
      }
      return;
    }

    try {
      await login(email, password);
      navigate('/map', { replace: true });
    } catch {
      // The account already exists: trying to register again would fail
      navigate('/login', { replace: true });
    }
  };

  return (
    <AuthCard title="Create account" error={error}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <AuthField
          label="Username"
          type="text"
          autoComplete="username"
          error={errors.username?.message}
          registration={register('username')}
        />
        <AuthField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          registration={register('email')}
        />
        <AuthField
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          registration={register('password')}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="text-sm text-secondary">
        Already have an account?{' '}
        <Link to="/login" className="text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
