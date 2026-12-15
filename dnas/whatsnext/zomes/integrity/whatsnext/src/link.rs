use hdi::prelude::*;

use crate::{EntryTypes, LinkTypes};

/// The check for every link type except `Updates`. Pure, so it has unit tests.
///
/// The target must be the create action of the entry type that the link type implies.
/// For the four `RoundTo*` types, the target's `round_hash` must be the link base.
pub fn check_link_target(
    link_type: &LinkTypes,
    base: &AnyLinkableHash,
    target_is_create: bool,
    target: Option<&EntryTypes>,
) -> Result<(), String> {
    let (name, wanted, round_hash) = match (link_type, target) {
        (LinkTypes::AllRounds, Some(EntryTypes::Round(_))) => return create_only("AllRounds", target_is_create),
        (LinkTypes::RoundToItems, Some(EntryTypes::Item(item))) => {
            ("RoundToItems", "an Item", Some(&item.round_hash))
        }
        (LinkTypes::RoundToFrames, Some(EntryTypes::Frame(frame))) => {
            ("RoundToFrames", "a Frame", Some(&frame.round_hash))
        }
        (LinkTypes::RoundToScores, Some(EntryTypes::Score(score))) => {
            ("RoundToScores", "a Score", Some(&score.round_hash))
        }
        (LinkTypes::RoundToAllocations, Some(EntryTypes::Allocation(allocation))) => (
            "RoundToAllocations",
            "an Allocation",
            Some(&allocation.round_hash),
        ),
        (LinkTypes::AllRounds, _) => ("AllRounds", "a Round", None),
        (LinkTypes::RoundToItems, _) => ("RoundToItems", "an Item", None),
        (LinkTypes::RoundToFrames, _) => ("RoundToFrames", "a Frame", None),
        (LinkTypes::RoundToScores, _) => ("RoundToScores", "a Score", None),
        (LinkTypes::RoundToAllocations, _) => ("RoundToAllocations", "an Allocation", None),
        (LinkTypes::Updates, _) => {
            return Err("An Updates link has its own check".to_string());
        }
    };
    let Some(round_hash) = round_hash else {
        return Err(format!("A link of type {name} must point to {wanted}"));
    };
    if AnyLinkableHash::from(round_hash.clone()) != *base {
        return Err(format!("A link of type {name} must start at the round of its target"));
    }
    create_only(name, target_is_create)
}

fn create_only(name: &str, target_is_create: bool) -> Result<(), String> {
    if target_is_create {
        Ok(())
    } else {
        Err(format!("A link of type {name} must point to a create action"))
    }
}

/// The check for an `Updates` link. Pure, so it has unit tests.
///
/// The target must be an update action, of the same entry type as the base.
pub fn check_updates_link(
    base_type: Option<&EntryType>,
    target_type: Option<&EntryType>,
    target_is_update: bool,
) -> Result<(), String> {
    if !target_is_update {
        return Err("An Updates link must point to an update action".to_string());
    }
    match (base_type, target_type) {
        (Some(base), Some(target)) if base == target => Ok(()),
        _ => Err("An Updates link must join two records of the same entry type".to_string()),
    }
}

/// Reads the target (and for `Updates` the base) with `must_get_*` only, so every validator
/// reaches the same result.
pub fn validate_create_link(
    link_type: LinkTypes,
    link: &CreateLinkData,
) -> ExternResult<ValidateCallbackResult> {
    let Some(target_hash) = link.target_address.clone().into_action_hash() else {
        return Ok(ValidateCallbackResult::Invalid(
            "A link target must be an action hash".to_string(),
        ));
    };
    let target = must_get_valid_record(target_hash)?;
    let checked = match link_type {
        LinkTypes::Updates => {
            let Some(base_hash) = link.base_address.clone().into_action_hash() else {
                return Ok(ValidateCallbackResult::Invalid(
                    "An Updates link base must be an action hash".to_string(),
                ));
            };
            let base = must_get_action(base_hash)?;
            check_updates_link(
                base.action().entry_type(),
                target.action().entry_type(),
                target.action().action_type() == ActionType::Update,
            )
        }
        _ => check_link_target(
            &link_type,
            &link.base_address,
            target.action().action_type() == ActionType::Create,
            app_entry(&target)?.as_ref(),
        ),
    };
    Ok(match checked {
        Ok(()) => ValidateCallbackResult::Valid,
        Err(message) => ValidateCallbackResult::Invalid(message),
    })
}

