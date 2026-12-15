use hdi::prelude::*;

#[hdk_entry_helper]
#[derive(Clone, PartialEq)]
pub struct Item {
    pub round_hash: ActionHash,
    pub title: String,
    pub description: String,
    pub trashed: bool,
}

pub fn validate_create_item(item: Item) -> ExternResult<ValidateCallbackResult> {
    if item.title.trim().is_empty() {
        return Ok(ValidateCallbackResult::Invalid(
            "Item title must not be empty".to_string(),
        ));
    }
    Ok(ValidateCallbackResult::Valid)
}

/// Any agent may update an Item, but not move it to another Round.
pub fn validate_update_item(original: Item, item: Item) -> ExternResult<ValidateCallbackResult> {
    if item.round_hash != original.round_hash {
        return Ok(ValidateCallbackResult::Invalid(
            "Item round_hash must not change".to_string(),
        ));
    }
    validate_create_item(item)
}
