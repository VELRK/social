'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/api/auth';
import { setAccessToken } from '@/lib/api/client';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  tenantSlug: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [tenants, setTenants] = useState<{ slug: string; name: string }[] | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const res = await authClient.login(values.email, values.password, values.tenantSlug);
      if (res.data.requiresTenantSelection) {
        setTenants(res.data.tenants);
        return;
      }
      setAccessToken(res.data.tokens.accessToken);
      router.replace('/app/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card form-grid" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <h1>Sign in</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>
            Multi-tenant Ecommerce SaaS admin
          </p>
        </div>
        <div className="form-row">
          <label htmlFor="email">Email</label>
          <input id="email" className={errors.email ? 'field-error' : ''} {...register('email')} />
          {errors.email ? <span className="error">{errors.email.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className={errors.password ? 'field-error' : ''}
            {...register('password')}
          />
          {errors.password ? <span className="error">{errors.password.message}</span> : null}
        </div>
        {tenants ? (
          <div className="form-row">
            <label htmlFor="tenantSlug">Business</label>
            <select id="tenantSlug" {...register('tenantSlug')}>
              {tenants.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {serverError ? <div className="error">{serverError}</div> : null}
        <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Continue'}
        </button>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
          New business? <Link href="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
}