/// The app entry of the record, or `None` when it has none of this zome.
fn app_entry(record: &Record) -> ExternResult<Option<EntryTypes>> {
    let Some(EntryType::App(def)) = record.action().entry_type() else {
        return Ok(None);
    };
    let Some(entry) = record.entry().as_option() else {
        return Ok(None);
    };
    EntryTypes::deserialize_from_type(def.zome_index, def.entry_index, entry)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Allocation, Frame, Item, Round, Score, Stage};

    fn hash(byte: u8) -> ActionHash {
        ActionHash::from_raw_36(vec![byte; 36])
    }

    fn base(byte: u8) -> AnyLinkableHash {
        hash(byte).into()
    }

    fn round() -> EntryTypes {
        EntryTypes::Round(Round {
            title: "Q1".to_string(),
            description: String::new(),
            stage: Stage::Collect,
            members_add_items: true,
            members_add_frames: false,
            trashed: false,
        })
    }

    fn item(round: u8) -> EntryTypes {
        EntryTypes::Item(Item {
            round_hash: hash(round),
            title: "Offline invites".to_string(),
            description: String::new(),
            trashed: false,
        })
    }

    fn frame(round: u8) -> EntryTypes {
        EntryTypes::Frame(Frame {
            round_hash: hash(round),
            group: String::new(),
            name: "Families".to_string(),
            question: "How much?".to_string(),
            trashed: false,
        })
    }

    fn score(round: u8) -> EntryTypes {
        EntryTypes::Score(Score {
            round_hash: hash(round),
            item_hash: hash(8),
            frame_hash: hash(9),
            value: 3,
            reason: String::new(),
            pass: 1,
        })
    }

    fn allocation(round: u8) -> EntryTypes {
        EntryTypes::Allocation(Allocation {
            round_hash: hash(round),
            points: vec![],
        })
    }

    fn app_type(index: u8) -> EntryType {
        EntryType::App(AppEntryDef::new(
            index.into(),
            0.into(),
            EntryVisibility::Public,
        ))
    }

    #[test]
    fn each_link_type_accepts_its_own_entry_type_in_the_same_round() {
        let cases = [
            (LinkTypes::AllRounds, round()),
            (LinkTypes::RoundToItems, item(1)),
            (LinkTypes::RoundToFrames, frame(1)),
            (LinkTypes::RoundToScores, score(1)),
            (LinkTypes::RoundToAllocations, allocation(1)),
        ];
        for (link_type, target) in cases {
            assert_eq!(
                check_link_target(&link_type, &base(1), true, Some(&target)),
                Ok(())
            );
        }
    }

    #[test]
    fn a_round_to_scores_link_to_an_item_is_rejected() {
        assert_eq!(
            check_link_target(&LinkTypes::RoundToScores, &base(1), true, Some(&item(1))),
            Err("A link of type RoundToScores must point to a Score".to_string())
        );
    }

    #[test]
    fn every_link_type_rejects_another_entry_type_and_a_missing_entry() {
        let wrong = [
            (LinkTypes::AllRounds, item(1)),
            (LinkTypes::RoundToItems, frame(1)),
            (LinkTypes::RoundToFrames, item(1)),
            (LinkTypes::RoundToScores, allocation(1)),
            (LinkTypes::RoundToAllocations, score(1)),
        ];
        for (link_type, target) in wrong {
            assert!(check_link_target(&link_type, &base(1), true, Some(&target)).is_err());
            assert!(check_link_target(&link_type, &base(1), true, None).is_err());
        }
    }

    #[test]
    fn a_round_to_items_link_whose_item_belongs_to_another_round_is_rejected() {
        assert_eq!(
            check_link_target(&LinkTypes::RoundToItems, &base(2), true, Some(&item(1))),
            Err("A link of type RoundToItems must start at the round of its target".to_string())
        );
    }

    #[test]
    fn the_other_round_link_types_reject_another_round_too() {
        let cases = [
            (LinkTypes::RoundToFrames, frame(1)),
            (LinkTypes::RoundToScores, score(1)),
            (LinkTypes::RoundToAllocations, allocation(1)),
        ];
        for (link_type, target) in cases {
            assert!(check_link_target(&link_type, &base(2), true, Some(&target)).is_err());
        }
    }

    #[test]
    fn a_link_to_an_update_action_is_rejected() {
        assert_eq!(
            check_link_target(&LinkTypes::RoundToItems, &base(1), false, Some(&item(1))),
            Err("A link of type RoundToItems must point to a create action".to_string())
        );
        assert_eq!(
            check_link_target(&LinkTypes::AllRounds, &base(1), false, Some(&round())),
            Err("A link of type AllRounds must point to a create action".to_string())
        );
    }

    #[test]
    fn an_updates_link_joins_an_update_to_a_record_of_the_same_type() {
        assert_eq!(
            check_updates_link(Some(&app_type(1)), Some(&app_type(1)), true),
            Ok(())
        );
    }

    #[test]
    fn an_updates_link_to_a_record_of_another_type_is_rejected() {
        assert_eq!(
            check_updates_link(Some(&app_type(2)), Some(&app_type(1)), true),
            Err("An Updates link must join two records of the same entry type".to_string())
        );
        assert!(check_updates_link(None, Some(&app_type(1)), true).is_err());
    }

    #[test]
    fn an_updates_link_to_a_create_action_is_rejected() {
        assert_eq!(
            check_updates_link(Some(&app_type(1)), Some(&app_type(1)), false),
            Err("An Updates link must point to an update action".to_string())
        );
    }
}
