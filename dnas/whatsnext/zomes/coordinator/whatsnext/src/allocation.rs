use hdk::prelude::*;
use whatsnext_integrity::*;

use crate::utils::{get_created, new_records_from_links, GetNewInput};

/// A person changes an allocation by setting a new one. Every Allocation is kept.
#[hdk_extern]
pub fn set_allocation(allocation: Allocation) -> ExternResult<Record> {
    let round_hash = allocation.round_hash.clone();
    let hash = create_entry(&EntryTypes::Allocation(allocation))?;
    create_link(round_hash, hash.clone(), LinkTypes::RoundToAllocations, ())?;
    get_created(hash)
}

/// Every Allocation of the Round whose hash is not in `known`.
#[hdk_extern]
pub fn get_allocations(input: GetNewInput) -> ExternResult<Vec<Record>> {
    new_records_from_links(input.round_hash, LinkTypes::RoundToAllocations, input.known)
}
