# WhatsNext Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use `- [ ]` syntax for tracking.

**Goal:** Build WhatsNext, a Moss tool for collective prioritization. A small group scores a short list of items inside frames. Each person scores alone first. Then the group sees where it agrees and disagrees.

**Architecture:** One Holochain DNA holds rounds, items, frames, scores and allocations as public entries joined by links. A Svelte 5 UI hides other people's scores by stage and computes all statistics in a pure TypeScript module. Peers signal each other after a write, and the UI also refetches on a timer. Steward rights come from the Moss group role and the UI enforces them.

**Tech Stack:**

- Holochain 0.7.1 (`hdk =0.7.1`, `hdi =0.8.1`), holonix `main-0.7`
- Svelte 5 (runes), Vite 5, Shoelace 2.20
- `@holochain/client ^0.21.1`
- `@theweave/api ^0.7.0-rc.7`, `@theweave/cli ^0.16.0-rc.14`
- `@holochain-open-dev/tryorama ^0.21.0`, vitest `^1.6.0` with jsdom

**Spec:** `docs/superpowers/specs/2026-12-15-whatsnext-design.md`

## Global Constraints

- The repository root is `/home/eric/code/metacurrency/holochain/whatsnext`. All paths below are relative to it.
- The scaffold source is `../ark` (branch `main`). Take its build files, CI workflows, scripts, test setup, Moss connection code and avatar code, and rename `ark` to `whatsnext`. Do not copy its document, folder, search, import or export code.
- Follow Ark's patterns: tryorama tests in `tests/src/whatsnext/`, pure logic in `ui/src/*.ts` with a test file beside it, runes stores in `ui/src/stores/*.svelte.ts`, components in `ui/src/lib/`.
- Components stay thin. Every decision about text, numbers or visibility lives in a pure module with unit tests.
- The template pattern source is `../emergence/ui/src/emergence/emergence/templates/index.ts` and `TemplateSelector.svelte`. Rewrite it in Svelte 5.
- There is no `profiles` zome. Names and avatars come from the Moss profiles client through Ark's `ui/src/avatar/` code. Outside Moss, the UI shows identicons.
- Role name, DNA name, coordinator zome name: `whatsnext`. Integrity zome name: `whatsnext_integrity`.
- Keep the exact crate pins `hdk = "=0.7.1"`, `hdi = "=0.8.1"`, `holochain_serialized_bytes = "=0.0.57"`.
- Run every `npm` and `cargo` command inside `nix develop`.
- A score value is an integer from 1 to 5. A pass is 1 or 2. A reason has 2000 bytes at most. Allocation points sum to 100 at most.
- Stage names on the wire are the lowercase strings `collect`, `score`, `reveal`, `rescore`, `final`.
- Alignment limits: standard deviation `<= 0.7` is `aligned`, `<= 1.2` is `mixed`, above is `split`, fewer than 2 scores is `none`.
- The refetch interval is 15 seconds. It is the fallback for a missed signal.
- Stage files for a commit by name. Do not use `git add -A`.
- Commit messages contain no Claude attribution lines.
- Features listed under "Not in this version" in the spec stay out.

## Review Focus

1. Two stewards update one round at the same moment. Expected: both updates stay on the network, every peer shows the one with the later timestamp, and nothing crashes. Test in Task 3.
2. A steward trashes an item or a frame that already has scores. Expected: the grid, the ranked list and the weights ignore those scores, and no value is `NaN`. Test in Task 6.
3. A person scores only some frames, and one item has no scores. Expected: the combined score uses only frames with scores, and the empty item sorts last with "no scores". Test in Task 6.
4. A peer's stage is out of date, so a pass-1 score arrives after the reveal. Expected: the score counts as pass 1 and the grid updates at the next refetch. Test in Task 5 and Task 6.
5. An allocation sums to less than 100, is all zeros, or names a trashed frame. Expected: weights are scaled over live frames, and all zeros gives equal weights. Test in Task 6.

---

## File Structure

```
Cargo.toml, flake.nix, package.json, .gitignore, .github/workflows/, scripts/   from ../ark, renamed
weave.dev.config.ts
workdir/happ.yaml, workdir/web-happ.yaml
dnas/whatsnext/workdir/dna.yaml
dnas/whatsnext/zomes/integrity/whatsnext/src/
  lib.rs          entry and link type enums, validation dispatch
  round.rs        Stage, Round, validation
  item.rs         Item, validation
  frame.rs        Frame, validation
  score.rs        Score, validation
  allocation.rs   FramePoints, Allocation, validation
dnas/whatsnext/zomes/coordinator/whatsnext/src/
  lib.rs          module list, init
  utils.rs        UpdateInput, Versioned, GetNewInput, latest_record, versioned_from_links
  round.rs, item.rs, frame.rs, score.rs, allocation.rs   extern functions
  signals.rs      WhatsnextSignal, notify_peers, recv_remote_signal
tests/src/common.ts
tests/src/whatsnext/
  round.test.ts, item-frame.test.ts, score.test.ts, signals.test.ts
ui/src/
  main.ts, App.svelte, connect.ts, we.ts, contexts.ts, shoelace.ts, avatar/   from ../ark, renamed
  types.ts            wire types and UI record types
  aggregate.ts        all statistics and the process counts, pure functions
  process.ts          the text and state of the process bar, pure function
  steward.ts          steward decision, pure function
  records.ts          Record to UI type conversion, pure functions
  whatsnext-client.ts zome calls
  stores/whatsnext.svelte.ts   runes store, signals, refetch timer
  templates/index.ts, users.json, pain.json, content.json
  *.test.ts           vitest unit tests beside each module
  lib/
    RoundList.svelte, RoundSetup.svelte, TemplateSelector.svelte
    RoundView.svelte, ProcessBar.svelte
    CollectPane.svelte, ScorePane.svelte, AllocatePane.svelte
    ResultsGrid.svelte, CellDetail.svelte, RankedList.svelte
    AgentAvatar.svelte   from ../ark
```

---

### Task 1: Scaffold the repository

