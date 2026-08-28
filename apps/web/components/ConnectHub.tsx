"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import shared from "@/app/page.module.css";
import dash from "@/app/dashboard/dashboard.module.css";
import styles from "./connect-hub.module.css";
import {
  CONNECT_PLATFORMS,
  LEAD_SOURCE_CODES,
  type PlatformDef,
  type PlatformId,
} from "./connectPlatforms";

function PlatformIcon({ platform, size = 40 }: { platform: PlatformDef; size?: number }) {
  return (
    <div
      className={styles.platformIcon}
      style={{ background: platform.brand, width: size, height: size, fontSize: size * 0.28 }}
    >
      {platform.icon}
    </div>
  );
}

interface ChannelAccount {
  id: string;
  channel: string;
  name: string;
  status: string;
  widgetKey: string | null;
  externalAccountId: string | null;
  config: {
    autoReply?: boolean;
    welcomeMessage?: string;
    whatsapp?: { phoneNumberId?: string };
    meta?: { pageId?: string };
    leadAds?: { formId?: string };
  } | null;
}

interface ConnectForm {
  name: string;
  pageId: string;
  accessToken: string;
  appId: string;
  appSecret: string;
  verifyToken: string;
  phoneNumberId: string;
  wabaId: string;
  formId: string;
  instagramBusinessAccountId: string;
  welcomeMessage: string;
}

interface MetaEnvStatus {
  hasAny: boolean;
  shared: { appId: boolean; appSecret: boolean; verifyToken: boolean };
  platforms: Array<{
    id: PlatformId;
    configured: boolean;
    missing: string[];
    preview: Record<string, string | null>;
  }>;
}

const EMPTY_FORM: ConnectForm = {
  name: "",
  pageId: "",
  accessToken: "",
  appId: "",
  appSecret: "",
  verifyToken: "",
  phoneNumberId: "",
  wabaId: "",
  formId: "",
  instagramBusinessAccountId: "",
  welcomeMessage: "Hi! How can we help you today?",
};

function defaultName(platform: PlatformDef) {
  return `My ${platform.name}`;
}

function isPlatformConnected(platform: PlatformDef, accounts: ChannelAccount[]) {
  if (platform.isLeadAds) {
    return accounts.some((a) => Boolean(a.config?.leadAds?.formId));
  }
  if (platform.id === "facebook") {
    return accounts.some(
      (a) => a.channel === "facebook" && a.status === "active" && !a.config?.leadAds?.formId
    );
  }
  return accounts.some((a) => a.channel === platform.channel && a.status === "active");
}

function findAccount(platform: PlatformDef, accounts: ChannelAccount[]) {
  if (platform.isLeadAds) {
    return accounts.find((a) => a.config?.leadAds?.formId);
  }
  if (platform.id === "facebook") {
    return accounts.find((a) => a.channel === "facebook" && !a.config?.leadAds?.formId);
  }
  return accounts.find((a) => a.channel === platform.channel);
}

interface ConnectHubProps {
  variant?: "full" | "compact";
  title?: string;
  subtitle?: string;
}

