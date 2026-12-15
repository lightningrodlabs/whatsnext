import type { AppletServices } from '@theweave/api';

/**
 * What WhatsNext offers to Moss. Nothing yet: no creatables, no assets, no
 * search. `WeaveClient.connect` needs the object to exist.
 */
export const appletServices: AppletServices = {
  creatables: {},
  getAssetInfo: async () => undefined,
  search: async () => [],
};
