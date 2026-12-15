import { assert, expect, test } from 'vitest';
import { dhtSync, runScenario } from '@holochain-open-dev/tryorama';
import { ActionHash, Record as HcRecord } from '@holochain/client';
import { decodeEntry } from '@holochain-open-dev/utils';
import { appSource, call, sampleFrame, sampleItem, sampleRound, whatsnextCell } from '../common.js';

type Item = ReturnType<typeof sampleItem>;
type Frame = ReturnType<typeof sampleFrame>;
type Versioned = { original_hash: ActionHash; record: HcRecord };

const itemOf = (v: Versioned) => decodeEntry<Item>(v.record)!;
const frameOf = (v: Versioned) => decodeEntry<Frame>(v.record)!;

test('a member adds an item and a frame, and the steward sees both', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const round = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round_hash = round.signed_action.hashed.hash;
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await call<HcRecord>(bob, 'create_item', sampleItem(round_hash));
    await call<HcRecord>(bob, 'create_frame', sampleFrame(round_hash));
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const items = await call<Versioned[]>(alice, 'get_items', round_hash);
    assert.equal(items.length, 1);
    assert.equal(itemOf(items[0]).title, 'Offline invites');
    const frames = await call<Versioned[]>(alice, 'get_frames', round_hash);
    assert.equal(frames.length, 1);
    assert.equal(frameOf(frames[0]).name, 'Families');
  });
});

test('trashing an item keeps it in the list with trashed true', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const round = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round_hash = round.signed_action.hashed.hash;
    const created = await call<HcRecord>(alice, 'create_item', sampleItem(round_hash));
    const original_hash = created.signed_action.hashed.hash;
    await call<HcRecord>(alice, 'update_item', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleItem(round_hash, { trashed: true }),
    });

    const items = await call<Versioned[]>(alice, 'get_items', round_hash);
    assert.equal(items.length, 1);
    assert.deepEqual(items[0].original_hash, original_hash);
    assert.equal(itemOf(items[0]).trashed, true);
  });
});

test('an update cannot move an item to another round', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const first = await call<HcRecord>(alice, 'create_round', sampleRound());
    const second = await call<HcRecord>(alice, 'create_round', sampleRound({ title: 'Q2 features' }));
    const first_hash = first.signed_action.hashed.hash;
    const second_hash = second.signed_action.hashed.hash;
    const created = await call<HcRecord>(alice, 'create_item', sampleItem(first_hash));
    const original_hash = created.signed_action.hashed.hash;

    await expect(
      call(alice, 'update_item', {
        original_hash,
        previous_hash: original_hash,
        entry: sampleItem(second_hash),
      }),
    ).rejects.toThrow(/Item round_hash must not change/);
  });
});

test('a frame with an empty question is rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const round = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round_hash = round.signed_action.hashed.hash;
    await expect(
      call(alice, 'create_frame', sampleFrame(round_hash, { question: '' })),
    ).rejects.toThrow(/Frame question must not be empty/);
  });
});

// The coordinator links a new record to its own `round_hash`, so no extern can make a
// `RoundTo*` link with a wrong target. The `Updates` link takes `original_hash` from the
// caller, which is the one route to a wrong link. The other link rules have Rust unit
// tests in the integrity zome (`link.rs`).
test('an Updates link from a record of another type is rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const round = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round_hash = round.signed_action.hashed.hash;
    const item = await call<HcRecord>(alice, 'create_item', sampleItem(round_hash));
    const frame = await call<HcRecord>(alice, 'create_frame', sampleFrame(round_hash));
    const item_hash = item.signed_action.hashed.hash;

    // A valid update of the item, linked from the frame.
    await expect(
      call(alice, 'update_item', {
        original_hash: frame.signed_action.hashed.hash,
        previous_hash: item_hash,
        entry: sampleItem(round_hash, { title: 'Renamed' }),
      }),
    ).rejects.toThrow(/An Updates link must join two records of the same entry type/);
    // The same, linked from the round.
    await expect(
      call(alice, 'update_item', {
        original_hash: round_hash,
        previous_hash: item_hash,
        entry: sampleItem(round_hash, { title: 'Renamed' }),
      }),
    ).rejects.toThrow(/An Updates link must join two records of the same entry type/);

    // The rejected calls stored nothing: the frame and the item are as created.
    const frames = await call<Versioned[]>(alice, 'get_frames', round_hash);
    assert.equal(frameOf(frames[0]).name, 'Families');
    const items = await call<Versioned[]>(alice, 'get_items', round_hash);
    assert.equal(itemOf(items[0]).title, 'Offline invites');
    const rounds = await call<Versioned[]>(alice, 'get_rounds', null);
    assert.equal(decodeEntry<{ title: string }>(rounds[0].record)!.title, 'Q1 features');
  });
});
