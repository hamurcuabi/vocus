'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Click-outside / Escape aware popover anchored to its trigger. */
export function Popover({
  trigger,
  children,
  align = 'left',
  side = 'bottom',
  width = 'w-60',
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'left' | 'right';
  side?: 'top' | 'bottom';
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} ${side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${width} rounded-xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/40 p-1.5 z-40 animate-fade-in-up`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function FilterButton({
  label,
  count,
  open,
  onClick,
}: {
  label: string;
  count?: number;
  open: boolean;
  onClick: () => void;
}) {
  const active = !!count;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm border transition-colors whitespace-nowrap ${
        active
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-slate-100'
      }`}
    >
      {label}
      {active && <span className="text-[11px] font-semibold px-1.5 rounded bg-emerald-500/20">{count}</span>}
      <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}

export interface FilterOption<T> {
  value: T;
  label: string;
  count?: number;
  dot?: string;
}

/** Multi-select filter: a button that opens a checklist with counts. */
export function MultiSelectFilter<T extends string | number>({
  label,
  options,
  selected,
  onChange,
  emptyText = t('Seçenek yok'),
}: {
  label: string;
  options: FilterOption<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
  emptyText?: string;
}) {
  const toggleValue = (v: T) => onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v]);
  return (
    <Popover
      trigger={({ open, toggle }) => <FilterButton label={label} count={selected.length} open={open} onClick={toggle} />}
    >
      {() => (
        <div role="listbox" aria-multiselectable="true" aria-label={label}>
          {options.length === 0 && <div className="px-2.5 py-2 text-sm text-slate-500">{emptyText}</div>}
          <div className="max-h-72 overflow-y-auto">
            {options.map((o) => {
              const isOn = selected.includes(o.value);
              return (
                <button
                  key={String(o.value)}
                  type="button"
                  role="option"
                  aria-selected={isOn}
                  onClick={() => toggleValue(o.value)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      isOn ? 'bg-emerald-500 border-emerald-500' : 'border-slate-600'
                    }`}
                  >
                    {isOn && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                  </span>
                  {o.dot && <span className={`w-2 h-2 rounded-full ${o.dot}`} />}
                  <span className="flex-1 text-left truncate">{o.label}</span>
                  {o.count !== undefined && <span className="text-xs text-slate-500 tabular-nums">{o.count}</span>}
                </button>
              );
            })}
          </div>
          {selected.length > 0 && (
            <div className="border-t border-slate-800 mt-1 pt-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-100 hover:bg-slate-800 text-left"
              >
                {t('Seçimi temizle')}
              </button>
            </div>
          )}
        </div>
      )}
    </Popover>
  );
}
