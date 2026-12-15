use hdi::prelude::*;

pub const MAX_ALLOCATION_POINTS: u64 = 100;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct FramePoints {
    pub frame_hash: ActionHash,
    pub points: u32,
}

#[hdk_entry_helper]
#[derive(Clone, PartialEq)]
pub struct Allocation {
    pub round_hash: ActionHash,
    pub points: Vec<FramePoints>,
}

pub fn validate_create_allocation(allocation: Allocation) -> ExternResult<ValidateCallbackResult> {
    // Sum as u64 so many large u32 values cannot overflow.
    let total: u64 = allocation.points.iter().map(|p| p.points as u64).sum();
    if total > MAX_ALLOCATION_POINTS {
        return Ok(ValidateCallbackResult::Invalid(format!(
            "Allocation points sum to {total}, over the {MAX_ALLOCATION_POINTS} point limit"
        )));
    }
    Ok(ValidateCallbackResult::Valid)
}
