import { assert, test } from 'vitest';
import { runScenario } from '@holochain-open-dev/tryorama';
import { appSource, call } from '../common.js';

test('ping', async () => {
  await runScenario(async scenario => {
    const [alice] = await scenario.addPlayersWithApps([appSource]);
    assert.equal(await call<string>(alice, 'ping', null), 'pong');
  });
});
