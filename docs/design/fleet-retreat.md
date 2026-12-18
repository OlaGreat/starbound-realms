# Design proposal: fleet retreat / partial withdrawal before battle resolution (#372)

Status: **proposal, for discussion in issue #372.** Nothing here is implemented.

## Problem

Once `deploy_fleet` (`contracts/fleet/src/lib.rs`) sends a fleet to a system,
it is fully committed to whatever battle happens there. `resolve_battle`
(`contracts/battle/src/lib.rs`) only ever sees the fleet as it stood at
deploy time. A player who realizes they are outmatched, or who wants to
preserve part of a fleet for a different front, has no way to pull units
back before the fight is scored.

## Proposed storage

```rust
// contracts/fleet/src/lib.rs
pub struct PendingRetreat {
    pub fraction_bps: u32,     // basis points of the fleet being withdrawn, e.g. 5000 = 50%
    pub requested_at: u64,     // ledger timestamp retreat() was called
}
```

Stored per player under a new `DataKey::Retreat(Address)`, alongside the
existing `DataKey::Deployed(Address)` marker. Presence of the key means a
retreat is pending for that player's deployed fleet.

## Proposed interface

```rust
// contracts/fleet/src/lib.rs
pub fn request_retreat(env: Env, player: Address, fraction_bps: u32)
```

Behaviour:

1. `player.require_auth()`, contract not paused.
2. Fleet must be deployed (same check as `move_fleet`).
3. `fraction_bps` must be in `1..=10_000`; panic otherwise.
4. Store a `PendingRetreat { fraction_bps, requested_at: env.ledger().timestamp() }`.
5. Publish `("retreat_req", player)` with `fraction_bps`.

```rust
// contracts/battle/src/lib.rs
pub fn resolve_battle(env: Env, attacker: Address, defender: Address, system_id: u32) -> u64
```

`resolve_battle` gains a cross-contract read at the top: it calls a new
`fleet` view, `get_pending_retreat(player) -> Option<PendingRetreat>`, for
whichever side initiated the request. If present and `requested_at` is at
least `RETREAT_DELAY_LEDGERS` (proposed: 1 ledger — see open question 1)
before the current ledger, the retreating side's fleet strength used in
combat math is scaled down by `fraction_bps`, and the withdrawn units are
excluded from `apply_battle_losses` entirely (they neither fight nor can be
lost). The `PendingRetreat` entry is cleared by `fleet.apply_battle_losses`
(called by the battle contract, which already has authority to mutate
fleet state) once resolution completes, regardless of outcome.

## Penalty

A retreat is not free — the proposal applies a flat **upkeep surcharge**:
`deduct_upkeep`'s next call charges an extra `RETREAT_PENALTY_BPS` (proposed:
10%) of the current upkeep for any player with a `PendingRetreat` entry still
present at the time upkeep is deducted, in addition to clearing the entry.
This reuses the existing upkeep flow (`burn_upkeep_cost`) rather than adding
a new resource-burn path.

## Interaction with `deduct_upkeep`

`deduct_upkeep` must check for a pending retreat *before* computing upkeep
on the current (pre-retreat) fleet size, so the surcharge above is correct
even if upkeep is deducted in the same ledger the retreat resolves.

## Open questions for the issue thread

1. Should there be a minimum delay between `request_retreat` and resolution
   (to stop a last-second retreat call made after seeing an unfavorable
   matchup), and if so, how many ledgers?
2. Should a player be allowed to call `request_retreat` more than once
   before resolution, overwriting the pending fraction, or should the first
   call lock it in?
3. This explicitly requires coordinated changes across the `fleet` and
   `battle` contracts (a new cross-contract read and a new clear-on-resolve
   call) — confirm that's acceptable scope for one issue or should it be
   split per-contract.
