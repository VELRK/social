'use client';

import { useEffect, useState } from 'react';
import { auditClient } from '@/lib/api/resources';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/primitives';
import { ViewDrawer } from '@/components/ui/overlays';
import { DataTable } from '@/components/ui/data-table';
import { FilterBar, Pagination, SearchBar } from '@/components/ui/filters';

type Log = {
  id: string;
  action: string;
  module?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  oldValues?: unknown;
  newValues?: unknown;
  user?: { email: string; firstName: string; lastName: string } | null;
};

export default function AuditPage() {
  const [rows, setRows] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Log | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function load(nextPage = page) {
    setLoading(true);
    setError(null);
    try {
      const res = await auditClient.list({
        page: nextPage,
        pageSize: 20,
        search: search || undefined,
      });
      setRows(res.data.items as Log[]);
      setTotal(res.data.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function openRow(row: Log) {
    setDetailLoading(true);
    try {
      const res = await auditClient.get(row.id);
      setSelected(res.data as Log);
    } catch {
      setSelected(row);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div>
      <PageHeader title="Audit logs" description="Security and change history" />
      <FilterBar>
        <SearchBar
          value={search}
          onChange={setSearch}
          onSubmit={() => {
            setPage(1);
            void load(1);
          }}
          placeholder="Search action, entity, or id"
        />
        <button
          className="btn"
          type="button"
          onClick={() => {
            setPage(1);
            void load(1);
          }}
        >
          Search
        </button>
      </FilterBar>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error && rows.length === 0 ? (
        <EmptyState title="No audit events" hint="Changes in this business will appear here." />
      ) : null}
      {!loading && rows.length > 0 ? (
        <DataTable
          columns={[
            {
              key: 'user',
              header: 'User',
              render: (row) => (row.user ? `${row.user.firstName} ${row.user.lastName}` : '—'),
            },
            { key: 'action', header: 'Action' },
            { key: 'module', header: 'Module', render: (row) => row.module ?? '—' },
            {
              key: 'entity',
              header: 'Entity',
              render: (row) =>
                `${row.entityType ?? '—'} ${row.entityId ? `(${row.entityId.slice(0, 8)})` : ''}`,
            },
            { key: 'ipAddress', header: 'IP', render: (row) => row.ipAddress ?? '—' },
            {
              key: 'createdAt',
              header: 'Date',
              render: (row) => new Date(row.createdAt).toLocaleString(),
            },
          ]}
          rows={rows}
          onRowClick={(row) => void openRow(row)}
          footer={
            <Pagination
              page={page}
              total={total}
              onPageChange={setPage}
              label={`${total} events`}
            />
          }
        />
      ) : null}
      {selected ? (
        <ViewDrawer title={detailLoading ? 'Loading…' : selected.action} onClose={() => setSelected(null)}>
          <p>
            {selected.user?.email ?? 'System'} · {new Date(selected.createdAt).toLocaleString()}
          </p>
          <div className="diff">
            <div>
              <h3>Before</h3>
              <pre>{JSON.stringify(selected.oldValues ?? {}, null, 2)}</pre>
            </div>
            <div>
              <h3>After</h3>
              <pre>{JSON.stringify(selected.newValues ?? {}, null, 2)}</pre>
            </div>
          </div>
        </ViewDrawer>
      ) : null}
    </div>
  );
}
