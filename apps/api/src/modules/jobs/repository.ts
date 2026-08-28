import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type { BackgroundJob, BackgroundJobStatus, BackgroundJobType } from "@ai-business-saas/shared-types";

interface JobRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  job_type: BackgroundJobType;
  payload: string | Record<string, unknown>;
  status: BackgroundJobStatus;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  scheduled_at: Date;
  processed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapJob(row: JobRow): BackgroundJob {
  const payload =
    typeof row.payload === "string"
      ? (JSON.parse(row.payload) as Record<string, unknown>)
      : row.payload;

  return {
    id: row.id,
    tenantId: row.tenant_id,
    jobType: row.job_type,
    payload,
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    lastError: row.last_error,
    scheduledAt: row.scheduled_at,
    processedAt: row.processed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class JobRepository {
  async findById(tenantId: string, jobId: string): Promise<BackgroundJob | null> {
    const rows = await query<JobRow[]>(
      `SELECT * FROM background_jobs WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, jobId]
    );
    return rows[0] ? mapJob(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    status?: string;
    jobType?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }
    if (opts.jobType) {
      conditions.push("job_type = ?");
      params.push(opts.jobType);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM background_jobs WHERE ${where}`, params),
      query<JobRow[]>(
        `SELECT * FROM background_jobs WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapJob), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(data: {
    id: string;
    tenantId: string;
    jobType: BackgroundJobType;
    payload: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO background_jobs (id, tenant_id, job_type, payload) VALUES (?, ?, ?, ?)`,
      [data.id, data.tenantId, data.jobType, JSON.stringify(data.payload)]
    );
    return this.findById(data.tenantId, data.id);
  }

  async markProcessing(jobId: string) {
    await execute(
      `UPDATE background_jobs SET status = 'processing', attempts = attempts + 1 WHERE id = ?`,
      [jobId]
    );
  }

  async markCompleted(jobId: string) {
    await execute(
      `UPDATE background_jobs SET status = 'completed', processed_at = NOW(), last_error = NULL WHERE id = ?`,
      [jobId]
    );
  }

  async markFailed(jobId: string, error: string) {
    await execute(
      `UPDATE background_jobs SET status = 'failed', last_error = ?, processed_at = NOW() WHERE id = ?`,
      [error, jobId]
    );
  }

  async resetForRetry(jobId: string) {
    await execute(
      `UPDATE background_jobs SET status = 'pending', scheduled_at = NOW(), processed_at = NULL WHERE id = ?`,
      [jobId]
    );
  }
}
