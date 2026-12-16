# WhatsNext documentation

## Terms

- **Prioritization**: one exercise, for example "Which features do we build next?". A tool instance holds many prioritizations. The code calls a prioritization a round.
- **Item**: one thing to prioritize. An item has a title and a description.
- **Frame**: a point of view from which people score items, for example "Families" or "Cost". A frame has a name, a question and an optional heading. The heading groups frames on screen. Every question is phrased so that a higher score is better.
- **Score**: one person's value from 1 to 5, plus a reason, for one item in one frame. A person scores only the frames they choose.
- **Pass**: pass 1 is the first scoring. Pass 2 is the re-score after the discussion.
- **Importance**: one person's view of how much each frame matters, set with one slider per frame. The tool turns the sliders into shares that sum to 100 percent. The shares of all people set how much each frame weighs in the ranked list.
- **Steward**: a person who can create prioritizations, edit them, remove them and move them from stage to stage.
- **Stage**: the step a prioritization is at. There are five stages.

## Stages

A steward moves a prioritization through five stages, in this order. A steward can also move it back one stage.

| Stage | What members do | What members see |
|---|---|---|
| Collect | Add items and frames. Two switches can turn this off. A steward sets them at the start and changes them later with "Edit" | Items and frames |
| Score | Give pass-1 scores and reasons. Set the importance of the frames | Only their own scores |
| Reveal | Read and discuss | All pass-1 scores and reasons |
| Re-score | Give pass-2 scores where they changed their mind | All pass-1 scores. Only their own pass-2 scores |
| Final | Read | All scores. A pass-2 score replaces the same person's pass-1 score |

A bar at the top of every prioritization shows the stage ("Step 2 of 5: Score"), how far the group is in that stage, and what you do next.

## Who is a steward

Steward rights follow the Moss group. If a person has the Steward or Progenitor role in any Moss group that has this tool instance, that person is a steward.

- In an unstewarded (open) Moss group, Moss gives every member the Progenitor role. So everyone is a steward.
- In a stewarded (strict) Moss group, only the group's stewards are stewards in WhatsNext.
- Outside Moss, in a developer run, everyone is a steward.

The UI enforces steward rights. The network does not, because the network cannot see Moss roles. Any steward can edit any prioritization. When two stewards edit the same one, the later edit wins.

A steward edits a prioritization with the "Edit" button at its top. The form changes the title, the description and the two switches. The form also has "Remove prioritization". A removed prioritization goes out of every member's list.

## Moss integration

- A prioritization is a Moss asset. The round button beside its title puts it in the pocket.
- Moss search finds prioritizations by title, and by the titles and descriptions of their items.
- The tool follows the theme of the Moss group, light or dark.

## Known limits

- **Scores are public on the network.** Every score is a public entry. Only the UI hides scores by stage. In a group whose members trust each other, this stops people from following the first scores they see. It does not stop a member who reads the network data directly.
- **A removed prioritization stays on the network.** The UI hides it and stops fetching it. No screen brings it back.
- **A stewarded dev group.** The Weave CLI (version 0.16.0-rc.14) creates every dev group as an open group. To test member rights, create a stewarded group by hand in the Moss dev window and add WhatsNext to it.
