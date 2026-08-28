import Link from "next/link";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <main className={styles.landing}>
      <section className={styles.landingHero}>
        <div className={styles.landingOrb1} aria-hidden />
        <div className={styles.landingOrb2} aria-hidden />
        <div className={styles.landingBrand}>
          <span className={styles.landingLogo}>AI</span>
          Business Platform
        </div>
        <div className={styles.landingCopy}>
          <h1>CRM + Commerce + AI for every business</h1>
          <p>
            Connect customer channels, run workflows, and let your AI agent handle sales,
            support, bookings, and payments — all from one modern workspace.
          </p>
        </div>
        <p className={styles.landingFootnote}>
          Multi-tenant · Channels · MCP tools · Mock payments ready
        </p>
      </section>

      <section className={styles.landingPanel}>
        <div className={styles.landingCard}>
          <h2>Start your workspace</h2>
          <p>Create a tenant in minutes and enable the modules you need.</p>
          <ul className={styles.featureList}>
            <li>CRM — customers, leads, conversations, tasks</li>
            <li>Commerce — catalog, carts, orders, invoices</li>
            <li>AI agent with channel integrations</li>
          </ul>
          <div className={styles.actions}>
            <Link href="/signup" className={styles.primaryBtn}>
              Start free
            </Link>
            <Link href="/login" className={styles.secondaryBtn}>
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
