import { useState, type ReactNode } from 'react';
import { Filter } from 'lucide-react';
import './statusFilter.scss';

export function matchesStatus(item: { is_active?: unknown }, status: string) {
  if (!status) return true;
  const active = !(item.is_active === 0 || item.is_active === false || item.is_active === '0');
  return status === 'active' ? active : !active;
}

export default function StatusFilter({
  value,
  onChange,
  options,
  count,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  options?: { value: string; label: string }[];
  count?: number;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const shown = count ?? (value ? 1 : 0);
  const choices = options || [
    { value: '', label: 'All status' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
  ];

  return (
    <div className="page-filter">
      <button
        type="button"
        className={`page-filter-btn ${shown ? 'is-on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Filter size={15} />
        Filter{shown ? ` · ${shown}` : ''}
      </button>
      {open && (
        <>
          <select
            className="page-filter-select"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Filter"
          >
            {choices.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {children}
        </>
      )}
    </div>
  );
}