**Files:**
- Create: `Cargo.toml`, `flake.nix`, `package.json`, `.gitignore`, `.github/workflows/test.yaml`, `scripts/`, `weave.dev.config.ts`
- Create: `workdir/happ.yaml`, `workdir/web-happ.yaml`, `dnas/whatsnext/workdir/dna.yaml`
- Create: `dnas/whatsnext/zomes/integrity/whatsnext/{Cargo.toml,src/lib.rs}`, `dnas/whatsnext/zomes/coordinator/whatsnext/{Cargo.toml,src/lib.rs}`
- Create: `tests/{package.json,tsconfig.json,vitest.config.ts}`, `tests/src/common.ts`, `tests/src/whatsnext/round.test.ts`
- Create: `ui/{package.json,index.html,vite.config.ts,vitest.config.ts,svelte.config.js,tsconfig.json}`
- Create: `ui/src/{main.ts,App.svelte,connect.ts,connect.test.ts,shoelace.ts,contexts.ts}`, `ui/src/avatar/`, `ui/src/lib/AgentAvatar.svelte`

**Interfaces:**
- Produces: `npm test` builds the zomes, packs `workdir/whatsnext.happ`, and runs the tryorama tests. `npm run test -w ui` runs vitest on `ui/src/**/*.test.ts`. `npm run typecheck -w ui` runs `svelte-check`. `npm run verify` runs the last two.
- Produces in `tests/src/common.ts`, all as in Ark: `HAPP_PATH`, `appSource`, `ROLE_NAME = 'whatsnext'`, `ZOME_NAME = 'whatsnext'`, `call<T>(player: PlayerApp, fn_name: string, payload: unknown): Promise<T>`, and `collectSignals(player: PlayerApp): unknown[]`.
- Produces in `ui/src/connect.ts`: `connectClient(deps: ConnectDeps): Promise<AppClient>`, unchanged from Ark.

- [ ] **Step 1: Initialize git and bring in the build files**

Run `git init`. Take the files listed above from `../ark` and rename every `ark` to `whatsnext`.

Then make these changes:

- `Cargo.toml`: set `members` to the two zome globs. Remove the `crates/*` member and the `file_storage` zomes.
- `ui/package.json`: remove `@holochain-open-dev/file-storage`, `diff`, `dompurify`, `fflate`, `js-yaml`, and every other package that only Ark's document code uses. Remove the `test:perf` and `test:e2e` scripts and the Playwright files.
- `ui/vite.config.ts` and `ui/vitest.config.ts`: rename `__ARK_VERSION__` to `__WHATSNEXT_VERSION__`.
- `weave.dev.config.ts`: keep one group with two agents and one applet `whatsnext` served from `./workdir/whatsnext.happ` on UI port 8888.

- [ ] **Step 2: Write an empty integrity zome and a coordinator zome with one function**

The coordinator exports `ping(_: ()) -> ExternResult<String>`, which returns `"pong"`. `dna.yaml` lists `whatsnext_integrity` and `whatsnext`.

- [ ] **Step 3: Write the smoke test in `tests/src/whatsnext/round.test.ts`**

```ts
test('ping', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    assert.equal(await call<string>(alice, 'ping', null), 'pong');
  });
});
```

- [ ] **Step 4: Write a placeholder UI**

`App.svelte` connects with `connectClient` as Ark's `App.svelte` does, and then shows the text "WhatsNext".

- [ ] **Step 5: Run the build and the tests**

Run: `nix develop -c bash -c "npm install && npm test && npm run verify"`
Expected: 1 tryorama test passes, the copied `connect` and `avatar` unit tests pass, `svelte-check` reports 0 errors.

- [ ] **Step 6: Commit**

```bash
git add Cargo.toml Cargo.lock flake.nix flake.lock package.json package-lock.json weave.dev.config.ts .gitignore .github workdir dnas tests ui scripts docs
git commit -m "Scaffold WhatsNext from the Ark build setup"
```

---

### Task 2: Integrity zome

**Files:**
- Create: `dnas/whatsnext/zomes/integrity/whatsnext/src/{round,item,frame,score,allocation}.rs`
- Modify: `dnas/whatsnext/zomes/integrity/whatsnext/src/lib.rs`
- Test: `tests/src/whatsnext/score.test.ts` (validation cases, completed in Task 5)

**Interfaces:**
- Produces these types, all `#[hdk_entry_helper]` and `Clone, PartialEq`:

```rust
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Stage { Collect, Score, Reveal, Rescore, Final }

pub struct Round { pub title: String, pub description: String, pub stage: Stage,
                   pub members_add_items: bool, pub members_add_frames: bool }
pub struct Item  { pub round_hash: ActionHash, pub title: String, pub description: String, pub trashed: bool }
pub struct Frame { pub round_hash: ActionHash, pub group: String, pub name: String,
                   pub question: String, pub trashed: bool }
pub struct Score { pub round_hash: ActionHash, pub item_hash: ActionHash, pub frame_hash: ActionHash,
                   pub value: u8, pub reason: String, pub pass: u8 }
pub struct FramePoints { pub frame_hash: ActionHash, pub points: u32 }   // plain serde struct
pub struct Allocation  { pub round_hash: ActionHash, pub points: Vec<FramePoints> }
```

- Produces `EntryTypes { Round, Item, Frame, Score, Allocation }`, all public.
- Produces `LinkTypes { AllRounds, RoundToItems, RoundToFrames, RoundToScores, RoundToAllocations, Updates }`.

- [ ] **Step 1: Write the entry types and one validation function per operation**

Validation rules:

| Entry | Create | Update | Delete |
|---|---|---|---|
| Round | `title` is not empty | same rule, any agent | invalid |
| Item | `title` is not empty | same rule, any agent, `round_hash` unchanged | invalid |
| Frame | `name` and `question` are not empty | same rule, any agent, `round_hash` unchanged | invalid |
| Score | `value` in 1..=5, `pass` in 1..=2, `reason.len() <= 2000` | invalid | invalid |
| Allocation | sum of `points` `<= 100` | invalid | invalid |

All link creations are valid. All link deletions are invalid.

- [ ] **Step 2: Write the `validate` callback in `lib.rs`**

Follow the validation dispatch in `../ark/dnas/ark/zomes/integrity/ark/src/lib.rs`. Use the `holochain-dev` skill for the current HDI 0.8 shapes.

- [ ] **Step 3: Build**

Run: `nix develop -c npm run build:happ`
Expected: the build ends with no errors and writes `workdir/whatsnext.happ`.

- [ ] **Step 4: Commit**

```bash
git add dnas/whatsnext/zomes/integrity/whatsnext
git commit -m "Add entry types, link types and validation"
```

---

### Task 3: Rounds in the coordinator zome

