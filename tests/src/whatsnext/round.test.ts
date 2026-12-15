import { assert, expect, test } from 'vitest';
import { dhtSync, runScenario } from '@holochain-open-dev/tryorama';
import { ActionHash, Record as HcRecord } from '@holochain/client';
import { decodeEntry } from '@holochain-open-dev/utils';
import { appSource, call, sampleRound, whatsnextCell } from '../common.js';

type Round = ReturnType<typeof sampleRound>;
type Versioned = { original_hash: ActionHash; record: HcRecord };

const roundOf = (v: Versioned) => decodeEntry<Round>(v.record)!;

test('create and list a round', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    await call<HcRecord>(alice, 'create_round', sampleRound());
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const rounds = await call<Versioned[]>(bob, 'get_rounds', null);
    assert.equal(rounds.length, 1);
    assert.equal(roundOf(rounds[0]).title, 'Q1 features');
    assert.equal(roundOf(rounds[0]).stage, 'collect');
  });
});

test('update changes the stage for everyone', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const created = await call<HcRecord>(alice, 'create_round', sampleRound());
    const original_hash = created.signed_action.hashed.hash;
    await call<HcRecord>(alice, 'update_round', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleRound({ stage: 'score' }),
    });
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const rounds = await call<Versioned[]>(bob, 'get_rounds', null);
    assert.equal(rounds.length, 1);
    assert.equal(roundOf(rounds[0]).stage, 'score');
    assert.deepEqual(rounds[0].original_hash, original_hash);
  });
});

test('two stewards update at once, the later one wins on both peers', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const created = await call<HcRecord>(alice, 'create_round', sampleRound());
    const original_hash = created.signed_action.hashed.hash;
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await call<HcRecord>(alice, 'update_round', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleRound({ stage: 'score' }),
    });
    const bobUpdate = await call<HcRecord>(bob, 'update_round', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleRound({ stage: 'reveal' }),
    });
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    const fromAlice = await call<Versioned[]>(alice, 'get_rounds', null);
    const fromBob = await call<Versioned[]>(bob, 'get_rounds', null);
    assert.equal(fromAlice.length, 1);
    assert.equal(fromBob.length, 1);
    assert.deepEqual(fromAlice[0].record.signed_action.hashed.hash, bobUpdate.signed_action.hashed.hash);
    assert.deepEqual(fromBob[0].record.signed_action.hashed.hash, bobUpdate.signed_action.hashed.hash);
    assert.equal(roundOf(fromAlice[0]).stage, 'reveal');
    assert.equal(roundOf(fromBob[0]).stage, 'reveal');
  });
});

test('empty title is rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    await expect(call(alice, 'create_round', sampleRound({ title: '' }))).rejects.toThrow(
      /Round title must not be empty/,
    );
  });
});

test('a title of only spaces is rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    await expect(call(alice, 'create_round', sampleRound({ title: '   ' }))).rejects.toThrow(
      /Round title must not be empty/,
    );
  });
});

test('removing a round keeps it in the list with trashed true', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);

    const created = await call<HcRecord>(alice, 'create_round', sampleRound());
    const original_hash = created.signed_action.hashed.hash;
    await call<HcRecord>(alice, 'update_round', {
      original_hash,
      previous_hash: original_hash,
      entry: sampleRound({ title: 'Q1 again', trashed: true }),
    });

    const rounds = await call<Versioned[]>(alice, 'get_rounds', null);
    assert.equal(rounds.length, 1);
    assert.deepEqual(rounds[0].original_hash, original_hash);
    assert.equal(roundOf(rounds[0]).trashed, true);
    assert.equal(roundOf(rounds[0]).title, 'Q1 again');
  });
});

test('a round without the trashed field is rejected', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    const { trashed: _trashed, ...old } = sampleRound();
    await expect(call(alice, 'create_round', old)).rejects.toThrow(/Deserialize/);
  });
});
