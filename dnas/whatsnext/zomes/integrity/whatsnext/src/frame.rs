use hdi::prelude::*;

#[hdk_entry_helper]
#[derive(Clone, PartialEq)]
pub struct Frame {
    pub round_hash: ActionHash,
    pub group: String,
    pub name: String,
    pub question: String,
    pub trashed: bool,
}

pub fn validate_create_frame(frame: Frame) -> ExternResult<ValidateCallbackResult> {
    if frame.name.trim().is_empty() {
        return Ok(ValidateCallbackResult::Invalid(
            "Frame name must not be empty".to_string(),
        ));
    }
    if frame.question.trim().is_empty() {
        return Ok(ValidateCallbackResult::Invalid(
            "Frame question must not be empty".to_string(),
        ));
    }
    Ok(ValidateCallbackResult::Valid)
}

/// Any agent may update a Frame, but not move it to another Round.
pub fn validate_update_frame(
    original: Frame,
    frame: Frame,
) -> ExternResult<ValidateCallbackResult> {
    if frame.round_hash != original.round_hash {
        return Ok(ValidateCallbackResult::Invalid(
            "Frame round_hash must not change".to_string(),
        ));
    }
    validate_create_frame(frame)
}
