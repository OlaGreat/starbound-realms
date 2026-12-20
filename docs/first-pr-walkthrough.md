# Your First PR: A Worked Example

This walkthrough follows one real open `good first issue` all the way from
finding it to opening a pull request. It uses
[issue #467 — "frontend: add a test for LoadingIndicator respecting a minimum
display duration to avoid flicker"](https://github.com/OlaGreat/starbound-realms/issues/467)
as the example. If that issue has already been closed by the time you read
this, the same steps apply to any issue labelled
[`good first issue`](https://github.com/OlaGreat/starbound-realms/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).

The short version of the project rules:

- Branch off `main`.
- Write the failing test **before** the implementation (TDD).
- Prove the test catches a deliberate bug (mutation testing).
- Open a PR against `OlaGreat/starbound-realms` with `Closes #<issue>` in the
  description.

See [`CONTRIBUTING.md`](../CONTRIBUTING.md) and
[`docs/engineering-guidelines.md`](engineering-guidelines.md) for the full
conventions.

---

## 1. Find and read the issue

Open the `good first issue` label and pick an unassigned issue. Read the whole
issue, including its acceptance criteria. For #467, the important parts are:

- `LoadingIndicator.tsx` may not have a minimum-display-time guard.
- If it is missing, add one with a test.
- Start with `frontend/src/components/LoadingIndicator.tsx` and its test file.

Before writing anything, inspect the current code. At the time of writing,
`LoadingIndicator` is a small presentational component that only renders its
`label`, and `LoadingIndicator.test.tsx` only checks that it announces that
label as a status. There is no flicker guard yet.

If the behavior already exists, say so on the issue instead of adding a
redundant change — see the `TEST_COVERAGE_FIXES.md` note in
[`CONTRIBUTING.md`](../CONTRIBUTING.md#common-gotchas).

---

## 2. Set up and branch

Follow [`docs/contributing.md`](contributing.md) to fork the repository, clone
your fork, and install dependencies. Then create a branch off `main` using the
naming convention from `CONTRIBUTING.md`:

```bash
git checkout main
git pull --ff-only
git checkout -b fix/loading-indicator-flicker
```

Use `fix/` for bug fixes, `feat/` for features, `docs/` for documentation,
and `refactor/` for refactors.

---

## 3. Write the failing test first (RED)

Decide what behavior you want before touching the implementation. A
`LoadingIndicator` is conditionally mounted by its parent, so the smallest
reusable fix is a hook alongside `LoadingIndicator` that keeps a loading flag
visible for at least `MIN_LOADING_DISPLAY_MS` once it has appeared.

Add this test to `frontend/src/components/LoadingIndicator.test.tsx` first:

```ts
import { render, screen, renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LoadingIndicator,
  MIN_LOADING_DISPLAY_MS,
  useMinimumDisplayDuration,
} from './LoadingIndicator';

describe('useMinimumDisplayDuration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a fast response visible for the minimum duration', () => {
    const { result, rerender } = renderHook(
      ({ isLoading }) => useMinimumDisplayDuration(isLoading),
      { initialProps: { isLoading: true } },
    );

    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(50);
    });
    rerender({ isLoading: false });
    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(MIN_LOADING_DISPLAY_MS - 50);
    });
    expect(result.current).toBe(false);
  });
});
```

Run just this test file:

```bash
cd frontend
pnpm exec vitest run src/components/LoadingIndicator.test.tsx
```

It should fail because `useMinimumDisplayDuration` and
`MIN_LOADING_DISPLAY_MS` are not exported yet. That failure is the RED step.

---

## 4. Make the smallest change that passes (GREEN)

In `frontend/src/components/LoadingIndicator.tsx`, add the constant and hook,
then use the hook in the component that renders the indicator. Keep each
function focused on one job:

```ts
import { useEffect, useRef, useState } from 'react';

export const MIN_LOADING_DISPLAY_MS = 300;

/** Keeps a loading state visible for at least `minimumMs` after it appears. */
export function useMinimumDisplayDuration(
  isLoading: boolean,
  minimumMs = MIN_LOADING_DISPLAY_MS,
): boolean {
  const [visible, setVisible] = useState(isLoading);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    if (isLoading) {
      shownAt.current = Date.now();
      setVisible(true);
      return;
    }
    if (!visible) return;

    const remaining = Math.max(0, minimumMs - (Date.now() - shownAt.current));
    const timer = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(timer);
  }, [isLoading, minimumMs, visible]);

  return visible;
}

export interface LoadingIndicatorProps {
  label?: string;
}

/** Shared visual and assistive loading status for asynchronous sections. */
export function LoadingIndicator({ label = 'Loading…' }: LoadingIndicatorProps) {
  return (
    <div className="loading-indicator" role="status" aria-live="polite" aria-label={label}>
      <span className="loading-indicator__spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
```

In a consumer (for example `AlliancePanel.tsx`), replace the raw loading flag
with the guarded one:

```ts
const showLoading = useMinimumDisplayDuration(isLoading);

if (showLoading) {
  return <LoadingIndicator label="Loading alliance data…" />;
}
```

If more components need the guard, update them in the same PR and keep the
tests focused on the behavior. Run the focused test again — it should now pass
(GREEN). Then run the broader checks used by CI:

```bash
pnpm exec prettier --check .
pnpm lint
cd frontend && pnpm test
cd frontend && pnpm exec tsc --noEmit
```

---

## 5. Mutation-test the new test

`CONTRIBUTING.md` requires confirming that a new test can actually fail. Break
the implementation on purpose — for example, change `remaining` to `0` so the
indicator hides immediately — run the focused test, and confirm it fails.
Revert the mutation and confirm the test passes again.

This is especially important for boundary logic such as minimum durations and
"one unit short" checks.

---

## 6. Commit and open the PR

Stage only your changes, commit with a Conventional Commit message, and push
the branch to your fork:

```bash
git add frontend/src/components/LoadingIndicator.tsx \
  frontend/src/components/LoadingIndicator.test.tsx \
  frontend/src/components/AlliancePanel.tsx
git commit -m "fix(frontend): enforce minimum LoadingIndicator display duration"
git push -u origin fix/loading-indicator-flicker
```

Open a pull request on GitHub:

- **Base repository/branch:** `OlaGreat/starbound-realms` / `main`
- **Head repository/branch:** `YOUR_USERNAME/starbound-realms` /
  `fix/loading-indicator-flicker`
- **Title:** a short summary, e.g.
  `fix(frontend): prevent LoadingIndicator flicker on fast responses`
- **Description:** use `.github/PULL_REQUEST_TEMPLATE.md`:
  - Start with `Closes #467`.
  - List the concrete changes.
  - List the commands you ran to verify the change.
  - Tick the TDD and mutation-testing checklist items.

CI will run formatting, linting, contract, SDK, backend, frontend, and
end-to-end checks. Wait for it to be green and respond to review comments on
the same branch; the PR updates automatically when you push.
