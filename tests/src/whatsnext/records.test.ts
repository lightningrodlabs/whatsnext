import { assert, expect, test } from 'vitest';
import { dhtSync, runScenario } from '@holochain-open-dev/tryorama';
import { encodeHashToBase64, type ActionHash, type Record as HcRecord } from '@holochain/client';
import { toAllocationRec, toScoreRec, toVersioned } from '../../../ui/src/records';
import type { Frame, Item, Round } from '../../../ui/src/types';
import { appSource, call, sampleFrame, sampleItem, sampleRound, whatsnextCell } from '../common.js';

type VersionedRecord = { original_hash: ActionHash; record: HcRecord };

const hashOf = (record: HcRecord) => record.signed_action.hashed.hash;
const b64 = encodeHashToBase64;

/** Within one minute of now, in milliseconds. */
function assertRecent(timestamp: number) {
  assert.isBelow(Math.abs(Date.now() - timestamp), 60_000);
}

test("the UI's record converters decode what the conductor returns", async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();
    const aliceKey = b64(alice.agentPubKey);
    const bobKey = b64(bob.agentPubKey);

    const round = await call<HcRecord>(alice, 'create_round', sampleRound({ stage: 'score' }));
    const round_hash = hashOf(round);
    const item = await call<HcRecord>(alice, 'create_item', sampleItem(round_hash));
    const frame = await call<HcRecord>(alice, 'create_frame', sampleFrame(round_hash));
    const ids = { round_hash, item_hash: hashOf(item), frame_hash: hashOf(frame) };
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const score = await call<HcRecord>(bob, 'create_score', { ...ids, value: 4, reason: 'cheap', pass: 1 });
    await call<HcRecord>(bob, 'set_allocation', {
      round_hash,
      points: [{ frame_hash: ids.frame_hash, points: 60 }],
    });
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const rounds = (await call<VersionedRecord[]>(alice, 'get_rounds', null)).map((v) => toVersioned<Round>(v));
    assert.equal(rounds.length, 1);
    expect(rounds[0]).toMatchObject({
      originalHash: b64(round_hash),
      latestHash: b64(round_hash),
      author: aliceKey,
      entry: { title: 'Q1 features', stage: 'score', members_add_items: true, members_add_frames: false, trashed: false },
    });

    const items = (await call<VersionedRecord[]>(alice, 'get_items', round_hash)).map((v) => toVersioned<Item>(v));
    assert.equal(items.length, 1);
    expect(items[0]).toMatchObject({
      originalHash: b64(ids.item_hash),
      author: aliceKey,
      entry: { title: 'Offline invites', trashed: false },
    });
    assert.equal(b64(items[0].entry.round_hash), b64(round_hash));

    const frames = (await call<VersionedRecord[]>(alice, 'get_frames', round_hash)).map((v) =>
      toVersioned<Frame>(v),
    );
    assert.equal(frames.length, 1);
    expect(frames[0]).toMatchObject({
      originalHash: b64(ids.frame_hash),
      author: aliceKey,
      entry: { group: 'Users', name: 'Families', question: 'How much does this matter for families?' },
    });

    const scores = (await call<HcRecord[]>(alice, 'get_scores', { round_hash, known: [] })).map(toScoreRec);
    assert.equal(scores.length, 1);
    expect(scores[0]).toMatchObject({
      hash: b64(hashOf(score)),
      author: bobKey,
      itemHash: b64(ids.item_hash),
      frameHash: b64(ids.frame_hash),
      value: 4,
      reason: 'cheap',
      pass: 1,
    });
    assertRecent(scores[0].timestamp);

    const allocations = (await call<HcRecord[]>(alice, 'get_allocations', { round_hash, known: [] })).map(
      toAllocationRec,
    );
    assert.equal(allocations.length, 1);
    expect(allocations[0].author).toBe(bobKey);
    expect(allocations[0].points).toEqual({ [b64(ids.frame_hash)]: 60 });
    assertRecent(allocations[0].timestamp);
  });
});
