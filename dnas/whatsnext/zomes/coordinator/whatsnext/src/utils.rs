use hdk::prelude::*;
use whatsnext_integrity::*;

#[derive(Serialize, Deserialize, Debug)]
pub struct UpdateInput<T> {
    pub original_hash: ActionHash,
    pub previous_hash: ActionHash,
    pub entry: T,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Versioned {
    pub original_hash: ActionHash,
    pub record: Record,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct GetNewInput {
    pub round_hash: ActionHash,
    pub known: Vec<ActionHash>,
}

/// The record an extern just created, read back from the local source chain.
pub fn get_created(hash: ActionHash) -> ExternResult<Record> {
    get(hash, GetOptions::local())?.ok_or(wasm_error!(WasmErrorInner::Guest(
        "Could not find the record just created".to_string()
    )))
}

fn link_targets(base: impl Into<AnyLinkableHash>, link_type: LinkTypes) -> ExternResult<Vec<Link>> {
    get_links(LinkQuery::try_new(base, link_type)?, GetStrategy::Local)
}

/// The record at the target of the `Updates` link with the latest timestamp, or the original record.
/// Equal timestamps: the greater target hash wins.
/// A newest target that is not found yet falls back to the next newest.
pub fn latest_record(original_hash: ActionHash) -> ExternResult<Option<Record>> {
    let mut updates: Vec<(Timestamp, ActionHash)> =
        link_targets(original_hash.clone(), LinkTypes::Updates)?
            .into_iter()
            .filter_map(|link| {
                ActionHash::try_from(link.target)
                    .ok()
                    .map(|hash| (link.timestamp, hash))
            })
            .collect();
    updates.sort_by(|a, b| {
        b.0.cmp(&a.0)
            .then_with(|| b.1.get_raw_39().cmp(a.1.get_raw_39()))
    });
    for (_, hash) in updates {
        if let Some(record) = get(hash, GetOptions::local())? {
            return Ok(Some(record));
        }
    }
    get(original_hash, GetOptions::local())
}

/// One `Versioned` per link target under `base`. Skips targets that are not found yet.
pub fn versioned_from_links(
    base: impl Into<AnyLinkableHash>,
    link_type: LinkTypes,
) -> ExternResult<Vec<Versioned>> {
    let mut versioned = Vec::new();
    for link in link_targets(base, link_type)? {
        let Ok(original_hash) = ActionHash::try_from(link.target) else {
            continue;
        };
        if let Some(record) = latest_record(original_hash.clone())? {
            versioned.push(Versioned {
                original_hash,
                record,
            });
        }
    }
    Ok(versioned)
}

/// Records at the link targets under `base` whose hash is not in `known`.
pub fn new_records_from_links(
    base: ActionHash,
    link_type: LinkTypes,
    known: Vec<ActionHash>,
) -> ExternResult<Vec<Record>> {
    let known: HashSet<ActionHash> = known.into_iter().collect();
    let mut records = Vec::new();
    for link in link_targets(base, link_type)? {
        let Ok(hash) = ActionHash::try_from(link.target) else {
            continue;
        };
        if known.contains(&hash) {
            continue;
        }
        if let Some(record) = get(hash, GetOptions::local())? {
            records.push(record);
        }
    }
    Ok(records)
}
