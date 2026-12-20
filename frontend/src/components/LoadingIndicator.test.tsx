import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadingIndicator } from './LoadingIndicator';

describe('LoadingIndicator', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces its visible label as a status', () => {
    render(<LoadingIndicator label="Loading fleet…" />);

    expect(screen.getByRole('status')).toHaveAccessibleName('Loading fleet…');
    expect(screen.getByText('Loading fleet…')).toBeInTheDocument();
  });

  it('stays visible for at least minDurationMs to prevent flicker on fast responses', () => {
    vi.useFakeTimers();

    const { rerender } = render(
      <LoadingIndicator label="Syncing galaxy…" active={true} minDurationMs={300} />,
    );
    expect(screen.getByRole('status')).toBeInTheDocument();

    // Fast response completes after 50ms: indicator must remain visible for the remaining 250ms.
    act(() => {
      vi.advanceTimersByTime(50);
    });
    rerender(<LoadingIndicator label="Syncing galaxy…" active={false} minDurationMs={300} />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('does not render initially when active is false', () => {
    render(<LoadingIndicator label="Idle…" active={false} minDurationMs={300} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
