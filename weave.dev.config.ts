import { defineConfig } from '@theweave/cli';

export default defineConfig({
  toolCurations: [],
  groups: [
    {
      name: 'Community',
      networkSeed: 'whatsnext-dev-seed-0001',
      icon: { type: 'filesystem', path: './ui/icon.png' },
      creatingAgent: {
        agentIdx: 1,
        agentProfile: { nickname: 'Alice', avatar: { type: 'filesystem', path: './ui/icon.png' } },
      },
      joiningAgents: [
        {
          agentIdx: 2,
          agentProfile: { nickname: 'Bob', avatar: { type: 'filesystem', path: './ui/icon.png' } },
        },
      ],
      applets: [
        { name: 'whatsnext', instanceName: 'whatsnext', registeringAgent: 1, joiningAgents: [2] },
      ],
    },
  ],
  applets: [
    {
      name: 'whatsnext',
      subtitle: 'group prioritization',
      description: 'Collect proposals, score them and see what the group wants next.',
      icon: { type: 'filesystem', path: './ui/icon.png' },
      source: { type: 'localhost', happPath: './workdir/whatsnext.happ', uiPort: 8888 },
    },
  ],
});