**Files:**
- Create: `dnas/whatsnext/zomes/coordinator/whatsnext/src/{utils,round}.rs`
- Modify: `dnas/whatsnext/zomes/coordinator/whatsnext/src/lib.rs`
- Test: `tests/src/whatsnext/round.test.ts`, `tests/src/common.ts`

**Interfaces:**
- Produces in `utils.rs`:

```rust
#[derive(Serialize, Deserialize, Debug)]
pub struct UpdateInput<T> { pub original_hash: ActionHash, pub previous_hash: ActionHash, pub entry: T }
#[derive(Serialize, Deserialize, Debug)]
pub struct Versioned { pub original_hash: ActionHash, pub record: Record }
#[derive(Serialize, Deserialize, Debug)]
pub struct GetNewInput { pub round_hash: ActionHash, pub known: Vec<ActionHash> }

/// The record at the target of the `Updates` link with the latest timestamp, or the original record.
/// Equal timestamps: the greater target hash wins.
pub fn latest_record(original_hash: ActionHash) -> ExternResult<Option<Record>>;
/// One `Versioned` per link target under `base`. Skips targets that are not found yet.
pub fn versioned_from_links(base: impl Into<AnyLinkableHash>, link_type: LinkTypes) -> ExternResult<Vec<Versioned>>;
/// Records at the link targets under `base` whose hash is not in `known`.
pub fn new_records_from_links(base: ActionHash, link_type: LinkTypes, known: Vec<ActionHash>) -> ExternResult<Vec<Record>>;
```

- Produces externs: `create_round(Round) -> Record`, `update_round(UpdateInput<Round>) -> Record`, `get_rounds(()) -> Vec<Versioned>`.
- `create_round` links the path `all_rounds` to the new action with `AllRounds`. `update_round` links `original_hash` to the new action with `Updates`.
- Produces in `tests/src/common.ts`: `sampleRound(partial?)` returning `{ title: 'Q1 features', description: '', stage: 'collect', members_add_items: true, members_add_frames: false, ...partial }`.

- [ ] **Step 1: Write the failing tests in `round.test.ts`**

```ts
test('create and list a round', ...)
// alice create_round(sampleRound()); dhtSync; bob get_rounds
// assert length 1, decoded entry.title === 'Q1 features', entry.stage === 'collect'

test('update changes the stage for everyone', ...)
// alice create; alice update_round({original_hash, previous_hash: original_hash, entry: {...stage:'score'}})
// dhtSync; bob get_rounds -> entry.stage === 'score', original_hash unchanged

test('two stewards update at once, the later one wins on both peers', ...)
// alice create; dhtSync
// alice update stage 'score'; bob update stage 'reveal' (both from the original, bob second)
// dhtSync; alice get_rounds and bob get_rounds return the same record, entry.stage === 'reveal'

test('empty title is rejected', ...)
// await expect(call(alice, 'create_round', sampleRound({title: ''}))).rejects.toThrow()
```

- [ ] **Step 2: Run the tests**

Run: `nix develop -c npm test`
Expected: FAIL, zome function `create_round` not found.

- [ ] **Step 3: Implement `utils.rs` and `round.rs`**

- [ ] **Step 4: Run the tests**

Run: `nix develop -c npm test`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add dnas/whatsnext/zomes/coordinator/whatsnext tests/src
git commit -m "Add rounds with latest-update-wins"
```

---

### Task 4: Items and frames in the coordinator zome

**Files:**
- Create: `dnas/whatsnext/zomes/coordinator/whatsnext/src/{item,frame}.rs`
- Modify: `dnas/whatsnext/zomes/coordinator/whatsnext/src/lib.rs`
- Test: `tests/src/whatsnext/item-frame.test.ts`, `tests/src/common.ts`

**Interfaces:**
- Consumes: `UpdateInput`, `Versioned`, `versioned_from_links` from Task 3.
- Produces externs: `create_item(Item) -> Record`, `update_item(UpdateInput<Item>) -> Record`, `get_items(ActionHash) -> Vec<Versioned>`, `create_frame(Frame) -> Record`, `update_frame(UpdateInput<Frame>) -> Record`, `get_frames(ActionHash) -> Vec<Versioned>`.
- The argument of `get_items` and `get_frames` is the round's original action hash. Both return trashed entries too.
- Produces in `tests/src/common.ts`: `sampleItem(round_hash, partial?)` with `title: 'Offline invites'`, and `sampleFrame(round_hash, partial?)` with `group: 'Users', name: 'Families', question: 'How much does this matter for families?'`. Both set `trashed: false`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a member adds an item and a frame, and the steward sees both', ...)
// alice create_round; dhtSync; bob create_item, bob create_frame; dhtSync
// alice get_items -> length 1, title 'Offline invites'; alice get_frames -> length 1, name 'Families'

test('trashing an item keeps it in the list with trashed true', ...)
// alice create_item; alice update_item {..., trashed: true}; get_items -> length 1, entry.trashed === true

test('an update cannot move an item to another round', ...)
// two rounds; update_item with round_hash of the second round -> rejects

test('a frame with an empty question is rejected', ...)
```

- [ ] **Step 2: Run the tests.** Run: `nix develop -c npm test`. Expected: FAIL, `create_item` not found.

- [ ] **Step 3: Implement `item.rs` and `frame.rs`**

- [ ] **Step 4: Run the tests.** Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add dnas/whatsnext/zomes/coordinator/whatsnext tests/src
git commit -m "Add items and frames"
```

---

### Task 5: Scores, allocations and signals in the coordinator zome

**Files:**
- Create: `dnas/whatsnext/zomes/coordinator/whatsnext/src/{score,allocation,signals}.rs`
- Modify: `dnas/whatsnext/zomes/coordinator/whatsnext/src/lib.rs`
- Test: `tests/src/whatsnext/score.test.ts`, `tests/src/whatsnext/signals.test.ts`

**Interfaces:**
- Consumes: `GetNewInput`, `new_records_from_links` from Task 3.
- Produces externs: `create_score(Score) -> Record`, `get_scores(GetNewInput) -> Vec<Record>`, `set_allocation(Allocation) -> Record`, `get_allocations(GetNewInput) -> Vec<Record>`.
- `create_score` links the round to the score with `RoundToScores`. `set_allocation` links with `RoundToAllocations`.
- A person changes a score by creating a new one. The zome returns all of them. The UI keeps the latest (Task 6).
- Produces in `signals.rs`, in the pattern of `../ark/dnas/ark/zomes/coordinator/ark/src/signals.rs`:

```rust
#[derive(Serialize, Deserialize, SerializedBytes, Debug, Clone)]
#[serde(tag = "type")]
pub enum WhatsnextSignal { RoundsChanged, RoundChanged { round: ActionHash } }
pub struct NotifyInput { pub peers: Vec<AgentPubKey>, pub signal: WhatsnextSignal }
// externs: notify_peers(NotifyInput) -> (), recv_remote_signal(ExternIO) -> ()
```

- `init` grants unrestricted access to `recv_remote_signal`, as Ark's `init` does.

- [ ] **Step 1: Write the failing tests**

```ts
test('scores from two people are returned to both', ...)
// alice and bob each create_score for the same item and frame, value 5 and value 1, pass 1
// dhtSync; get_scores({round_hash, known: []}) -> length 2

