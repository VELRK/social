"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, setToken } from "@/lib/api";
import styles from "../page.module.css";

const BUSINESS_TYPES = [
  { value: "retail", label: "Retail / E-commerce" },
  { value: "clothing", label: "Clothing" },
  { value: "jewellery", label: "Jewellery" },
  { value: "gym", label: "Gym / Fitness" },
  { value: "real_estate", label: "Real Estate" },
  { value: "restaurant", label: "Restaurant" },
  { value: "education", label: "Education" },
  { value: "clinic", label: "Clinic / Healthcare" },
  { value: "services", label: "Services" },
  { value: "d2c", label: "D2C Brand" },
  { value: "other", label: "Other" },
];

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    businessName: "",
    businessType: "retail",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await apiFetch<{ token: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(form),
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Signup failed");
      return;
    }

    setToken(result.data.token);
    router.push("/dashboard");
  }

  return (
    <main className={styles.authPage}>
      <section className={styles.authHero}>
        <div className={styles.authOrb1} aria-hidden />
        <div className={styles.authOrb2} aria-hidden />
        <div className={styles.authHeroBrand}>AI Business Platform</div>
        <div className={styles.authHeroCopy}>
          <h1>Launch your AI-powered business</h1>
          <p>
            Set up CRM, commerce, and channel automation in one place — designed
            for modern teams.
          </p>
        </div>
        <p className={styles.authHeroFoot}>Free to start · No credit card</p>
      </section>

      <section className={styles.authPanel}>
        <div className={`${styles.formCard} ${styles.formCardWide}`}>
          <h1>Create your business</h1>
          <p className={styles.subtitle}>Set up your platform in minutes</p>

          {error && <div className={styles.error}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className={styles.row}>
              <div className={styles.formGroup}>
                <label htmlFor="firstName">First name</label>
                <input
                  id="firstName"
                  value={form.firstName}
                  onChange={(e) => update("firstName", e.target.value)}
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="lastName">Last name</label>
                <input
                  id="lastName"
                  value={form.lastName}
                  onChange={(e) => update("lastName", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="email">Work email</label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                minLength={8}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="businessName">Business name</label>
              <input
                id="businessName"
                value={form.businessName}
                onChange={(e) => update("businessName", e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="businessType">Business type</label>
              <select
                id="businessType"
                value={form.businessType}
                onChange={(e) => update("businessType", e.target.value)}
              >
                {BUSINESS_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? "Creating..." : "Create account"}
            </button>
          </form>

          <p className={styles.footer}>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
