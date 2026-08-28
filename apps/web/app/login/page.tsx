"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, setToken } from "@/lib/api";
import styles from "../page.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@demo.com");
  const [password, setPassword] = useState("Demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await apiFetch<{ token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Login failed");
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
          <h1>Welcome back to your business hub</h1>
          <p>
            Manage CRM, commerce, channels, and AI automation from one clean,
            modern dashboard.
          </p>
        </div>
        <p className={styles.authHeroFoot}>Secure multi-tenant workspace</p>
      </section>

      <section className={styles.authPanel}>
        <div className={styles.formCard}>
          <h1>Sign in</h1>
          <p className={styles.subtitle}>Access your AI business dashboard</p>

          {error && <div className={styles.error}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className={styles.demoHint}>
            Demo: <code>admin@demo.com</code> / <code>Demo1234</code>
          </p>

          <p className={styles.footer}>
            No account? <Link href="/signup">Create one</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