export function ConnectHub({ variant = "full", title, subtitle }: ConnectHubProps) {
  const [accounts, setAccounts] = useState<ChannelAccount[]>([]);
  const [connecting, setConnecting] = useState<PlatformId | null>(null);
  const [connectedAccount, setConnectedAccount] = useState<ChannelAccount | null>(null);
  const [form, setForm] = useState<ConnectForm>(EMPTY_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [envStatus, setEnvStatus] = useState<MetaEnvStatus | null>(null);
  const [envConnecting, setEnvConnecting] = useState(false);
  const [webhookBase, setWebhookBase] = useState("");
  const [verifyTokenHint, setVerifyTokenHint] = useState("veitest-webhook-verify");

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  const publicBase = (webhookBase || process.env.NEXT_PUBLIC_WEBHOOK_BASE_URL || apiUrl).replace(/\/$/, "");

  useEffect(() => {
    const saved = localStorage.getItem("metaWebhookPublicBase");
    if (saved) setWebhookBase(saved);
    const savedVerify = localStorage.getItem("metaVerifyTokenHint");
    if (savedVerify) setVerifyTokenHint(savedVerify);
  }, []);

  function saveWebhookBase(url: string) {
    setWebhookBase(url);
    localStorage.setItem("metaWebhookPublicBase", url);
  }

  function saveVerifyToken(token: string) {
    setVerifyTokenHint(token);
    localStorage.setItem("metaVerifyTokenHint", token);
  }

  function webhookUrl(channel: string, accountId: string) {
    return `${publicBase}/api/v1/webhooks/channels/${channel}/${accountId}`;
  }

  const load = useCallback(async () => {
    const [channelsRes, envRes] = await Promise.all([
      apiFetch<ChannelAccount[]>("/channels"),
      apiFetch<MetaEnvStatus>("/channels/meta/env"),
    ]);
    if (channelsRes.success && channelsRes.data) setAccounts(channelsRes.data);
    if (envRes.success && envRes.data) setEnvStatus(envRes.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openConnect(platform: PlatformDef) {
    setConnecting(platform.id);
    setConnectedAccount(null);
    setError("");
    setForm({ ...EMPTY_FORM, name: defaultName(platform) });
  }

  function closeModal() {
    setConnecting(null);
    setConnectedAccount(null);
    setError("");
  }

  async function ensureLeadSource(platform: PlatformDef) {
    const code = LEAD_SOURCE_CODES[platform.id];
    await apiFetch("/leads/sources", {
      method: "POST",
      body: JSON.stringify({ name: platform.name, code }),
    }).catch(() => {});
  }

  async function handleConnect(e: React.FormEvent, platform: PlatformDef) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const body: Record<string, unknown> = {
      channel: platform.channel,
      name: form.name,
      config: {
        autoReply: true,
        welcomeMessage: form.welcomeMessage,
        businessName: form.name,
      },
    };

    if (platform.id === "whatsapp") {
      if (!form.phoneNumberId || !form.accessToken) {
        setError("Phone Number ID and Access Token are required for WhatsApp");
        setLoading(false);
        return;
      }
      body.config = {
        ...body.config,
        whatsapp: {
          phoneNumberId: form.phoneNumberId,
          accessToken: form.accessToken,
          verifyToken: form.verifyToken || undefined,
          appSecret: form.appSecret || undefined,
          wabaId: form.wabaId || undefined,
        },
      };
    } else if (platform.isLeadAds) {
      body.externalAccountId = form.pageId || undefined;
      body.config = {
        ...body.config,
        leadAds: {
          pageId: form.pageId,
          formId: form.formId,
          accessToken: form.accessToken || undefined,
        },
        meta: {
          pageId: form.pageId,
          accessToken: form.accessToken || undefined,
          appId: form.appId || undefined,
        },
      };
    } else if (platform.channel !== "website") {
      body.externalAccountId =
        platform.id === "instagram"
          ? form.instagramBusinessAccountId || form.pageId || undefined
          : form.pageId || undefined;
      body.config = {
        ...body.config,
        meta: {
          pageId: form.pageId,
          accessToken: form.accessToken || undefined,
          appId: form.appId || undefined,
          appSecret: form.appSecret || undefined,
          verifyToken: form.verifyToken || undefined,
          instagramBusinessAccountId:
            platform.id === "instagram" ? form.instagramBusinessAccountId || undefined : undefined,
        },
      };
    }

    const result = await apiFetch<ChannelAccount>("/channels", {
      method: "POST",
      body: JSON.stringify(body),
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Connection failed");
      return;
    }

    await ensureLeadSource(platform);
    setConnectedAccount(result.data);
    setAccounts((prev) => [result.data!, ...prev]);
    load();
  }

  async function handleConnectFromEnv() {
    setError("");
    setEnvConnecting(true);
    const result = await apiFetch<{ connected: ChannelAccount[]; skipped: string[] }>(
      "/channels/meta/connect-from-env",
      { method: "POST" }
    );
    setEnvConnecting(false);
    if (!result.success || !result.data) {
      setError(result.error?.message ?? "Env connect failed — check .env credentials");
      return;
    }
    await load();
  }

  const activePlatform = CONNECT_PLATFORMS.find((p) => p.id === connecting);

  if (variant === "compact") {
    return (
      <div className={styles.compactStrip}>
        <span className={styles.compactLabel}>Connect apps</span>
        {CONNECT_PLATFORMS.map((p) => {
          const connected = isPlatformConnected(p, accounts);
          return (
            <Link
              key={p.id}
              href="/channels"
              className={`${styles.compactChip} ${connected ? styles.compactChipConnected : ""}`}
            >
              <span className={styles.compactChipIcon} style={{ background: p.brand }}>
                {p.icon.slice(0, 2)}
              </span>
              {p.name.split(" ")[0]}
              {connected ? " ✓" : ""}
            </Link>
          );
        })}
        <Link href="/channels" className={styles.compactViewAll}>
          Manage all →
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className={styles.connectSection}>
        <h2 className={styles.connectSectionTitle}>
          {title ?? "Connect your apps & channels"}
        </h2>
        <p className={styles.connectSectionSub}>
          {subtitle ??
            "Direct connect WhatsApp, Instagram, Facebook, YouTube, Meta Lead Ads — auto-capture leads → AI sales → payment → order"}
        </p>

        <div className={styles.flowDiagram}>
          <span>Social / Web</span>
          <span className={styles.flowArrow}>→</span>
          <span>Lead Engine</span>
          <span className={styles.flowArrow}>→</span>
          <span>CRM</span>
          <span className={styles.flowArrow}>→</span>
          <span>AI Agent</span>
          <span className={styles.flowArrow}>→</span>
          <span>Payment</span>
          <span className={styles.flowArrow}>→</span>
          <span>Order</span>
        </div>

        {envStatus && (
          <div className={dash.panel} style={{ marginBottom: "1.25rem", padding: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
              <div>
                <strong style={{ fontSize: "0.9375rem" }}>Meta credentials from .env</strong>
                <p style={{ fontSize: "0.8125rem", color: "var(--muted)", marginTop: "0.35rem" }}>
                  Instagram API with Facebook Login · Messenger · WhatsApp · Lead Ads — set{" "}
                  <code>META_*</code> and <code>WHATSAPP_*</code> in your server <code>.env</code>
                </p>
                <div className={styles.featureTags} style={{ marginTop: "0.5rem" }}>
                  {envStatus.platforms.map((p) => (
                    <span
                      key={p.id}
                      className={styles.featureTag}
                      style={p.configured ? { background: "var(--brand-50)", color: "var(--brand-700)" } : undefined}
                    >
                      {p.id.replace("_", " ")} {p.configured ? "✓ env" : "— missing"}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className={shared.primaryBtn}
                disabled={!envStatus.hasAny || envConnecting}
                onClick={handleConnectFromEnv}
              >
                {envConnecting ? "Connecting…" : "Connect all from .env"}
              </button>
            </div>
          </div>
        )}

        <div className={dash.panel} style={{ marginBottom: "1.25rem", padding: "1rem" }}>
          <strong style={{ fontSize: "0.9375rem" }}>Facebook / Meta webhook — ngrok (no hosting needed)</strong>
          <p style={{ fontSize: "0.8125rem", color: "var(--muted)", marginTop: "0.35rem", lineHeight: 1.5 }}>
            Meta requires a public <strong>HTTPS</strong> URL. Use free ngrok to tunnel your local API (port 4000) to the internet.
            App: <a href="https://developers.facebook.com/apps/829772376825392/webhooks/" target="_blank" rel="noreferrer">VeiTEST → Webhooks</a>
          </p>
          <ol style={{ fontSize: "0.8125rem", margin: "0.75rem 0", paddingLeft: "1.25rem", lineHeight: 1.7 }}>
            <li>Free signup: <a href="https://dashboard.ngrok.com/signup" target="_blank" rel="noreferrer">dashboard.ngrok.com/signup</a></li>
            <li>Copy authtoken → add to <code>D:\social\.env</code>: <code>NGROK_AUTHTOKEN=...</code></li>
            <li>Run in terminal: <code>powershell -File scripts/start-ngrok.ps1</code></li>
            <li>Copy the <strong>https://….ngrok-free.app</strong> URL below</li>
            <li>Paste in Meta → Webhooks → Callback URL + Verify token</li>
          </ol>
          <div className={shared.row} style={{ marginTop: "0.75rem" }}>
            <div className={shared.formGroup} style={{ flex: 2 }}>
              <label>Public webhook base URL (ngrok https)</label>
              <input
                placeholder="https://xxxx.ngrok-free.app"
                value={webhookBase}
                onChange={(e) => saveWebhookBase(e.target.value.trim())}
              />
            </div>
            <div className={shared.formGroup} style={{ flex: 1 }}>
              <label>Verify token (same as META_VERIFY_TOKEN in .env)</label>
              <input
                value={verifyTokenHint}
                onChange={(e) => saveVerifyToken(e.target.value)}
                placeholder="veitest-webhook-verify"
              />
            </div>
          </div>
          {publicBase.startsWith("https://") ? (
            <div className={styles.webhookBox} style={{ marginTop: "0.75rem" }}>
              <strong>Paste in Meta App → Webhooks → Page object</strong>
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", margin: "0.35rem 0" }}>
                Callback URL (use Facebook row after you connect — Instagram DMs use the same Page webhook):
              </p>
              {accounts.filter((a) => a.channel !== "website").length === 0 ? (
                <code>{publicBase}/api/v1/webhooks/channels/facebook/YOUR-ACCOUNT-ID</code>
              ) : (
                accounts.filter((a) => a.channel !== "website").map((a) => (
                  <div key={a.id} style={{ marginBottom: "0.5rem" }}>
                    <span style={{ fontSize: "0.75rem", textTransform: "capitalize" }}>{a.channel}: </span>
                    <code>{webhookUrl(a.channel, a.id)}</code>
                  </div>
                ))
              )}
              <strong style={{ display: "block", marginTop: "0.75rem" }}>Verify token</strong>
              <code>{verifyTokenHint}</code>
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "0.5rem" }}>
                Subscribe to: <code>messages</code>, <code>messaging_postbacks</code>, <code>leadgen</code>
              </p>
            </div>
          ) : (
            <p style={{ fontSize: "0.8125rem", color: "var(--brand-700)", marginTop: "0.75rem" }}>
              Enter your ngrok https URL above to see copy-paste webhook links for Facebook settings.
            </p>
          )}
        </div>

        <div className={styles.platformGrid}>
          {CONNECT_PLATFORMS.map((platform) => {
            const connected = isPlatformConnected(platform, accounts);
            const account = findAccount(platform, accounts);
            return (
              <div
                key={platform.id}
                className={`${styles.platformCard} ${connected ? styles.platformCardConnected : ""}`}
              >
                <div className={styles.platformCardHeader}>
                  <PlatformIcon platform={platform} />
                  <div>
                    <div className={styles.platformCardTitle}>{platform.name}</div>
                    <div className={styles.platformCardDesc}>{platform.description}</div>
                  </div>
                </div>
                <div className={styles.featureTags}>
                  {platform.features.map((f) => (
                    <span key={f} className={styles.featureTag}>{f}</span>
                  ))}
                </div>
                <div className={styles.platformCardFooter}>
                  {connected ? (
                    <>
                      <span className={styles.statusConnected}>
                        <span className={styles.statusDot} />
                        Connected{account ? ` · ${account.name}` : ""}
                      </span>
                      <button type="button" className={styles.manageBtn} onClick={() => openConnect(platform)}>
                        Configure
                      </button>
                    </>
                  ) : (
                    <>
                      <span className={styles.statusPending}>Not connected</span>
                      <button type="button" className={styles.connectBtn} onClick={() => openConnect(platform)}>
                        Connect
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {accounts.length > 0 && (
        <div className={styles.connectedList}>
          <h3>Active connections</h3>
          <table className={dash.table}>
            <thead>
              <tr>
                <th>App</th>
                <th>Name</th>
                <th>Status</th>
                <th>Webhook / Widget</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td style={{ textTransform: "capitalize" }}>{a.channel}</td>
                  <td>{a.name}</td>
                  <td>
                    <span className={`${dash.badge} ${a.status === "active" ? dash.badgeActive : dash.badgePending}`}>
                      {a.status}
                    </span>
                  </td>
                  <td style={{ fontSize: "0.75rem" }}>
                    {a.channel === "website" && a.widgetKey ? (
                      <code>/widget/{a.widgetKey}</code>
                    ) : (
                      <code>{webhookUrl(a.channel, a.id)}</code>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activePlatform && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <PlatformIcon platform={activePlatform} size={44} />
              <div>
                <div className={styles.modalTitle}>Connect {activePlatform.name}</div>
                <div className={styles.modalSub}>
                  Leads auto-sync to CRM · AI replies enabled · Payment & order flow ready
                </div>
              </div>
            </div>

            {connectedAccount ? (
              <div>
                <p style={{ color: "var(--brand-700)", fontWeight: 600, marginBottom: "1rem" }}>
                  Connected successfully!
                </p>
                {connectedAccount.channel === "website" && connectedAccount.widgetKey && (
                  <div className={styles.webhookBox}>
                    <strong>Widget URL</strong>
                    <code>{typeof window !== "undefined" ? window.location.origin : ""}/widget/{connectedAccount.widgetKey}</code>
                  </div>
                )}
                {connectedAccount.channel !== "website" && (
                  <div className={styles.webhookBox}>
                    <strong>Webhook URL (paste in Meta App Dashboard → Webhooks)</strong>
                    <code>{webhookUrl(connectedAccount.channel, connectedAccount.id)}</code>
                    {(activePlatform.id === "whatsapp" || activePlatform.id === "instagram" || activePlatform.id === "facebook") && (
                      <>
                        <strong style={{ display: "block", marginTop: "0.75rem" }}>Subscribe to fields</strong>
                        <code>
                          {activePlatform.id === "whatsapp"
                            ? "messages"
                            : activePlatform.id === "instagram"
                              ? "messages, messaging_postbacks (Page object)"
                              : "messages, messaging_postbacks, leadgen"}
                        </code>
                      </>
                    )}
                    {(activePlatform.id === "whatsapp" || activePlatform.id === "instagram" || activePlatform.id === "facebook") && form.verifyToken && (
                      <>
                        <strong style={{ display: "block", marginTop: "0.75rem" }}>Verify token</strong>
                        <code>{form.verifyToken}</code>
                      </>
                    )}
                  </div>
                )}
                <button type="button" className={shared.submitBtn} style={{ marginTop: "1rem" }} onClick={closeModal}>
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => handleConnect(e, activePlatform)}>
                {error && <div className={shared.error}>{error}</div>}
                <div className={shared.formGroup}>
                  <label>Connection name</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>

                {activePlatform.id === "whatsapp" && (
                  <>
                    <div className={shared.formGroup}>
                      <label>Phone Number ID *</label>
                      <input required value={form.phoneNumberId} onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })} placeholder="From Meta Business Suite" />
                    </div>
                    <div className={shared.formGroup}>
                      <label>Permanent Access Token *</label>
                      <input required type="password" value={form.accessToken} onChange={(e) => setForm({ ...form, accessToken: e.target.value })} />
                    </div>
                    <div className={shared.row}>
                      <div className={shared.formGroup}>
                        <label>Verify Token</label>
                        <input value={form.verifyToken} onChange={(e) => setForm({ ...form, verifyToken: e.target.value })} />
                      </div>
                      <div className={shared.formGroup}>
                        <label>WABA ID</label>
                        <input value={form.wabaId} onChange={(e) => setForm({ ...form, wabaId: e.target.value })} />
                      </div>
                    </div>
                    <div className={shared.formGroup}>
                      <label>App Secret</label>
                      <input type="password" value={form.appSecret} onChange={(e) => setForm({ ...form, appSecret: e.target.value })} />
                    </div>
                  </>
                )}

                {(activePlatform.id === "instagram" || activePlatform.id === "facebook" || activePlatform.id === "youtube") && (
                  <>
                    {activePlatform.id === "instagram" && (
                      <div className={shared.formGroup}>
                        <label>Instagram Business Account ID *</label>
                        <input
                          required
                          value={form.instagramBusinessAccountId}
                          onChange={(e) => setForm({ ...form, instagramBusinessAccountId: e.target.value })}
                          placeholder="From Meta Graph API / Business Suite"
                        />
                      </div>
                    )}
                    <div className={shared.formGroup}>
                      <label>{activePlatform.id === "youtube" ? "Channel ID" : "Facebook Page ID *"}</label>
                      <input
                        required={activePlatform.id !== "youtube"}
                        value={form.pageId}
                        onChange={(e) => setForm({ ...form, pageId: e.target.value })}
                        placeholder="From Meta / Google console"
                      />
                    </div>
                    <div className={shared.formGroup}>
                      <label>Page Access Token *</label>
                      <input
                        required={activePlatform.id !== "youtube"}
                        type="password"
                        value={form.accessToken}
                        onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                      />
                    </div>
                    <div className={shared.row}>
                      <div className={shared.formGroup}>
                        <label>Meta App ID</label>
                        <input value={form.appId} onChange={(e) => setForm({ ...form, appId: e.target.value })} />
                      </div>
                      <div className={shared.formGroup}>
                        <label>Meta App Secret</label>
                        <input type="password" value={form.appSecret} onChange={(e) => setForm({ ...form, appSecret: e.target.value })} />
                      </div>
                    </div>
                    <div className={shared.formGroup}>
                      <label>Webhook Verify Token</label>
                      <input value={form.verifyToken} onChange={(e) => setForm({ ...form, verifyToken: e.target.value })} placeholder="Same as META_VERIFY_TOKEN in .env" />
                    </div>
                  </>
                )}

                {activePlatform.isLeadAds && (
                  <>
                    <div className={shared.formGroup}>
                      <label>Facebook Page ID</label>
                      <input value={form.pageId} onChange={(e) => setForm({ ...form, pageId: e.target.value })} />
                    </div>
                    <div className={shared.formGroup}>
                      <label>Lead Form ID</label>
                      <input value={form.formId} onChange={(e) => setForm({ ...form, formId: e.target.value })} placeholder="From Meta Ads Manager" />
                    </div>
                    <div className={shared.formGroup}>
                      <label>Meta Access Token</label>
                      <input type="password" value={form.accessToken} onChange={(e) => setForm({ ...form, accessToken: e.target.value })} />
                    </div>
                  </>
                )}

                {activePlatform.id === "website" && (
                  <div className={shared.formGroup}>
                    <label>Welcome message</label>
                    <input value={form.welcomeMessage} onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })} />
                  </div>
                )}

                <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
                  <button type="submit" className={shared.submitBtn} disabled={loading}>
                    {loading ? "Connecting…" : "Connect & enable leads"}
                  </button>
                  <button type="button" className={shared.secondaryBtn} onClick={closeModal}>Cancel</button>
                </div>
                {activePlatform.docsUrl && (
                  <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "1rem" }}>
                    Setup guide:{" "}
                    <a href={activePlatform.docsUrl} target="_blank" rel="noreferrer">{activePlatform.docsUrl}</a>
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