test('known hashes are not returned again', ...)
// first = get_scores({known: []}); second = get_scores({known: first hashes}) -> length 0

test('a pass-1 score created after the round moved to reveal is still stored', ...)
// alice update_round stage 'reveal'; bob create_score pass 1 -> resolves; get_scores length 1

test('value 0, value 6, pass 3 and a 2001-byte reason are rejected', ...)

test('an allocation over 100 points is rejected and one of 60 is accepted', ...)
// points [{frame_hash: f1, points: 70}, {frame_hash: f2, points: 40}] -> rejects
// points [{frame_hash: f1, points: 60}] -> resolves; get_allocations length 1

// signals.test.ts
test('a notified peer receives the signal', ...)
// const got = collectSignals(bob); alice notify_peers({peers: [bob key], signal: {type: 'RoundChanged', round}})
// wait until got.length === 1; expect got[0] toMatchObject {type: 'RoundChanged'}
```

- [ ] **Step 2: Run the tests.** Expected: FAIL, `create_score` not found.

- [ ] **Step 3: Implement `score.rs`, `allocation.rs` and `signals.rs`**

- [ ] **Step 4: Run the tests.** Expected: PASS, 15 tests.

- [ ] **Step 5: Commit**

```bash
git add dnas/whatsnext/zomes/coordinator/whatsnext tests/src
git commit -m "Add scores, allocations and peer signals"
```

---

### Task 6: Types and statistics in the UI

**Files:**
- Create: `ui/src/types.ts`, `ui/src/aggregate.ts`
- Test: `ui/src/aggregate.test.ts`

**Interfaces:**
- Produces in `types.ts`:

```ts
export const ROLE_NAME = 'whatsnext'; export const ZOME_NAME = 'whatsnext';
export type Stage = 'collect' | 'score' | 'reveal' | 'rescore' | 'final';
export const STAGES: Stage[] = ['collect', 'score', 'reveal', 'rescore', 'final'];
export interface Round { title: string; description: string; stage: Stage; members_add_items: boolean; members_add_frames: boolean }
export interface Item  { round_hash: ActionHash; title: string; description: string; trashed: boolean }
export interface Frame { round_hash: ActionHash; group: string; name: string; question: string; trashed: boolean }
export interface Versioned<T> { originalHash: ActionHashB64; latestHash: ActionHashB64; author: AgentPubKeyB64; entry: T }
export interface ScoreRec { hash: ActionHashB64; author: AgentPubKeyB64; timestamp: number;
  itemHash: ActionHashB64; frameHash: ActionHashB64; value: number; reason: string; pass: 1 | 2 }
export interface AllocationRec { author: AgentPubKeyB64; timestamp: number; points: Record<ActionHashB64, number> }
export type Alignment = 'none' | 'aligned' | 'mixed' | 'split';
export interface CellStats { n: number; mean: number | null; sd: number | null; alignment: Alignment }
export type Weights = Record<ActionHashB64, number>;
export interface Progress {
  stage: Stage; step: number;                 // 1 to 5
  participants: number;                       // people in the tool instance, never below `scorers`
  items: number; frames: number;              // live counts
  scorers: number;                            // people with at least one score in the current pass
  allocators: number;                         // people with an allocation
  perFrame: Record<ActionHashB64, { scorers: number; complete: number }>;
  mine: { scored: number; total: number };
  cells: { aligned: number; mixed: number; split: number; none: number };
  changed: number;                            // pass-2 scores whose value differs from the same person's pass-1 value
}
```

- Produces in `aggregate.ts`:

```ts
/** Keeps the latest record per author, item, frame and pass. */
export function latestScores(scores: ScoreRec[]): ScoreRec[];
/** collect: none. score: my pass 1. reveal and rescore: all pass 1 plus my pass 2. final: all. */
export function visibleScores(scores: ScoreRec[], stage: Stage, me: AgentPubKeyB64): ScoreRec[];
/** Per author, item and frame: the pass-2 record when present, else the pass-1 record. */
export function effectiveScores(scores: ScoreRec[]): ScoreRec[];
/** score -> 1, rescore -> 2, any other stage -> null (scoring is closed). */
export function passForStage(stage: Stage): 1 | 2 | null;
export function cellStats(values: number[]): CellStats;
/** Rows are items, columns are frames. Scores for hashes not in the lists are ignored. */
export function grid(scores: ScoreRec[], itemHashes: ActionHashB64[], frameHashes: ActionHashB64[]): Record<ActionHashB64, Record<ActionHashB64, CellStats>>;
/** Latest allocation per author, mean points per live frame, scaled to sum 100. No usable points: equal weights. */
export function groupWeights(allocs: AllocationRec[], frameHashes: ActionHashB64[]): Weights;
/** Weighted mean of cell means over frames with n >= 1 and weight > 0. No such frame: null. */
export function combined(row: Record<ActionHashB64, CellStats>, weights: Weights): number | null;
/** Item hashes sorted by combined score, highest first, null last, ties in input order. */
export function rank(g: ReturnType<typeof grid>, itemHashes: ActionHashB64[], weights: Weights): { itemHash: ActionHashB64; score: number | null }[];
/** Counts for the process view. `allScores` is the unfiltered output of `latestScores`. */
export function progress(allScores: ScoreRec[], allocs: AllocationRec[], itemHashes: ActionHashB64[], frameHashes: ActionHashB64[],
  stage: Stage, me: AgentPubKeyB64, participants: number): Progress;
