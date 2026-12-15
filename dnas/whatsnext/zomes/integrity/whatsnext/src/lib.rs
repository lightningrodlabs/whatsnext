use hdi::prelude::*;

pub mod allocation;
pub use allocation::*;
pub mod frame;
pub use frame::*;
pub mod item;
pub use item::*;
pub mod link;
pub use link::*;
pub mod round;
pub use round::*;
pub mod score;
pub use score::*;

#[derive(Serialize, Deserialize)]
#[serde(tag = "type")]
#[hdk_entry_types]
#[unit_enum(UnitEntryTypes)]
pub enum EntryTypes {
    Round(Round),
    Item(Item),
    Frame(Frame),
    Score(Score),
    Allocation(Allocation),
}

#[derive(Serialize, Deserialize)]
#[hdk_link_types]
pub enum LinkTypes {
    AllRounds,
    RoundToItems,
    RoundToFrames,
    RoundToScores,
    RoundToAllocations,
    Updates,
}

#[hdk_extern]
pub fn genesis_self_check(_data: GenesisSelfCheckData) -> ExternResult<ValidateCallbackResult> {
    Ok(ValidateCallbackResult::Valid)
}

#[hdk_extern]
pub fn validate(op: Op) -> ExternResult<ValidateCallbackResult> {
    match op.flattened::<EntryTypes, LinkTypes>()? {
        FlatOp::CreateEntry(store_entry) => match store_entry {
            OpEntry::CreateEntry { app_entry, .. } => validate_create(app_entry),
            OpEntry::UpdateEntry { app_entry, action } => validate_update(app_entry, &action.data),
            _ => Ok(ValidateCallbackResult::Valid),
        },
        FlatOp::Update(update) => match update {
            OpUpdate::Entry { app_entry, action } => validate_update(app_entry, &action.data),
            _ => Ok(ValidateCallbackResult::Valid),
        },
        FlatOp::Delete(delete) => validate_delete(delete.action.data.deletes_address.clone()),
        FlatOp::Link(OpLink::CreateLink { link_type, action }) => {
            validate_create_link(link_type, &action.data)
        }
        FlatOp::Link(OpLink::DeleteLink { .. }) => Ok(link_delete_invalid()),
        FlatOp::CreateRecord(record) => match record {
            OpRecord::CreateEntry { app_entry, .. } => validate_create(app_entry),
            OpRecord::UpdateEntry { app_entry, action } => validate_update(app_entry, &action.data),
            OpRecord::DeleteEntry { action } => {
                validate_delete(action.data.deletes_address.clone())
            }
            OpRecord::CreateLink { link_type, action } => {
                validate_create_link(link_type, &action.data)
            }
            OpRecord::DeleteLink { .. } => Ok(link_delete_invalid()),
            _ => Ok(ValidateCallbackResult::Valid),
        },
        _ => Ok(ValidateCallbackResult::Valid),
    }
}

fn validate_create(app_entry: EntryTypes) -> ExternResult<ValidateCallbackResult> {
    match app_entry {
        EntryTypes::Round(round) => validate_create_round(round),
        EntryTypes::Item(item) => validate_create_item(item),
        EntryTypes::Frame(frame) => validate_create_frame(frame),
        EntryTypes::Score(score) => validate_create_score(score),
        EntryTypes::Allocation(allocation) => validate_create_allocation(allocation),
    }
}

fn validate_update(
    app_entry: EntryTypes,
    update: &UpdateData,
) -> ExternResult<ValidateCallbackResult> {
    // Scores and Allocations are rejected first: no update of them is valid, so the
    // original is not fetched.
    let never = match &app_entry {
        EntryTypes::Score(_) => Some("Scores cannot be updated"),
        EntryTypes::Allocation(_) => Some("Allocations cannot be updated"),
        _ => None,
    };
    if let Some(message) = never {
        return Ok(ValidateCallbackResult::Invalid(message.to_string()));
    }
    let original_record = must_get_valid_record(update.original_action_address.clone())?;
    if original_record.action().entry_type() != Some(&update.entry_type) {
        return Ok(ValidateCallbackResult::Invalid(
            "An update must keep the entry type of the original".to_string(),
        ));
    }
    match app_entry {
        EntryTypes::Round(round) => match original_entry::<Round>(&original_record)? {
            Some(original) => validate_update_round(original, round),
            None => Ok(original_missing()),
        },
        EntryTypes::Item(item) => match original_entry::<Item>(&original_record)? {
            Some(original) => validate_update_item(original, item),
            None => Ok(original_missing()),
        },
        EntryTypes::Frame(frame) => match original_entry::<Frame>(&original_record)? {
            Some(original) => validate_update_frame(original, frame),
            None => Ok(original_missing()),
        },
        EntryTypes::Score(_) | EntryTypes::Allocation(_) => Ok(ValidateCallbackResult::Invalid(
            "Scores and Allocations cannot be updated".to_string(),
        )),
    }
}

fn original_entry<T>(record: &Record) -> ExternResult<Option<T>>
where
    T: TryFrom<SerializedBytes, Error = SerializedBytesError>,
{
    record
        .entry()
        .to_app_option::<T>()
        .map_err(|e| wasm_error!(WasmErrorInner::Serialize(e)))
}

fn original_missing() -> ValidateCallbackResult {
    ValidateCallbackResult::Invalid("The original entry of an update is missing".to_string())
}

/// Every app entry in this DNA is permanent. A Round, an Item or a Frame is removed
/// with an update that sets its `trashed` field. Scores and Allocations are never removed.
fn validate_delete(deletes_address: ActionHash) -> ExternResult<ValidateCallbackResult> {
    let original = must_get_action(deletes_address)?;
    match original.action().entry_type() {
        Some(EntryType::App(_)) => Ok(ValidateCallbackResult::Invalid(
            "Entries cannot be deleted".to_string(),
        )),
        _ => Ok(ValidateCallbackResult::Valid),
    }
}

fn link_delete_invalid() -> ValidateCallbackResult {
    ValidateCallbackResult::Invalid("Links cannot be deleted".to_string())
}
