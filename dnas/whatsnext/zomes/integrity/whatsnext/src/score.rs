use hdi::prelude::*;

pub const MAX_REASON_BYTES: usize = 2000;

#[hdk_entry_helper]
#[derive(Clone, PartialEq)]
pub struct Score {
    pub round_hash: ActionHash,
    pub item_hash: ActionHash,
    pub frame_hash: ActionHash,
    pub value: u8,
    pub reason: String,
    pub pass: u8,
}

pub fn validate_create_score(score: Score) -> ExternResult<ValidateCallbackResult> {
    if !(1..=5).contains(&score.value) {
        return Ok(ValidateCallbackResult::Invalid(format!(
            "Score value is {}, must be from 1 to 5",
            score.value
        )));
    }
    if !(1..=2).contains(&score.pass) {
        return Ok(ValidateCallbackResult::Invalid(format!(
            "Score pass is {}, must be 1 or 2",
            score.pass
        )));
    }
    if score.reason.len() > MAX_REASON_BYTES {
        return Ok(ValidateCallbackResult::Invalid(format!(
            "Score reason is {} bytes, over the {MAX_REASON_BYTES} byte limit",
            score.reason.len()
        )));
    }
    Ok(ValidateCallbackResult::Valid)
}
