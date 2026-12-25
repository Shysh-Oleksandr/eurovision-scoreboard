# On a combined stage, the halves decide the combined ballot

A combined stage gives one ballot per country, made from that country's jury and televote halves by points added (Eurovision 2009–2012) or ranks added (2013–2015). The app always works the combined ballot out from the halves: when votes are drawn, after a hand edit, after an import and when the method changes. It also keeps, for each half, the order of the songs that half gave no points to, because ranks added counts every place. Before this, the combined ballot was a channel of its own, and the stored halves were unrelated random ballots kept only so Save would accept the stage. The stats then showed halves that hadn't made the ballot, and edits to a half changed nothing.

## Considered options

- **Keep the combined ballot in charge, and make the halves agree with it only when drawn.** Rejected: edits to a half would still not count, and every way of making votes would have to keep the two in step.
- **Store only each half's 12–1 ballot.** Rejected: ranks added needs every place, so after an edit or a reload the ballot couldn't be rebuilt, and a redrawn tail would change it.

## Consequences

- **Two states.** A combined stage's votes either come from halves (`fromHalves`) or were made directly.
  - Every way of making ballots directly removes the halves: Totals, Rank, a Combined spreadsheet section, presets, a hand pick on the board, "Set by hand" and real-show replays.
  - The stats split jury and televote only when the halves are there.
- **Old contests.** Contests saved before this change have halves without the `fromHalves` mark. The app ignores those halves and doesn't save them again. Their combined ballots, and so their results, stay as saved.
- **Opting out.** Non-core features that would need complicated code to handle halves may opt out of combined stages, as long as users are told: the control stays visible and disabled, with a line saying so. This covers four features:
  - several points to one entry;
  - Rank and Totals for a single half;
  - presets beyond the combined ballots;
  - any screen for the order of unpointed songs.
