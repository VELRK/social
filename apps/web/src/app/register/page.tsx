'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onboardingClient, plansClient, type PlanRow } from '@/lib/api/billing';
import { setAccessToken } from '@/lib/api/client';

const schema = z.object({
  firstName: z.string().min(1, 'Required'),
  lastName: z.string().min(1, 'Required'),
  email: z.string().email(),
  password: z.string().min(8, 'At least 8 characters'),
  businessName: z.string().min(2, 'Required'),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens'),
  planCode: z.string().min(1),
  phone: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { planCode: 'STARTER' },
  });
  const businessName = watch('businessName');

  useEffect(() => {
    plansClient
      .catalog({ page: 1, pageSize: 20 })
      .then((res) => {
        setPlans(res.data.items);
        if (res.data.items[0] && !watch('planCode')) {
          setValue('planCode', res.data.items[0].code);
        }
      })
      .catch(() => setPlans([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!businessName) return;
    const slug = businessName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug) setValue('slug', slug);
  }, [businessName, setValue]);

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const res = await onboardingClient.register(values);
      setAccessToken(res.data.tokens.accessToken);
      router.replace('/app/onboarding');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create business');
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card login-wide form-grid" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <h1>Create your business</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>Start a trial on the Ecommerce SaaS platform</p>
        </div>
        <div className="form-row">
          <label htmlFor="firstName">First name</label>
          <input id="firstName" className={errors.firstName ? 'field-error' : ''} {...register('firstName')} />
          {errors.firstName ? <span className="error">{errors.firstName.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="lastName">Last name</label>
          <input id="lastName" className={errors.lastName ? 'field-error' : ''} {...register('lastName')} />
          {errors.lastName ? <span className="error">{errors.lastName.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="email">Email</label>
          <input id="email" className={errors.email ? 'field-error' : ''} {...register('email')} />
          {errors.email ? <span className="error">{errors.email.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" className={errors.password ? 'field-error' : ''} {...register('password')} />
          {errors.password ? <span className="error">{errors.password.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="businessName">Business name</label>
          <input id="businessName" className={errors.businessName ? 'field-error' : ''} {...register('businessName')} />
          {errors.businessName ? <span className="error">{errors.businessName.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="slug">URL slug</label>
          <input id="slug" className={errors.slug ? 'field-error' : ''} {...register('slug')} />
          {errors.slug ? <span className="error">{errors.slug.message}</span> : null}
        </div>
        <div className="form-row">
          <label htmlFor="phone">Phone</label>
          <input id="phone" {...register('phone')} />
        </div>
        <div className="form-row">
          <label htmlFor="planCode">Plan</label>
          <select id="planCode" className={errors.planCode ? 'field-error' : ''} {...register('planCode')}>
            {plans.length === 0 ? <option value="STARTER">Starter</option> : null}
            {plans.map((plan) => (
              <option key={plan.id} value={plan.code}>
                {plan.name} · ₹{plan.price}/{plan.interval === 'YEARLY' ? 'yr' : 'mo'}
              </option>
            ))}
          </select>
        </div>
        {serverError ? <div className="error">{serverError}</div> : null}
        <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating…' : 'Create business'}
        </button>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
