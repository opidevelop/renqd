# Renqd Season Simulator — MyRainboww source audit

Retrieved 2026-12-02 from the live public site, not from a historical fork.

- UI: https://myrainboww.github.io/Drag-Race-Simulator/index.html
- Runtime: https://myrainboww.github.io/Drag-Race-Simulator/javascript/index.js
- Runtime SHA-256: `cf97e23852974d4c019eca55b2e8d864ac5d17900fd50f8f3d5e5bc8408ec293`
- The live runtime contains 661 unique Queen records with seven skill values on a 0–15 scale.
- The original runtime is retained only in the working sandbox for analysis; Renqd uses a separately implemented engine and a derived ratings table with source attribution.

## Preserved Renqd product decisions

1. Keep the existing Renqd cast-selection architecture.
2. Keep the sequential, guided episode-card experience.
3. Keep the Renqd music catalog and audio-preview integration.
4. Keep manual overrides for challenge winner, lipsync winner, and bottom save; the bottom-save interaction must actually change the saved Queen and subsequent lipsync pair.
5. Keep Renqd persistence, track-record, export, and saved-season workflows unless a source rule requires a behavior change.

## Live source setup options

### Premiere format

- Normal Premiere
- Normal Premiere (No Elimination)
- Normal Premiere (Slayers)
- Normal Premiere (Late Entry)
- Double Premiere
- Double Premiere (No Elimination)
- Double Premiere (Talent Show)
- Double Premiere (Girl Groups)
- Porkchop Premiere
- Rate A Queen Premiere
- UK3 Premiere

### Returning format

- None
- Choose who returns
- Random queen returns
- Reading is Fundamental
- Remaining queens vote
- Conjoined Queens Makeover
- Queens of Comedy
- Reinas de la Comedia
- Kitty Girl Group
- Attention Girl Group
- Lip-Sync Smackdown
- LaLaPaRuZa
- Random return (randomly chooses a return format)

### Season format

- Regular
- Thailand's
- Teams
- Lipsync For Your Legacy
- Lipsync Assassin
- All Winners

### Finale format

- Top 5
- Top 4
- Top 3
- Top 2
- Teams Finale / Top 4 to Top 2
- Lip-Sync For The Crown
- Lip Sync for the Finale
- Jury Vote
- Random Finale

### Twists and toggles

- Disable Double Shantays and Sashays
- Challenge Riggory
- Lipsync Riggory
- Immunity
- Golden Beaver
- Fame Games
- LaLaPaRUZa Smackdown
- Slay Off Extravaganza
- Reunion Smackdown
- Chocolate Bar Twist: Random or Choosable
- Solid background

## Compatibility constraints verified in the live runtime

- Random Finale cannot be used with Teams season format.
- Random Returning cannot be used with Teams or All Winners.
- Lipsync For The Crown and Lipsync For Your Legacy / All Winners require at least four contestants.
- Teams requires an even cast, Teams Finale, and no incompatible special premiere, return format, or twist.
- Double Premiere variants, Porkchop, and Rate A Queen require at least ten contestants.
- Top 5 finale with a double-premiere format requires at least twelve contestants.
- UK3 Premiere and Late Entry Premiere require at least six contestants.
- Slayers Premiere is only supported with Regular season format.
- Conjoined Queens, Queens of Comedy, Reinas de la Comedia, Kitty Girl Group, and Attention Girl Group return challenges require at least ten contestants.
- Reading is Fundamental requires at least nine contestants and is incompatible with Fame Games.
- Immunity and Golden Beaver are mutually exclusive.
- All Winners requires at least eight contestants and Lip-Sync For The Crown; it rejects special premieres, most returning formats, Fame Games, Chocolate Bar, Slay Off, and Reunion Smackdown.

Renqd surfaces invalid combinations before starting instead of silently resetting the user's selected options.

## Seven Queen skills and scoring

The live Queen profile uses Acting, Comedy, Dance, Design, Improv, Runway, and Lipsync (0–15).

