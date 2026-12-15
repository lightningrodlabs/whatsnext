use hdk::prelude::*;
use whatsnext_integrity::*;

use crate::utils::{get_created, versioned_from_links, UpdateInput, Versioned};

#[hdk_extern]
pub fn create_frame(frame: Frame) -> ExternResult<Record> {
    let round_hash = frame.round_hash.clone();
    let hash = create_entry(&EntryTypes::Frame(frame))?;
    create_link(round_hash, hash.clone(), LinkTypes::RoundToFrames, ())?;
    get_created(hash)
}

#[hdk_extern]
pub fn update_frame(input: UpdateInput<Frame>) -> ExternResult<Record> {
    let hash = update_entry(input.previous_hash, &EntryTypes::Frame(input.entry))?;
    create_link(input.original_hash, hash.clone(), LinkTypes::Updates, ())?;
    get_created(hash)
}

/// Every Frame of the Round, trashed ones included. `round_hash` is the Round's original action hash.
#[hdk_extern]
pub fn get_frames(round_hash: ActionHash) -> ExternResult<Vec<Versioned>> {
    versioned_from_links(round_hash, LinkTypes::RoundToFrames)
}
