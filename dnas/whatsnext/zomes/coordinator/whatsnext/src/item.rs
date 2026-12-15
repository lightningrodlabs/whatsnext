use hdk::prelude::*;
use whatsnext_integrity::*;

use crate::utils::{get_created, versioned_from_links, UpdateInput, Versioned};

#[hdk_extern]
pub fn create_item(item: Item) -> ExternResult<Record> {
    let round_hash = item.round_hash.clone();
    let hash = create_entry(&EntryTypes::Item(item))?;
    create_link(round_hash, hash.clone(), LinkTypes::RoundToItems, ())?;
    get_created(hash)
}

#[hdk_extern]
pub fn update_item(input: UpdateInput<Item>) -> ExternResult<Record> {
    let hash = update_entry(input.previous_hash, &EntryTypes::Item(input.entry))?;
    create_link(input.original_hash, hash.clone(), LinkTypes::Updates, ())?;
    get_created(hash)
}

/// Every Item of the Round, trashed ones included. `round_hash` is the Round's original action hash.
#[hdk_extern]
pub fn get_items(round_hash: ActionHash) -> ExternResult<Vec<Versioned>> {
    versioned_from_links(round_hash, LinkTypes::RoundToItems)
}
