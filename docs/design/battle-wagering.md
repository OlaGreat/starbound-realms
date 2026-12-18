# Design proposal: spectator wagering on recorded battle replays (#373)

Status: **proposal, for discussion in issue #373.** Nothing here is implemented.

## Problem

`BattleReplayViewer.tsx` and `useBattleReplay.ts` let any player watch a
recorded battle's round-by-round fleet snapshots after the fact, but only
the two combatants have anything at stake. This proposes letting a
non-combatant place a resource wager on which side wins, before the battle
is scored.

## Wager window

A battle only becomes wagerable between the moment both fleets are deployed
at the same system (visible on-chain once both players have called
`deploy_fleet`) and the moment `resolve_battle` executes. Since resolution
in this codebase happens synchronously inside a single contract call
rather than after a visible delay, the practical window is: **between a
`"battle_pending"` event (proposed, emitted by a new `announce_battle`
call that either combatant may make once both fleets are deployed at the
same system) and the block in which `resolve_battle` lands.** Wagers must
close strictly before `resolve_battle`'s transaction executes — the
contract should refuse any `place_wager` call once a `BattleResult` for
that `(attacker, defender, system_id)` tuple already exists in storage.

## Escrowed stakes

A new `battle` contract function holds stakes, rather than `resources`,
since `resources` has no concept of a pending/contested balance and battle
already owns resolution timing:

```rust
// contracts/battle/src/lib.rs
pub fn place_wager(env: Env, bettor: Address, attacker: Address, defender: Address, system_id: u32, side: Address, amount: i128)
```

- `bettor.require_auth()`.
- `side` must be either `attacker` or `defender`.
- Transfers `amount` of the game's resource token from `bettor` to the
  battle contract's own address (held in escrow) via the same SAC-transfer
  pattern `resources` uses for burns.
- Recorded under `DataKey::Wager(attacker, defender, system_id, bettor)`.

Payout, triggered from inside `resolve_battle` after the winner is known:

```rust
pub fn claim_wager(env: Env, bettor: Address, attacker: Address, defender: Address, system_id: u32)
```

reads the matching `BattleResult`, and if the bettor's recorded `side`
equals the winner, pays out `amount * total_pool / winning_side_pool`
(pari-mutuel — see risk callout below) from escrow; otherwise the stake is
forfeit to the pool. `claim_wager` must be a separate call rather than an
automatic payout during `resolve_battle`, since the set of bettors is
unbounded and `resolve_battle` must stay within a single invocation's
resource limits.

## Failure modes and risk

- **No one bets against the favorite.** If a pool has bettors only on one
  side, that side's "pot" to split is just the bettors' own stakes back —
  pari-mutuel payout naturally degrades to a full refund rather than a
  windfall, so this is self-limiting and does not drain the resource
  supply. This must be implemented as pari-mutuel (bettors split the
  *losing* side's pool proportionally), not fixed-odds; fixed-odds against
  the house would let a run of favorites winning drain the resource supply
  with no offsetting burn. **Flagging explicitly: any fixed-odds or
  house-backed version of this feature is an economic risk and is out of
  scope for this proposal.**
- **Griefing via self-wagering.** A combatant wagering on their own battle
  (via an alt address) could attempt to manipulate confidence/odds display,
  though payout math itself isn't affected since it's pari-mutuel, not
  odds-based. Worth a follow-up check but not a blocker for the design.
- **Unbounded wager count per battle.** `claim_wager` being pull-based
  (bettor-initiated) avoids iterating all wagers inside `resolve_battle`,
  but storage for unclaimed wagers after a battle needs a pruning story —
  out of scope here, see `docs/design/` prune-related issues if any exist.

## Open questions for the issue thread

1. Is pari-mutuel payout (bettors split the losers' pool) acceptable, or is
   a different payout model wanted?
2. Should `announce_battle` be its own call, or should wagering simply be
   allowed any time both fleets are mutually deployed at the same system
   (removing the explicit announcement step)?
3. Where should unclaimed wager storage eventually be pruned?