```

Rules for `progress`:

- The current pass is 2 in `rescore` and `final`, and 1 in the other stages.
- `perFrame[f].complete` counts people who scored every live item in frame `f` in the current pass.
- `mine.total` is the live item count times the number of frames in which I have a current-pass score. `mine.scored` counts my current-pass scores in those frames.
- `cells` is all zeros in `collect` and `score`, so that the process view leaks no values. In `reveal` and `rescore` it counts alignment over pass-1 scores. In `final` it counts alignment over effective scores.
- `progress` uses counts of other people's scores in every stage. It never returns their values.

- [ ] **Step 1: Write the failing tests in `aggregate.test.ts`**

Use a helper `s(author, item, frame, value, pass = 1, timestamp = 0): ScoreRec`.

```ts
// cellStats
expect(cellStats([5, 5, 5])).toEqual({ n: 3, mean: 5, sd: 0, alignment: 'aligned' });
expect(cellStats([1, 5])).toMatchObject({ mean: 3, sd: 2, alignment: 'split' });
expect(cellStats([3, 4, 5]).alignment).toBe('mixed');           // sd 0.816
expect(cellStats([4])).toEqual({ n: 1, mean: 4, sd: null, alignment: 'none' });
expect(cellStats([])).toEqual({ n: 0, mean: null, sd: null, alignment: 'none' });

// latestScores: same author, item, frame, pass, timestamps 1 and 2 -> keeps the timestamp-2 record only
// visibleScores with scores [s('me','i','f',3), s('bob','i','f',5), s('me','i','f',4,2), s('bob','i','f',2,2)]:
//   'collect' -> 0 records; 'score' -> my pass 1 only; 'reveal' -> 3 records (no bob pass 2);
//   'rescore' -> 3 records; 'final' -> 4 records
// effectiveScores of the same list -> me value 4, bob value 2
// passForStage: score 1, rescore 2, collect/reveal/final null

// grid: a score for a trashed item hash 'gone' is ignored, and every cell of a listed item exists
const g = grid([s('a','i1','f1',4), s('a','gone','f1',1)], ['i1','i2'], ['f1','f2']);
expect(g.i1.f1.mean).toBe(4); expect(g.i2.f2.n).toBe(0); expect(g.gone).toBeUndefined();

// combined
expect(combined({ A: cellStats([4]), B: cellStats([2]) }, { A: 75, B: 25 })).toBe(3.5);
expect(combined({ A: cellStats([4]), B: cellStats([]) }, { A: 75, B: 25 })).toBe(4);
expect(combined({ A: cellStats([]), B: cellStats([]) }, { A: 50, B: 50 })).toBeNull();
expect(combined({ A: cellStats([4]) }, { A: 0 })).toBeNull();

// groupWeights
expect(groupWeights([alloc('p1', {A: 60, B: 40}), alloc('p2', {A: 20, B: 80})], ['A','B'])).toEqual({ A: 40, B: 60 });
expect(groupWeights([], ['A','B'])).toEqual({ A: 50, B: 50 });
expect(groupWeights([alloc('p1', {A: 50, C: 50})], ['A','B'])).toEqual({ A: 100, B: 0 });   // C is trashed
expect(groupWeights([alloc('p1', {A: 0, B: 0})], ['A','B'])).toEqual({ A: 50, B: 50 });
expect(groupWeights([alloc('p1', {A: 30, B: 30})], ['A','B'])).toEqual({ A: 50, B: 50 });   // sums to 60
// a second allocation by p1 with a later timestamp replaces the first

// rank: i1 combined 4, i2 null, i3 combined 5 -> order i3, i1, i2

// progress: items ['i1','i2'], frames ['f1','f2'], participants 4
// scores: a scored i1,i2 in f1 (4 and 4); b scored i1 in f1 (1); a scored i1 in f2 (5); one allocation by a
const p = progress(scores, [alloc('a', {f1: 100})], ['i1','i2'], ['f1','f2'], 'score', 'b', 4);
expect(p).toMatchObject({ step: 2, participants: 4, items: 2, frames: 2, scorers: 2, allocators: 1, changed: 0 });
expect(p.perFrame.f1).toEqual({ scorers: 2, complete: 1 });
expect(p.perFrame.f2).toEqual({ scorers: 1, complete: 0 });
expect(p.mine).toEqual({ scored: 1, total: 2 });
expect(p.cells).toEqual({ aligned: 0, mixed: 0, split: 0, none: 0 });          // hidden in 'score'
// same data, stage 'reveal': cells -> { aligned: 0, mixed: 0, split: 1, none: 3 }   (i1/f1 has 4 and 1, sd 1.5)
// stage 'rescore' with one extra pass-2 score by b on i1/f1 value 4: scorers 1, changed 1, mine { scored: 1, total: 2 }
// participants 1 with 2 scorers -> participants 2
// a score for a trashed item or frame is not counted anywhere
```

- [ ] **Step 2: Run the tests.** Run: `nix develop -c npm run test -w ui`. Expected: FAIL, module `./aggregate` not found.

- [ ] **Step 3: Implement `types.ts` and `aggregate.ts`**

Use the population standard deviation (divide by `n`).

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ui/src/types.ts ui/src/aggregate.ts ui/src/aggregate.test.ts
git commit -m "Add score statistics, weights and visibility rules"
```

---

### Task 7: Steward rule and templates

**Files:**
- Create: `ui/src/steward.ts`, `ui/src/templates/{index.ts,users.json,pain.json,content.json}`
- Test: `ui/src/steward.test.ts`, `ui/src/templates/templates.test.ts`

**Interfaces:**
- Produces:

```ts
// steward.ts
/** True when any group lists a role named 'Steward' or 'Progenitor'. */
export function isSteward(accountabilities: [unknown, { role: { name: string } }[]][]): boolean;

// templates/index.ts
export interface TemplateFrame { group: string; name: string; question: string }
export interface Template { id: string; name: string; description: string; itemTerm: string; frames: TemplateFrame[] }
export const templates: Template[];
```

- Template content:

| id | name | itemTerm | frames (group / name) |
|---|---|---|---|
| `users` | Features by user type | feature | Users / Families, Businesses, Mutual-aid networks, Disaster relief. Delivery / Cost |
| `pain` | Features by burning pain | feature | Pain / Freedom, Independence, Secrecy, Collaboration, Control, Support. Delivery / Cost |
| `content` | Content pieces | piece | Audience / New users, Current users, Developers. Delivery / Effort, Timeliness |

