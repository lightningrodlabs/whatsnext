use hdi::prelude::*;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Stage {
    Collect,
    Score,
    Reveal,
    Rescore,
    Final,
}

#[hdk_entry_helper]
#[derive(Clone, PartialEq)]
pub struct Round {
    pub title: String,
    pub description: String,
    pub stage: Stage,
    pub members_add_items: bool,
    pub members_add_frames: bool,
    /// A removed round. The round list hides it. It stays on the DHT.
    pub trashed: bool,
}

pub fn validate_create_round(round: Round) -> ExternResult<ValidateCallbackResult> {
    if round.title.trim().is_empty() {
        return Ok(ValidateCallbackResult::Invalid(
            "Round title must not be empty".to_string(),
        ));
    }
    Ok(ValidateCallbackResult::Valid)
}

/// Any agent may update a Round.
pub fn validate_update_round(
    _original: Round,
    round: Round,
) -> ExternResult<ValidateCallbackResult> {
    validate_create_round(round)
}
