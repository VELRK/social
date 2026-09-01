# Backup

Keep tenant data recoverable. Backups are an operations process, not a button in the admin UI.

## What to back up

| Asset | Location | Notes |
| --- | --- | --- |
| MySQL / MariaDB | `ecomm` database | Primary source of truth. Includes tenants, catalog, orders, billing. |
| Uploads | `apps/api/uploads` | Product images and other media. |
| Secrets | `.env` files | Do not store these in git. Rotate after restore if leaked. |
| Redis | Optional | Cache and refresh-adjacent data. Rebuildable; dump only if you rely on it. |

## Database dump (local / XAMPP)

```bash
mysqldump --ssl=0 -u root ecomm > backup-ecomm-$(date +%F).sql
```

Restore:

```bash
mysql --ssl=0 -u root ecomm < backup-ecomm-YYYY-MM-DD.sql
```

On Windows, use Git Bash or PowerShell `Get-Date -Format yyyy-MM-dd` for the filename.

## Docker

```bash
docker compose exec mysql mysqldump -u root ecomm > backup-ecomm.sql
docker compose exec -T mysql mysql -u root ecomm < backup-ecomm.sql
```

## Retention

- Daily dumps retained for 14 days
- Weekly dumps retained for 8 weeks
- Test a restore on a throwaway database before you need it

## After restore

1. Confirm `GET /api/v1/health/ready` returns `db: ok`.
2. Sign in as SaaS Owner and a tenant owner.
3. Spot-check products, orders, and subscriptions for that tenant only.