- Question wording: Users and Audience frames use "How much does this matter for {name}?". Pain frames use "How much does this ease the need for {name}?". Cost and Effort use "How cheap is this to do? 5 is very cheap." Timeliness uses "How much does this gain from being done soon?"

- [ ] **Step 1: Write the failing tests**

```ts
// steward.test.ts
expect(isSteward([[h, [{ role: { name: 'Member' } }]]])).toBe(false);
expect(isSteward([[h, [{ role: { name: 'Steward' } }]]])).toBe(true);
expect(isSteward([[h, []], [h2, [{ role: { name: 'Progenitor' } }]]])).toBe(true);
expect(isSteward([])).toBe(false);

// templates.test.ts
expect(templates.map(t => t.id)).toEqual(['users', 'pain', 'content']);
// every frame has a non-empty group, name and question; every template has at least 2 frames
```

- [ ] **Step 2: Run the tests.** Expected: FAIL, modules not found.
- [ ] **Step 3: Implement `steward.ts` and the template files**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add ui/src/steward.ts ui/src/steward.test.ts ui/src/templates
git commit -m "Add the steward rule and three round templates"
```

---

### Task 8: Client, record conversion and store

**Files:**
- Create: `ui/src/whatsnext-client.ts`, `ui/src/records.ts`, `ui/src/stores/whatsnext.svelte.ts`
- Test: `ui/src/records.test.ts`, `ui/src/stores/whatsnext.test.ts`

**Interfaces:**
- Consumes: the externs of Tasks 3 to 5, the types of Task 6.
- Produces:

```ts
// whatsnext-client.ts: one method per extern, named in camelCase, typed with the wire types.
export class WhatsnextClient {
  constructor(public client: AppClient, public roleName = ROLE_NAME);
  onSignal(cb: (signal: { type: 'RoundsChanged' } | { type: 'RoundChanged'; round: ActionHash }) => void): () => void;
}

// records.ts
export function toVersioned<T>(v: { original_hash: ActionHash; record: Record }): Versioned<T>;
export function toScoreRec(record: Record): ScoreRec;
export function toAllocationRec(record: Record): AllocationRec;

// stores/whatsnext.svelte.ts
export interface RoundData { items: Versioned<Item>[]; frames: Versioned<Frame>[]; scores: ScoreRec[]; allocations: AllocationRec[] }

