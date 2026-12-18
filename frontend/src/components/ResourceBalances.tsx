import { useEffect, useRef, useState } from 'react';
import { ResourceType } from '@starbound-realms/sdk';
import { ResourceBalances as Balances } from '../hooks/useResourceBalances';

const RESOURCES: { type: ResourceType; code: string }[] = [
  { type: 'Iron', code: 'IRON' },
  { type: 'Energy', code: 'NRGY' },
  { type: 'Plasma', code: 'PLSM' },
];

const styles: Record<string, React.CSSProperties> = {
  panel: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '1.5rem',
    marginTop: '1rem',
  },
  title: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text)',
    marginBottom: '1rem',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '0.75rem',
  },
  cell: {
    textAlign: 'center',
    fontSize: '0.8rem',
    color: 'var(--text-muted)',
  },
  amount: {
    fontSize: '1.3rem',
    fontWeight: 700,
    color: 'var(--text)',
    display: 'block',
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
  },
};

export interface ResourceBalancesProps {
  balances: Balances | null;
}

/** Shows the connected player's resource balances, next to where resources get spent. */
export function ResourceBalances({ balances }: ResourceBalancesProps) {
  const prevBalancesRef = useRef<Balances | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (!balances) {
      prevBalancesRef.current = null;
      return;
    }
    const prev = prevBalancesRef.current;
    prevBalancesRef.current = balances;
    if (!prev) return;

    const deltas = RESOURCES.map(({ type }) => {
      const diff = balances[type] - prev[type];
      if (diff === 0n) return null;
      return `${diff > 0n ? '+' : ''}${diff.toString()} ${type}`;
    }).filter((part): part is string => part !== null);

    if (deltas.length > 0) {
      setAnnouncement(deltas.join(', '));
    }
  }, [balances]);

  if (!balances) {
    return null;
  }

  return (
    <div style={styles.panel}>
      <div style={styles.title}>Your Resources</div>
      <div style={styles.grid}>
        {RESOURCES.map(({ type, code }) => (
          <div key={type} style={styles.cell}>
            <span style={styles.amount}>{balances[type].toString()}</span>
            {code}
          </div>
        ))}
      </div>
      <div role="status" aria-live="polite" style={styles.srOnly}>
        {announcement}
      </div>
    </div>
  );
}
