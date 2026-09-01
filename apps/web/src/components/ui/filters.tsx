'use client';

import { Search } from 'lucide-react';
import type { ReactNode } from 'react';

export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder: string;
}) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSubmit?.()}
      />
    </label>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="toolbar">{children}</div>;
}

export function Pagination({
  page,
  pageSize = 20,
  total,
  onPageChange,
  label,
}: {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize) || 1);
  return (
    <div className="pagination">
      <span>{label ?? `${total} records`}</span>
      <div className="pagination-actions">
        <button className="btn" type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </button>
        <span className="pagination-page">
          {page} / {pageCount}
        </span>
        <button
          className="btn"
          type="button"
          disabled={page >= pageCount || total === 0}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