The source uses lower-is-better challenge/runway scores:

- Single-skill challenges: random integer 15–35 minus the matching skill.
- Combined challenges: random integer 25–45 minus the sum of their matching skills.
- Snatch Game: Improv + Comedy.
- Rusical / Music Video: Dance + Lipsync.
- Ball / Makeover: Design + Runway.
- Roast / comedy / advert: Comedy + Acting.
- Choreo / Rumix / girl groups: Dance + Improv (some group formats also include Comedy).
- Talent Show uses a random performance score rather than a single skill.
- Runway score: random integer 12–35 minus Runway.
- Challenge Riggory removes the favoritism adjustment when combining challenge and runway scores.
- Lipsync score is random 0–Lipsync, adjusted by favoritism/unfavoritism unless Lipsync Riggory is enabled.

## Episode and twist flow

- Episodes always include a mini challenge unless a special event suppresses it.
- A main challenge is selected from the source challenge pool, with challenge counters limiting repeated special challenges.
- Runway and judging follow the maxi challenge.
- Regular format uses a challenge winner/high placements and a bottom group; Golden Beaver can save one of the bottom three before the lipsync.
- Immunity awards a potion to the top Queen during its active early-season window. The holder can use it to save herself or another Queen.
- Golden Beaver is active only during its early-season window and is incompatible with Immunity.
- Double Shantay/Sashay outcomes are possible unless disabled; double sashay requires a larger remaining cast and very poor lipsync scores.
- Chocolate Bar is assigned to one Queen before the season (randomly or by user choice); if that Queen is eliminated, the bar can save her.
- All Winners runs a stars-based season without normal eliminations and ends on its own episode-count schedule.
- Thailand's and Lipsync For Your Legacy use top-two / bottom-two lipsync structures; Lipsync Assassin introduces an external assassin and changes the elimination decision.
- Teams uses paired teams and has stricter compatibility rules.
- Fame Games triggers immediately before the finale threshold and brings eliminated contestants back for a runway/lipsync result.
- LaLaPaRUZa Smackdown triggers around the halfway point of eliminations; Slay Off triggers at eight remaining contestants; Reunion Smackdown is post-finale.
- Reading is Fundamental is a mid-season reading challenge involving eliminated contestants and can return a contestant.
- Returning formats use format-specific trigger points: random/choose/vote returns occur probabilistically before the final stretch; several challenge returns trigger around half the original cast; Lip-Sync Smackdown triggers at the finale threshold; LaLaPaRuZa triggers around the midpoint.

## Renqd-specific UX implementation rules

- Every episode step must be navigable as a card and persistable; going back must not silently mutate results.
- Manual challenge winner selection must be restricted to the eligible top placements and update the episode record.
- Manual lipsync selection asks for the winner, not the eliminated Queen; elimination is the opposite contestant unless a double outcome or Chocolate Bar changes it.
- Manual bottom save must select one of the eligible bottom-three Queens, remove her from the lipsync pair, and update the track record.
- A double shantay saves both lipsync contestants; a double sashay eliminates both. Never store or display only one eliminated ID when the outcome is double.
- Music preview failure must not block a user from completing a manually judged lipsync.
- The finale format determines the finalist threshold and finale path; no separate user-entered finalist count or arbitrary episode count.
- The source's special events must be visible as dedicated guided cards, not hidden side effects.

## Asset note

The source site serves stage/werkroom, Chocolate Bar, and lipsync-event imagery from its `image/` directory. Selected scene assets are included in Renqd with source attribution for the requested visual direction. The source repository does not expose a clear reuse licence; production redistribution rights remain to be confirmed by the project owner.

## Implementation checkpoint — 2026-12-02

