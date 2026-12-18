# Your first PR, from issue to test

## Pick a task

Start with the [open good first issues](https://github.com/OlaGreat/starbound-realms/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
Check for an assignee, an active discussion or a linked PR before you begin.
We'll use [#465](https://github.com/OlaGreat/starbound-realms/issues/465),
which asks for a timeout test in the SDK. If it's taken, follow the same steps on another issue.

## Branch from main

Follow [Local Setup](../CONTRIBUTING.md#local-setup) to clone your fork and install dependencies.
From the repository root, start a branch and run the existing error tests.

```sh
git switch main
git pull --ff-only
git switch -c test/sdk-timeout
cd sdk
pnpm test src/errors.test.ts
```

## Write the test first

In [`src/errors.test.ts`](../sdk/src/errors.test.ts), import
`withRetry` from `./client.js`. The suite already imports `NetworkError` and
`isTransientNetworkError`. Add a case inside the classifier's `describe` block.

```ts
it('reports a connection timeout as a network error after the last attempt', async () => {
  const timeout = new Error('connect ETIMEDOUT');
  expect(isTransientNetworkError(timeout)).toBe(true);
  await expect(
    withRetry(() => Promise.reject(timeout), { maxAttempts: 1 })
  ).rejects.toBeInstanceOf(NetworkError);
});
```

Run `pnpm test src/errors.test.ts` again. The classifier returns a boolean.
[`withRetry`](../sdk/src/client.ts) turns a transient failure into a typed error
after the last attempt. One attempt exercises that path without a network call or a delay.

For a new behavior, check that the test fails for the expected reason, make the
smallest change to pass and refactor while it stays green. Here the behavior
already exists, so check the test with a temporary mutation. Remove just
`msg.includes('etimedout') ||` from [`src/errors.ts`](../sdk/src/errors.ts).
Confirm the test fails, put that line back and rerun it. Keep the mutation out of the PR.

## Check and submit

Run the SDK suite, then inspect the diff from the repository root.

```sh
pnpm test
cd ..
git diff --check
git diff
git add sdk/src/errors.test.ts
git commit -m "test(sdk): cover connection timeouts"
git push -u origin test/sdk-timeout
```

Open a PR from your branch to `OlaGreat/starbound-realms:main`. Fill in the
[PR template](../.github/PULL_REQUEST_TEMPLATE.md), describe the failure you
simulated and list the checks you ran. Include `Closes #465` only if you resolved
that issue. Check CI before requesting review and push any follow-up changes to the same branch.
