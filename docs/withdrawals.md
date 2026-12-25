# Withdraw or disqualify

A user's request (2026-12-24): when an entry can't take part after it
qualified (a song the organiser couldn't find, a scandal), take it out without
redoing the stages. The entry leaves a stage that hasn't started; the next in
line from the stage it qualified from takes its place by default, or the
place stays empty. Its results so far stay.

## 1. Where it is

- **The simulation's ⋯ menu**, "Withdraw or disqualify…" (`SimHeader`):
  shown while any stage after the one on the board has entries. The dialog
  lists every such stage's entries, grouped by stage.
- **The stage setup's running order**, the Order menu's last item,
  "Withdraw an entry…" (`RunningOrderTab` `onWithdraw`): only for the next
  stage of a running show (`currentSetupStageType === 'next'`), and the
  dialog lists that stage only. The first stage's setup has none: its
  line-up is the setup's, edited in the hub.

Not offered in a replay (a saved contest in presentation mode or a real
show, `canWithdrawOnBoard`): their votes are fixed. Not offered for the stage
on the board, even before its first points: its votes are drawn when it
starts. Undo back to the previous stage's results, then withdraw.

The dialog (`components/withdraw/WithdrawEntryModal.tsx`, opened through
`state/withdrawStore.ts`, mounted in `EventSetupModal` beside What if…):

- **Entry**: the select, with a "Choose an entry" line first (a nameless
  group: `CustomSelect` draws no header for a group without a label).
- **Its place in the <stage>**: "<next in line> takes it" (the default, with
  its place in the stage it comes from), or "Leave it empty" (disabled when
  the stage would keep fewer than `MIN_STAGE_ENTRIES` = 2). A pre-qualified
  entry, or one whose stage has no one left, gets a line saying so instead of
  the first choice.
- **Shown as**: Withdrawn / Disqualified. Only the word changes: the toast,
  and the points box (below).
- **<country> still votes**: on by default (the Netherlands' juries and
  televote still counted in the 2024 final).

The button reads Withdraw or Disqualify. The toast says what happened, with
Undo (only while nothing else changed on the board).

## 2. The rules (`state/scoreboard/withdrawal.ts`, tested)

- **Which stages**: every stage after the one on the board
  (`getWithdrawableStages`). If the stage on the board is over and Continue
  hasn't sent its qualifiers on yet, they count as sent
  (`stagesWithQualifiersSent`, the same `distributeQualifiers` as
  `prepareForNextStage`), so a semi's qualifiers can be withdrawn from the
  final right on the results.
- **Where it qualified from** (`findQualifiedFrom`): the finished stage that
  qualifies to the target and whose own copy of the entry has its id in
  `qualifiedFromStageIds`. None for a pre-qualified entry.
- **The next in line** (`findNextInLine`): that stage ranked as the board
  ranks it (`createStageComparator`, its ballots breaking ties), the first
  entry that went on nowhere, isn't in the target already and wasn't
  withdrawn itself. With rank-based targets (places 11–20 to a second chance
  stage) it's the best one that went nowhere.
- **`withdrawEntry`** returns the new stages:
  - the target: the replacement in the entry's place (a new entry, no
    points) and in its running-order slot; without one, the entry leaves and
    a first half it was in shrinks (`firstHalfSize`). Voters the stage holds
    already: a silent entry leaves them (and `voterChannels`), a replacement
    joins them if the entry was one. A `StageWithdrawal` is added to
    `stage.withdrawals`: `{ code, label, fromStageId?, replacedBy?, votes }`;
  - the stage it came from: the entry loses that stage's id from
    `qualifiedFromStageIds` and the replacement gains it, so the board shows
    the right qualifiers. Points stay;
  - Pick qualifiers mode's `qualificationOrder`: the replacement takes the
    entry's number.
- **Voters settled later** (`getDefaultStageVoters`, the stage setup and
  Quick result): `applyWithdrawalsToVoters` takes out the ones that don't
  vote and keeps the ones that do (a semi's default voters are its entries,
  which they no longer are).
- **A replay** sends the qualifiers on again: `distributeQualifiers` skips
  codes in the target's `withdrawals`, and the saved target already holds the
  replacement.

`state/withdrawEntryOnBoard.ts` writes it to the store: sends a finished
stage's qualifiers on first if needed (`prepareForNextStage`), applies
`withdrawEntry`, and pushes the board as it was before as one undo step (the
history paused meanwhile, as Quick result does).

## 3. Where it shows

- **The points box**: in the stage it qualified from, once over, the entry
  shows WD or DQ where its points were (`useQualificationStatus` →
  `nqLabel`, `PointsSection`), dimmed like a non-qualifier. In the final's
  "show non-qualifiers" view, the same word replaces NQ. Share images use the
  same hook.
- **The stage setup** of the target: the running order has the replacement
  in the slot (`applyWithdrawalsToOrder` on the saved order). Withdrawn while
  the setup is open, a draft the user already reordered keeps their order
  (`reconcileRunningOrder`); the voters draft is reset from the stage.
- **Stats** count who sang: the backend's `semiQualifications` reads the
  final's entries, so a withdrawn qualifier counts as not qualified and its
  replacement as qualified. No backend change.

## 4. Saving

`simulation.stages[].withdrawals` in the snapshot (both the full and the
`isSameAsSetup` forms), read back with `readWithdrawals`, which keeps only
well-formed entries. The backend stores the snapshot as is.

## 5. Not yet

- Withdrawing from the stage on the board before its first points (it would
  need its ballots redrawn, or shifted up when hand-made).
- The label anywhere but the points box and the toast (stats tables, share
  captions).
- Withdrawals between editions are Next year's "Changes in who takes part"
  (`event-setup-hub-and-design-tokens.md` §8).
