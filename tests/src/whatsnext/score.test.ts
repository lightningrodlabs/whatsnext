import { assert, expect, test } from 'vitest';
import { dhtSync, runScenario, type PlayerApp } from '@holochain-open-dev/tryorama';
import { ActionHash, Record as HcRecord } from '@holochain/client';
import { decodeEntry } from '@holochain-open-dev/utils';
import { appSource, call, sampleFrame, sampleItem, sampleRound, whatsnextCell } from '../common.js';

const hashOf = (record: HcRecord) => record.signed_action.hashed.hash;

/** A round with one item and one frame, created by `player`. */
async function setUp(player: PlayerApp) {
  const round = await call<HcRecord>(player, 'create_round', sampleRound({ stage: 'score' }));
  const round_hash = hashOf(round);
  const item = await call<HcRecord>(player, 'create_item', sampleItem(round_hash));
  const frame = await call<HcRecord>(player, 'create_frame', sampleFrame(round_hash));
  return { round, round_hash, item_hash: hashOf(item), frame_hash: hashOf(frame) };
}

const sampleScore = (
  ids: { round_hash: ActionHash; item_hash: ActionHash; frame_hash: ActionHash },
  partial: Record<string, unknown> = {},
) => ({
  round_hash: ids.round_hash,
  item_hash: ids.item_hash,
  frame_hash: ids.frame_hash,
  value: 3,
  reason: '',
  pass: 1,
  ...partial,
});

test('scores from two people are returned to both', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const ids = await setUp(alice);
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await call<HcRecord>(alice, 'create_score', sampleScore(ids, { value: 5 }));
    await call<HcRecord>(bob, 'create_score', sampleScore(ids, { value: 1 }));
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    for (const player of [alice, bob]) {
      const scores = await call<HcRecord[]>(player, 'get_scores', {
        round_hash: ids.round_hash,
        known: [],
      });
      assert.equal(scores.length, 2);
    }
  });
});

test('known hashes are not returned again', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const ids = await setUp(alice);
    await call<HcRecord>(alice, 'create_score', sampleScore(ids));

    const first = await call<HcRecord[]>(alice, 'get_scores', { round_hash: ids.round_hash, known: [] });
    assert.equal(first.length, 1);
    const second = await call<HcRecord[]>(alice, 'get_scores', {
      round_hash: ids.round_hash,
      known: first.map(hashOf),
    });
    assert.equal(second.length, 0);
  });
});

test('a pass-1 score created after the round moved to reveal is still stored', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const ids = await setUp(alice);
    const original_hash = hashOf(ids.round);
    await call<HcRecord>(alice, 'update_round', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleRound({ stage: 'reveal' }),
    });
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await expect(
      call<HcRecord>(bob, 'create_score', sampleScore(ids, { pass: 1 })),
    ).resolves.toBeDefined();
    const scores = await call<HcRecord[]>(bob, 'get_scores', { round_hash: ids.round_hash, known: [] });
    assert.equal(scores.length, 1);
    assert.equal(decodeEntry<{ pass: number }>(scores[0])!.pass, 1);
  });
});

test('value 0, value 6, pass 3 and a 2001-byte reason are rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    const ids = await setUp(alice);

    await expect(call(alice, 'create_score', sampleScore(ids, { value: 0 }))).rejects.toThrow(
      /Score value is 0, must be from 1 to 5/,
    );
    await expect(call(alice, 'create_score', sampleScore(ids, { value: 6 }))).rejects.toThrow(
      /Score value is 6, must be from 1 to 5/,
    );
    await expect(call(alice, 'create_score', sampleScore(ids, { pass: 3 }))).rejects.toThrow(
      /Score pass is 3, must be 1 or 2/,
    );
    await expect(
      call(alice, 'create_score', sampleScore(ids, { reason: 'a'.repeat(2001) })),
    ).rejects.toThrow(/Score reason is 2001 bytes, over the 2000 byte limit/);
  });
});

test('an allocation over 100 points is rejected and one of 60 is accepted', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    const { round_hash, frame_hash: f1 } = await setUp(alice);
    const f2 = hashOf(
      await call<HcRecord>(alice, 'create_frame', sampleFrame(round_hash, { name: 'Teams' })),
    );

    await expect(
      call(alice, 'set_allocation', {
        round_hash,
        points: [
          { frame_hash: f1, points: 70 },
          { frame_hash: f2, points: 40 },
        ],
      }),
    ).rejects.toThrow(/Allocation points sum to 110, over the 100 point limit/);

    await expect(
      call<HcRecord>(alice, 'set_allocation', { round_hash, points: [{ frame_hash: f1, points: 60 }] }),
    ).resolves.toBeDefined();
    const allocations = await call<HcRecord[]>(alice, 'get_allocations', { round_hash, known: [] });
    assert.equal(allocations.length, 1);
  });
});
