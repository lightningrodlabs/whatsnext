use hdk::prelude::*;
use whatsnext_integrity::*;

use crate::utils::{get_created, new_records_from_links, GetNewInput};

/// A person changes a score by creating a new one. Every Score is kept.
#[hdk_extern]
pub fn create_score(score: Score) -> ExternResult<Record> {
    let round_hash = score.round_hash.clone();
    let hash = create_entry(&EntryTypes::Score(score))?;
    create_link(round_hash, hash.clone(), LinkTypes::RoundToScores, ())?;
    get_created(hash)
}

/// Every Score of the Round whose hash is not in `known`.
#[hdk_extern]
pub fn get_scores(input: GetNewInput) -> ExternResult<Vec<Record>> {
    new_records_from_links(input.round_hash, LinkTypes::RoundToScores, input.known)
}
