import {
  CellType,
  decodeHashFromBase64,
  encodeHashToBase64,
  type AppClient,
  type DnaHash,
} from '@holochain/client';
import type { AppletServices, SearchHit, SearchOptions } from '@theweave/api';
import { ROUND_ICON } from './icons';
import { searchRounds, type Searchable } from './moss-search';
import { toVersioned } from './records';
import { ROLE_NAME, type Item, type Round } from './types';
import { WhatsnextClient, type VersionedRecord } from './whatsnext-client';

/** The hash of the WhatsNext DNA in this tool instance. A WAL of a prioritization starts with it. */
export async function dnaHashOf(appletClient: AppClient): Promise<DnaHash> {
  const info = await appletClient.appInfo();
  const cell = info?.cell_info[ROLE_NAME]?.find((c) => c.type === CellType.Provisioned);
  if (cell?.type !== CellType.Provisioned) throw new Error('whatsnext cell not found');
  return cell.value.cell_id[0];
}

/** A Holochain action timestamp is in microseconds. */
const millisOf = (v: VersionedRecord) => Math.floor(Number(v.record.signed_action.hashed.content.header.timestamp) / 1000);

/** Every prioritization that is not removed, with its live items, as search reads them. */
async function searchables(client: WhatsnextClient): Promise<Searchable[]> {
  const out: Searchable[] = [];
  for (const record of await client.getRounds()) {
    try {
      const round = toVersioned<Round>(record);
      if (round.entry.trashed) continue;
      const items = (await client.getItems(record.original_hash)).flatMap((r) => {
        try {
          const item = toVersioned<Item>(r).entry;
          return item.trashed ? [] : [{ title: item.title, description: item.description }];
        } catch {
          return [];
        }
      });
      out.push({
        hash: round.originalHash,
        title: round.entry.title,
        description: round.entry.description,
        lastModified: millisOf(record),
        items,
      });
    } catch {
      // A record that does not decode is not a result.
    }
  }
  return out;
}

async function search(appletClient: AppClient, query: string, options: SearchOptions): Promise<SearchHit[]> {
  const [dnaHash, rounds] = await Promise.all([dnaHashOf(appletClient), searchables(new WhatsnextClient(appletClient))]);
  return searchRounds(rounds, query, options).map((f) => ({
    wal: { hrl: [dnaHash, decodeHashFromBase64(f.hash)] },
    assetInfo: { name: f.title, icon_src: ROUND_ICON },
    matches: f.matches.length > 0 ? f.matches : undefined,
    matchCount: f.matchCount > f.matches.length ? f.matchCount : undefined,
    lastModified: f.lastModified,
  }));
}

/**
 * What WhatsNext offers to Moss. A prioritization is an asset: it has a name and an icon,
 * it can go in the pocket, and Moss search finds it by its title, its description and its items.
 */
export const appletServices: AppletServices = {
  creatables: {},
  getAssetInfo: async (appletClient, wal) => {
    try {
      const wanted = encodeHashToBase64(wal.hrl[1]);
      const records = await new WhatsnextClient(appletClient).getRounds();
      const round = records.map((r) => toVersioned<Round>(r)).find((r) => r.originalHash === wanted);
      // A removed prioritization, or one this device does not hold yet, is not an error.
      if (!round || round.entry.trashed) return undefined;
      return { name: round.entry.title, icon_src: ROUND_ICON };
    } catch {
      return undefined;
    }
  },
  // For a Moss that does not call searchAssets.
  search: async (appletClient, _appletHash, _weaveServices, searchFilter) =>
    (await search(appletClient, searchFilter, { limit: 50, maxMatchesPerHit: 0 })).map((h) => h.wal),
  searchAssets: async (appletClient, _appletHash, _weaveServices, searchFilter, options) =>
    search(appletClient, searchFilter, options),
};