Implemented in the Renqd feature branch:
- Dedicated simulation engine and a 0–15 seven-skill model (Acting, Comedy, Dance, Design, Improv, Runway, Lipsync), with source-stat matching and explicit balanced fallback for unmatched/custom queens.
- Challenge/runway/lipsync performance scoring, riggory controls, manual challenge winner, manual lipsync winner, bottom-three save selection, double shantay/sashay handling, chocolate bar save resolution.
- Sequential episode cards, music preview with no-preview fallback, double premiere groups, Porkchop lipsync tournament, late entry, no-elimination premiere variants, returning-queen card, LaLaPaRUZa return, Fame Games, Slay Off episode hook, Reunion Smackdown, Jury Vote and Lipsync For Your Legacy elimination choice.
- Finale format selection is resolved and persisted; jury ballot uses two ranked preferences (2 points and 1 point).
- Engine verification script and Next.js build pass.

Still requiring a dedicated implementation/verification pass before claiming full parity:
- Teams season format and its team-based judging/elimination.
- Lipsync Assassin flow, including assassin pool and bottom-two voting/choice branches.
- Exact Rate-A-Queen and UK3 premiere scoring/round structure.
- Full All Winners star/platinum-plunger mechanics and exact finale tie-breaks.
- Full LaLaPaRUZa/Slay Off tournament bracket details against the current live source.
- Browser-level end-to-end testing of every setting combination and saved-session restoration.

Asset rights note: the visual reference repository had no LICENSE file. See public/images/drag-race/ATTRIBUTION.txt; do not publish those assets until rights are confirmed.


## Implementation checkpoint — 2026-12-02 (follow-up)

- Added source-stat regression coverage across the imported queen profiles and challenge kinds.
- Added the dedicated Lipsync Assassin battle scoring helper, including both competitors' favouritism/unfavoritism modifiers, and a manual elimination decision.
- Added team-aware challenge ranking and team finale grouping; added All Winners star award and Platinum Plunger decision state.
- Added two-round bracket handling for Lip-Sync For The Crown / Lip-Sync For The Finale, with persisted semifinal winners and separate music tracks.
- Added a blocking Platinum Plunger card and persisted its one-use-per-queen state.
- Local checks passed: engine regression script, TypeScript, `git diff --check`, and full Next.js production build.
- Remaining caveat: the live MyRainboww repository source for its latest features is not accessible; full parity for undocumented live-only twists cannot be asserted without the updated source archive or further black-box test cases.


## Implementation checkpoint — 2026-12-05 (Renqd corrections)

Applied on `main`:
- Rate-A-Queen cover endpoint now redirects to the original poster URL of the first selected season; it no longer composes a branded SVG or overlays text.
- Reveal cover headline explicitly uses white text so it remains legible over the dark cover scene.
- Builder catalog and selected-item regions disable browser scroll anchoring, preventing dynamic list-height changes from moving the viewport during selection toggles.
- Season Simulator stage step cards now retain an opaque dark surface while keeping the flat, gradient-free stage treatment and white text.
- Manual challenge-winner candidates are derived only from the actual WIN/HIGH placement IDs; a four-Queen cast can no longer accidentally include a BOTTOM Queen.
- No-elimination episodes now store only WIN/HIGH/SAFE placements, consistent with the empty bottom list and NO_ELIMINATION outcome.
- Teams ranking now treats a two-team episode as winner vs. losing team, with no overlapping HIGH team. Three-team and four-team placement logic is kept distinct.
- Added engine regression assertions for four-Queen winner eligibility and two-/three-team placement disjointness.

Verification boundary:
- These changes were prepared against the current `main` source. The repository connector does not provide a local checkout or a shell in which to run Next.js, TypeScript, ESLint, or browser tests. The GitHub Actions checks must therefore be inspected after the commit.
- Full MyRainboww parity is not claimed. The audit above already identifies remaining format-specific gaps; the source runtime hash recorded there is from 2026-12-02 and must be refreshed before treating it as the definitive current source.
- Teams elimination/lipsync behavior, exact Rate-A-Queen and UK3 round/scoring rules, Lipsync Assassin branches, All Winners star/Platinum Plunger rules, return-format trigger thresholds, finale tie-breaks, and browser-level save/restore still require dedicated source-backed verification.
