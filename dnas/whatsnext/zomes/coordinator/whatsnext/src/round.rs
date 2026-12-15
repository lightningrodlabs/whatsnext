use hdk::prelude::*;
use whatsnext_integrity::*;

use crate::utils::{versioned_from_links, UpdateInput, Versioned};

const ALL_ROUNDS: &str = "all_rounds";

fn get_created(hash: ActionHash) -> ExternResult<Record> {
    get(hash, GetOptions::local())?.ok_or(wasm_error!(WasmErrorInner::Guest(
        "Could not find the record just created".to_string()
    )))
}

#[hdk_extern]
pub fn create_round(round: Round) -> ExternResult<Record> {
    let hash = create_entry(&EntryTypes::Round(round))?;
    create_link(
        Path::from(ALL_ROUNDS).path_entry_hash()?,
        hash.clone(),
        LinkTypes::AllRounds,
        (),
    )?;
    get_created(hash)
}

#[hdk_extern]
pub fn update_round(input: UpdateInput<Round>) -> ExternResult<Record> {
    let hash = update_entry(input.previous_hash, &EntryTypes::Round(input.entry))?;
    create_link(input.original_hash, hash.clone(), LinkTypes::Updates, ())?;
    get_created(hash)
}

#[hdk_extern]
pub fn get_rounds(_: ()) -> ExternResult<Vec<Versioned>> {
    versioned_from_links(
        Path::from(ALL_ROUNDS).path_entry_hash()?,
        LinkTypes::AllRounds,
    )
}