export class WhatsnextStore {
  constructor(client: WhatsnextClient, amSteward: boolean, getPeers: () => Promise<AgentPubKey[]>);
  readonly myPubKeyB64: AgentPubKeyB64;
  readonly amSteward: boolean;
  rounds: Versioned<Round>[];                                    // $state
  participants: number;                                          // $state. max(1, peers.length), refreshed at each sync
  roundData(roundHash: ActionHashB64): RoundData;                // $state-backed. scores are latest only, not filtered by stage
  syncRounds(): Promise<void>;
  syncRound(roundHash: ActionHashB64): Promise<void>;            // sends known score and allocation hashes
  start(roundHash?: ActionHashB64): () => void;                  // listens for signals and polls. returns a stop function
  createRound(round: Round, items: { title: string; description: string }[], frames: TemplateFrame[]): Promise<ActionHashB64>;
  updateRound(v: Versioned<Round>, changes: Partial<Round>): Promise<void>;
  addItem(roundHash, title, description): Promise<void>;   updateItem(v: Versioned<Item>, changes: Partial<Item>): Promise<void>;
  addFrame(roundHash, frame: TemplateFrame): Promise<void>; updateFrame(v: Versioned<Frame>, changes: Partial<Frame>): Promise<void>;
  setScore(roundHash, itemHash, frameHash, value: number, reason: string, pass: 1 | 2): Promise<void>;
  setAllocation(roundHash, points: Record<ActionHashB64, number>): Promise<void>;
}
```

- Each write method calls the zome, syncs the affected data, and then calls `notify_peers`. The peers are the result of `getPeers` minus the own key.
- `createRound` sends `RoundsChanged`. Every other write sends `RoundChanged`.
- A failed `notify_peers` call is logged and does not fail the write.
- On `RoundsChanged` the store runs `syncRounds`. On `RoundChanged` the store runs `syncRounds` and, for the round that is open, `syncRound`.
- `start` also runs both syncs every 15 seconds while `document.visibilityState === 'visible'`.
- `updateRound`, `updateItem` and `updateFrame` send `previous_hash = v.latestHash`.

- [ ] **Step 1: Write the failing tests**

`records.test.ts`: build a `Record` literal with `encode` from `@msgpack/msgpack` for the entry. Assert that `toScoreRec` returns base64 hashes, `timestamp` in milliseconds from the action's microsecond timestamp, and the entry fields. Assert that `toAllocationRec` turns `points: [{frame_hash, points: 60}]` into `{ [b64]: 60 }`.

`whatsnext.test.ts`, with a fake client object in the style of `../ark/ui/src/stores/documents.test.ts`:

```ts
// setScore calls create_score once, then get_scores, then notify_peers with peers [bob] (own key removed)
// notify_peers rejecting does not reject setScore
// a second syncRound sends the hashes of the first result as `known`
// a 'RoundChanged' signal for the open round triggers get_scores; one for another round does not
// getPeers returning [] gives participants === 1
```

- [ ] **Step 2: Run the tests.** Run: `nix develop -c npm run test -w ui`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement the three modules**
- [ ] **Step 4: Run the tests and the type check.** Run: `nix develop -c npm run verify`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit**

```bash
git add ui/src/whatsnext-client.ts ui/src/records.ts ui/src/records.test.ts ui/src/stores
git commit -m "Add the zome client, record conversion and the store with signals"
```

---

### Task 9: App shell, Moss connection, round list and setup

**Files:**
- Create: `ui/src/we.ts`, `ui/src/lib/{RoundList,RoundSetup,TemplateSelector}.svelte`
- Modify: `ui/src/App.svelte`

**Interfaces:**
- Consumes: `connectClient`, `WhatsnextStore`, `isSteward`, `templates`, `progress`.
- Produces: `App.svelte` sets the store in Svelte context with the key from `contexts.ts`. It holds the view state `{ view: 'list' } | { view: 'setup' } | { view: 'round', roundHash }`.

- [ ] **Step 1: Connect in `App.svelte`**

Follow `../ark/ui/src/App.svelte` for the connection and the profiles client.

- In a Weave context, set `amSteward = isSteward(await weaveClient.myAccountabilitiesPerGroup())`. When that call throws, set `amSteward = false`. `getPeers` returns `weaveClient.appletParticipants()`.
- Outside a Weave context, set `amSteward = true`. `getPeers` returns `[]`.

`we.ts` exports `appletServices` with empty `creatables`, a `getAssetInfo` that returns `undefined`, and a `search` that returns `[]`.

- [ ] **Step 2: Write `RoundList.svelte`**

It lists each round with its title, its item count, and a compact process line: "Step 2 of 5: Score" plus "12 of 20 scored". A click opens the round. A "New round" button shows only for stewards and opens the setup view. With no rounds, a member sees "No rounds yet. A steward can start one."

- [ ] **Step 3: Write `TemplateSelector.svelte` and `RoundSetup.svelte`**

`TemplateSelector` is a Shoelace dialog in the pattern of the Emergence one. It lists `templates` plus "Blank" and calls its `onapply` property with the `Template` or `null`.

`RoundSetup` has these fields: title, description, an editable list of items (title, description), an editable list of frames (group, name, question), and the two switches. When the frame list is not empty, the screen asks the steward before a template replaces it. "Create" is disabled until there is a title and at least one frame. It calls `store.createRound` and opens the round.

- [ ] **Step 4: Run the type check and a two-agent run**

Run: `nix develop -c npm run verify`. Expected: 0 errors.
Run: `nix develop -c npm start`. Expected: both windows show the round list. Agent 1 creates a round from "Features by user type" with two items. Within 15 seconds, agent 2 sees the round with "Step 1 of 5: Collect" and 2 items.

- [ ] **Step 5: Commit**

```bash
git add ui/src
git commit -m "Add the app shell, Moss connection, round list and setup screen"
```

---

### Task 10: Round view, process bar, collecting, scoring and allocating

**Files:**
- Create: `ui/src/process.ts`, `ui/src/lib/{RoundView,ProcessBar,CollectPane,ScorePane,AllocatePane}.svelte`
- Test: `ui/src/process.test.ts`
- Modify: `ui/src/App.svelte`

**Interfaces:**
- Consumes: `store.roundData`, `store.participants`, `progress`, `visibleScores`, `passForStage`, `STAGES`.
- Produces in `process.ts`:

```ts
export const STAGE_NAMES: Record<Stage, string>;   // Collect, Score, Reveal, Re-score, Final
export interface ProcessView {
  label: string;                 // "Step 2 of 5: Score"
  groupLine: string;
  personalLine: string | null;
  bar: number | null;            // 0 to 1, or null for no bar
  frameBars: { frameHash: ActionHashB64; complete: number; of: number; unscored: boolean }[];   // empty outside score and rescore
  back: Stage | null;            // null for members and in 'collect'
  next: Stage | null;            // null for members and in 'final'
  nextQuestion: string | null;   // "12 of 20 people scored. Reveal now?"
}
export function processView(round: Round, p: Progress, amSteward: boolean): ProcessView;
```

- Produces: `RoundView` takes the property `roundHash: ActionHashB64`. On mount it calls `store.start(roundHash)`, and on destroy it calls the returned stop function. It renders `ProcessBar` at the top in every tab, then the tabs Items, Score, Results. Task 11 fills the Results tab.
- Produces: `ProcessBar` takes `view: ProcessView`, `stage: Stage`, `frames: Versioned<Frame>[]`, and `onstage: (stage: Stage) => void`.

- [ ] **Step 1: Write the failing tests for `processView`**

The bar answers three questions at all times: which step the round is on, how complete that step is, and what the person does next. `processView` produces every text.

| Stage | `groupLine` | `bar` | `personalLine` |
|---|---|---|---|
| collect | "{items} items, {frames} frames" | null | "Add items and frames". null with both round switches off |
| score | "{scorers} of {participants} people scored. {allocators} split their points" | `scorers / participants` | "You scored {mine.scored} of {mine.total}". "Pick a frame to start" at 0 |
| reveal | "{split} cells split, {mixed} mixed, {aligned} aligned" | null | "Read the split cells first" |
| rescore | "{scorers} of {participants} people re-scored. {changed} scores changed" | `scorers / participants` | "Change a score only where the discussion moved you" |
| final | "{split} cells split, {mixed} mixed, {aligned} aligned" | null | null |

`nextQuestion` is the `groupLine` of the current stage plus the question for the next stage: "Start scoring?", "Reveal now?", "Start the re-score?", "Close the round?".

```ts
// stage 'score', progress { step: 2, scorers: 12, participants: 20, allocators: 9, mine: { scored: 14, total: 20 }, ... }
const v = processView(round('score'), p, true);
expect(v.label).toBe('Step 2 of 5: Score');
expect(v.groupLine).toBe('12 of 20 people scored. 9 split their points');
expect(v.personalLine).toBe('You scored 14 of 20');
expect(v.bar).toBe(0.6);
expect(v).toMatchObject({ back: 'collect', next: 'reveal', nextQuestion: '12 of 20 people scored. 9 split their points. Reveal now?' });
// amSteward false -> back null, next null, nextQuestion null
// stage 'collect' -> back null. stage 'final' -> next null
// stage 'reveal', cells { split: 3, mixed: 5, aligned: 32, none: 0 } -> groupLine '3 cells split, 5 mixed, 32 aligned'
// stage 'score', perFrame { f1: { scorers: 2, complete: 1 }, f2: { scorers: 0, complete: 0 } }, participants 4
//   -> frameBars [{ frameHash: 'f1', complete: 1, of: 4, unscored: false }, { frameHash: 'f2', complete: 0, of: 4, unscored: true }]
// stage 'reveal' -> frameBars []
// mine.total 0 in 'score' -> personalLine 'Pick a frame to start'
```

- [ ] **Step 2: Run the tests.** Run: `nix develop -c npm run test -w ui`. Expected: FAIL, module `./process` not found.

- [ ] **Step 3: Implement `process.ts` and write `ProcessBar.svelte`**

Row 1 is a stepper with the five stages in order. Past stages show a tick, the current stage is marked, and later stages are dimmed. `label` sits beside it. A steward sees "Back" and "Next" buttons. "Next" shows `nextQuestion` in a Shoelace dialog and then calls `onstage`.

Row 2 shows `groupLine`, the bar, and `personalLine`.

Row 3 shows one small bar per entry of `frameBars` with the frame name. An entry with `unscored: true` is marked, so that a steward sees which frame nobody speaks for.

- [ ] **Step 4: Write `CollectPane.svelte`**

It lists live items and live frames grouped by `group`. Members add items and frames only in the `collect` stage. The round switch `members_add_items` enables the item form for members. The round switch `members_add_frames` enables the frame form for members. A steward can add, edit and trash items and frames in every stage. Trash asks the steward first and then sets `trashed: true`.

- [ ] **Step 5: Write `ScorePane.svelte`**

A frame picker shows each live frame with "n of m scored" for the current person. For the picked frame, the pane shows the frame's question and one row per live item. Each row has a 1 to 5 control and a reason field. When the person picks a value or leaves the reason field, the row saves with `store.setScore`. The pass comes from `passForStage(stage)`. When the pass is `null`, the controls are disabled. The pane then shows the text "Scoring is closed in this stage".

In `rescore`, each row also shows the person's pass-1 value and the group mean for that cell.

- [ ] **Step 6: Write `AllocatePane.svelte`**

It sits under the frame picker in the Score tab. It shows one number field per live frame and the remaining points out of 100. "Save" is disabled while the sum is above 100 and calls `store.setAllocation`. It is editable in `score` and `rescore`.

- [ ] **Step 7: Run the tests, the type check and a two-agent run**

Run: `nix develop -c npm run verify`. Expected: all tests pass, 0 errors.
Run: `nix develop -c npm start`. Expected results, in order:
1. Agent 2 adds an item in `collect`. Within 15 seconds, agent 1 sees it and the bar's item count goes up by 1.
2. Agent 1 presses "Next". Within 15 seconds, agent 2's bar reads "Step 2 of 5: Score" and the controls are enabled.
3. Both agents score the same cell, 5 and 1. Each agent's Score tab shows only its own value. Both bars read "2 of 2 people scored". Outside Moss, the group size is the number of scorers seen.
4. Agent 1 presses "Next" and answers the question. Both bars read "Step 3 of 5: Reveal" and "1 cells split".

- [ ] **Step 8: Commit**

```bash
git add ui/src
git commit -m "Add the round view with the process bar, collecting, scoring and allocating"
```

---

### Task 11: Grid, cell detail and ranked list

**Files:**
- Create: `ui/src/lib/{ResultsGrid,CellDetail,RankedList}.svelte`
- Modify: `ui/src/lib/RoundView.svelte`

**Interfaces:**
- Consumes: `visibleScores`, `effectiveScores`, `grid`, `groupWeights`, `combined`, `rank`.
- The Results tab computes `shown = effectiveScores(visibleScores(scores, stage, me))` once and passes it to all three components. In `collect` and `score`, the tab shows the person's own count of scores and this text: "Results appear after a steward reveals the scores."

- [ ] **Step 1: Write `ResultsGrid.svelte`**

Load the `dataviz` skill before choosing colors. Rows are live items in ranked order. Columns are live frames with a header row for the group label. A cell shows the mean to one decimal. The cell background encodes the mean on a sequential scale from 1 to 5. A marker in the cell encodes alignment with shape and text, not color alone: no marker for `aligned`, one dot for `mixed`, two dots for `split`. A cell with `n === 0` shows a dash. Each cell has a title attribute with `n`, the mean and the standard deviation. A click calls the `onopen` property with `{ itemHash, frameHash }`.

- [ ] **Step 2: Write `CellDetail.svelte`**

A Shoelace dialog shows the item title, the frame question, and one row per person. A row has the person's avatar, value and reason. Rows are sorted by value from high to low. When a person has both passes, the row shows "3 → 4".

- [ ] **Step 3: Write `RankedList.svelte`**

It shows the items in the order from `rank`, with the combined score to one decimal or "no scores". Beside the list is one slider per live frame, from 0 to 100, grouped by group label. A three-way switch picks the weight source: Group (`groupWeights` of all allocations), Mine (`groupWeights` of my allocation only), What-if (the sliders, editable). In Group and Mine the sliders are read-only and show the weights. What-if starts from the Group weights and is not saved. The grid's row order follows the same weights.

- [ ] **Step 4: Run the type check and a two-agent run**

Run: `nix develop -c npm run verify`. Expected: 0 errors, all tests pass.
Run: `nix develop -c npm start`. Continue from the end of Task 10:
1. In `reveal`, the cell scored 5 and 1 shows mean 3.0 with two dots on both agents. The dialog shows both reasons.
2. Agent 1 sets `rescore`. Agent 2 changes 1 to 4. Agent 1's grid still shows 3.0.
3. Agent 1 sets `final`. The cell shows mean 4.5 with no marker. The dialog row for agent 2 shows "1 → 4".
4. Agent 1 trashes a frame. Its column leaves the grid and the ranked list shows no `NaN`.
5. In What-if, set the slider of the frame that decides the top item to 0. The ranked order changes.

- [ ] **Step 5: Commit**

```bash
git add ui/src
git commit -m "Add the results grid, cell detail and weighted ranked list"
```

---

### Task 12: Moss run, packaging and README

**Files:**
- Create: `README.md`
- Modify: `weave.dev.config.ts`

- [ ] **Step 1: Run in Moss with an open group**

Run: `nix develop -c npm run start:moss`. The dev group has no progenitor.
Expected: both agents see "New round". The bar reads "of 2 people". Names and avatars come from Moss. A score by agent 1 changes agent 2's bar within 3 seconds, which shows that the signal arrived.

- [ ] **Step 2: Run in Moss with a strict group**

Change the dev group in `weave.dev.config.ts` so that agent 1 is the progenitor. Run `npm run start:moss` again.
Expected: agent 1 sees "New round" and the "Back" and "Next" buttons. Agent 2 sees neither. Restore the open group after the run.

- [ ] **Step 3: Package**

Run: `nix develop -c npm run package`
Expected: `workdir/whatsnext.webhapp` exists.

- [ ] **Step 4: Write `README.md`**

Sections:

- What the tool does (three sentences from the spec)
- The five stages table
- How steward rights follow the Moss group
- The limit that hiding is in the UI only
- The commands `npm start`, `npm run start:moss`, `npm test`, `npm run verify`, `npm run package`

- [ ] **Step 5: Commit**

```bash
git add README.md weave.dev.config.ts
git commit -m "Add the README and the Moss dev setup"
```
