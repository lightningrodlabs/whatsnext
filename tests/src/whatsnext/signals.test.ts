import { expect, test } from 'vitest';
import { dhtSync, runScenario } from '@holochain-open-dev/tryorama';
import { encodeHashToBase64, Record as HcRecord } from '@holochain/client';
import { appSource, call, collectSignals, sampleRound, untilSignal, whatsnextCell } from '../common.js';

test('a notified peer receives the signal', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const got = collectSignals(bob);
    const created = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round = created.signed_action.hashed.hash;
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await call(alice, 'notify_peers', {
      peers: [bob.agentPubKey],
      signal: { type: 'RoundChanged', round },
    });

    const hit = await untilSignal(got, (s: any) => s?.type === 'RoundChanged');
    expect(got.length).toBe(1);
    expect(hit).toMatchObject({ type: 'RoundChanged' });
    expect(encodeHashToBase64(hit.round)).toEqual(encodeHashToBase64(round));
  });
});

test('a signal carries the new record to the peer', async () => {
  await runScenario(async scenario => {
    const [alice, bob] = await scenario.addPlayersWithApps([appSource, appSource]);
    await scenario.shareAllAgents();

    const got = collectSignals(bob);
    const created = await call<HcRecord>(alice, 'create_round', sampleRound());
    const round = created.signed_action.hashed.hash;

    // The wait is for the two conductors to connect, as in the test above. A remote signal sent before that is lost.
    await dhtSync([alice, bob], whatsnextCell(alice).cell_id[0]);

    await call(alice, 'notify_peers', {
      peers: [bob.agentPubKey],
      signal: { type: 'RoundsChanged', changes: { rounds: [{ original_hash: round, record: created }] } },
    });

    const hit = await untilSignal(got, (s: any) => s?.type === 'RoundsChanged');
    expect(hit.changes.rounds.length).toBe(1);
    expect(encodeHashToBase64(hit.changes.rounds[0].original_hash)).toEqual(encodeHashToBase64(round));
    expect(encodeHashToBase64(hit.changes.rounds[0].record.signed_action.hashed.hash)).toEqual(
      encodeHashToBase64(round),
    );
    expect(hit.changes.items).toEqual([]);
  });
});
