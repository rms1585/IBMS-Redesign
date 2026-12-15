import { Children, isValidElement, useMemo, useState } from 'react';
import { ButtonBase, TableCell } from '@mui/material';
import { dayKey } from '../demo/format';
import { Sort19Icon, Sort91Icon, SortAZIcon, SortUnsortedIcon, SortZAIcon } from './icons';
import { useT } from '../i18n/LanguageContext';

// Sortable table headers (product owner, 2026-12-15). Every column with a label sorts: one click ascending, a second
// descending, a third back to the order the screen chose. Cells render JSX, so the value is read from the cell's text
// unless a column gives its own `sortValue(row)`; `sortable: false` opts a column out.

const visuallyHidden = { position: 'absolute', width: 1, height: 1, margin: -1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

// Props that carry a cell's visible words when a component has no children (StatusPill's `word`, for example).
const TEXT_PROPS = ['word', 'label', 'value', 'title', 'status'];

export function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (isValidElement(node)) {
    const { children } = node.props;
    if (children != null) return Children.toArray(children).map(textOf).join(' ');
    const prop = TEXT_PROPS.find((k) => typeof node.props[k] === 'string' || typeof node.props[k] === 'number');
    return prop ? String(node.props[prop]) : '';
  }
  return '';
}

const EMPTY = /^[\s–—-]*$/;
const DATE = /^\d{4}-\d{2}-\d{2}/;
const DURATION = /^(\d+\s*d)?\s*(\d+\s*h)?\s*(\d+\s*min)?(\s+ago)?$/;
// One number with an optional currency before and a unit after (৳1,200 · 6,230 kg · 10 t), never "2026/601/08841".
const NUMBER = /^[^\d-]{0,4}(-?[\d,]+(?:\.\d+)?)[^\d]*$/;

// Turns cell text into something comparable: a date string, a number (minutes for durations), or plain text.
function keyOf(raw) {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim().replace(/^Today\b/, dayKey());
  if (EMPTY.test(text)) return { kind: 'empty' };
  if (DATE.test(text)) return { kind: 'number', value: text };
  const dur = text.match(DURATION);
  if (dur && /\d/.test(text)) {
    const n = (re) => Number(text.match(re)?.[1] ?? 0);
    return { kind: 'number', value: n(/(\d+)\s*d/) * 1440 + n(/(\d+)\s*h/) * 60 + n(/(\d+)\s*min/) };
  }
  const num = text.match(NUMBER);
  if (num) return { kind: 'number', value: Number(num[1].replace(/,/g, '')) };
  return { kind: 'text', value: text };
}

function compare(a, b) {
  if (a.kind === 'empty' || b.kind === 'empty') return 0;
  if (typeof a.value === 'number' && typeof b.value === 'number') return a.value - b.value;
  return String(a.value).localeCompare(String(b.value), undefined, { numeric: true, sensitivity: 'base' });
}

// `valueOf(column, row)` gives the cell's raw value; the hook returns the rows in order plus header props per column.
export function useTableSort(rows, columns, valueOf) {
  const [sort, setSort] = useState(null);
  const keyed = useMemo(() => {
    if (!sort) return null;
    const column = columns.find((c) => c.label === sort.label);
    if (!column) return null;
    const raw = (r) => (column.sortValue ? column.sortValue(r) : valueOf(column, r));
    return rows.map((r, i) => ({ r, i, k: keyOf(typeof raw(r) === 'object' ? textOf(raw(r)) : raw(r)) }));
  }, [rows, columns, sort, valueOf]);

  const sorted = useMemo(() => {
    if (!keyed) return rows;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...keyed].sort((x, y) => {
      // Empty cells always go last, whichever way the column is sorted.
      if (x.k.kind === 'empty' || y.k.kind === 'empty') return (x.k.kind === 'empty') - (y.k.kind === 'empty') || x.i - y.i;
      return compare(x.k, y.k) * dir || x.i - y.i;
    }).map((x) => x.r);
  }, [keyed, rows, sort]);

  // Numbers and dates show 1→9 icons, words show A→Z, judged from the column's first filled cell.
  const kindOf = (column) => {
    const first = rows.map((r) => keyOf(textOf(column.sortValue ? column.sortValue(r) : valueOf(column, r)))).find((k) => k.kind !== 'empty');
    return first?.kind === 'number' ? 'number' : 'text';
  };

  const headProps = (column) => {
    if (!column.label || column.sortable === false || rows.length < 2) return null;
    const dir = sort?.label === column.label ? sort.dir : null;
    return {
      dir,
      kind: kindOf(column),
      onSort: () => setSort(dir === 'asc' ? { label: column.label, dir: 'desc' } : dir === 'desc' ? null : { label: column.label, dir: 'asc' }),
    };
  };

  return { rows: sorted, headProps };
}

// A header cell whose words and icon are one button; aria-sort tells screen readers the current order.
export function SortHeadCell({ sort, align, sx, children }) {
  const t = useT();
  if (!sort) return <TableCell align={align} sx={sx}>{children}</TableCell>;
  const { dir, kind, onSort } = sort;
  const Icon = !dir ? SortUnsortedIcon : kind === 'number' ? (dir === 'asc' ? Sort19Icon : Sort91Icon) : dir === 'asc' ? SortAZIcon : SortZAIcon;
  const next = dir === 'asc' ? t('Sort descending') : dir === 'desc' ? t('Clear sorting') : t('Sort ascending');
  return (
    <TableCell align={align} sx={sx} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}>
      <ButtonBase
        onClick={onSort}
        sx={{
          gap: 0.5,
          font: 'inherit',
          color: dir ? 'text.primary' : 'inherit',
          borderRadius: 0.5,
          flexDirection: align === 'right' ? 'row-reverse' : 'row',
          '& .sort-icon': { color: dir ? 'primary.main' : 'grey.400', transition: 'color 150ms' },
          '&:hover .sort-icon': { color: dir ? 'primary.dark' : 'grey.600' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <span>{children}</span>
        <Icon className="sort-icon" sx={{ fontSize: 16 }} aria-hidden />
        <span style={visuallyHidden}>{`, ${next}`}</span>
      </ButtonBase>
    </TableCell>
  );
}
