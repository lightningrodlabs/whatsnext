# WhatsNext design

WhatsNext is a Moss tool for collective prioritization in a small group. The first use is the Moss early-movers group, who decide which features to build next. A second use is any short list a team must order, for example a comms team that picks which blog posts to write first.

## Why

Research on group judgment gives four rules, and the tool applies them.

1. People score alone before they see other scores. Open discussion anchors on the first voice and on what everyone already knows (Delphi studies, hidden-profile studies).
2. People score each point of view separately, and the overall ranking comes last (Kahneman's mediating assessments protocol).
3. Disagreement is the useful output. A wide spread on one item means people read the item or the frame differently.
4. After the reveal, the group discusses only the disagreements and scores again.

## Size

A round has 5 to 10 items in the usual case and 20 at most. A group has about 20 people, with a range of 10 to 50.

## Terms

- Round: one prioritization exercise. A tool instance holds many rounds.
- Item: one thing to prioritize, with a title and a description.
- Frame: a point of view from which people score items. A frame has a name, a question, and a group label. Examples: "Families", "Mutual-aid networks", "Secrecy", "Cost". The group label is plain text that groups frames on screen, for example "Users", "Pain", "Delivery". Every question is phrased so that a higher score is better.
- Score: one person's 1 to 5 value plus a reason, for one item in one frame. A person scores only the frames they choose.
- Pass: 1 is the first scoring. 2 is the re-score after discussion.
- Allocation: one person's split of 100 points across the frames of a round.
- Steward: a person who can create and configure rounds and change the stage.

## Stages

The steward moves a round through five stages and can move it back.

| Stage | What members do | What members see |
|---|---|---|
| collect | Add items and frames. The round switches can turn this off | Items and frames |
| score | Give pass-1 scores and reasons. Split 100 points | Only their own scores |
| reveal | Read and discuss | All pass-1 scores and reasons |
| rescore | Give pass-2 scores where they changed their mind | All pass-1 scores. Only their own pass-2 scores |
| final | Read | All scores. If a pass-2 score exists, it is the effective score. If not, the pass-1 score is |

Scores are public entries on the network. The UI hides them by stage. This stops anchoring in a group that trusts its members. It does not stop a member who reads the network directly. This is an accepted limit.

## Stewards

Steward status follows the Moss group. A steward is a person who holds the Steward or Progenitor role in any group that has this tool instance. Moss reports every member of a group without a progenitor as Progenitor. Thus everyone is a steward in an open group, and only the group's stewards are stewards in a strict group. Outside Moss (developer runs), everyone is a steward.

The DNA cannot see Moss roles, so the UI enforces steward rights and the DNA does not. Any steward can edit any round. When two stewards edit the same round, the later edit wins.

## Setup

A steward creates a round on one screen:

1. Pick a bundled template or start blank.
2. Edit the title, the items, and the frames.
3. Set two switches: members can add items, members can add frames.

A template is a JSON file in the UI with a name, a description, and a list of frames. Three templates ship: "Features by user type", "Features by burning pain", "Content pieces".

## Views

- Score view: pick a frame, then score each item with a 1 to 5 control and a reason field.
- Grid: items as rows, frames as columns. Each cell shows the mean score as color and the spread as a marker. A cell opens to each person's score and reason.
- Ranked list: items sorted by combined score, with one weight slider per frame. Three weight sources: group (the mean of all allocations), mine (my allocation), and what-if (sliders moved by hand, not saved).

## Process view

Every person must know where the round is at all times. A process bar sits at the top of a round in every tab. It shows three things:

1. The step: the five stages in order, with the current one marked, as "Step 2 of 5: Score".
2. The completion of the current stage. In the two scoring stages, the bar shows how many people of the group scored and how many split their points. It also shows how many people fully scored each frame. In the reveal and final stages, the bar shows how many cells are split, mixed and aligned.
3. The person's own state and next action, for example "You scored 14 of 20".

The round list shows the step and the completion for each round in one line.

The bar counts other people's scores during the scoring stages. It never shows their values before the reveal.

The group size is the number of people who joined the tool instance, which Moss reports. Outside Moss, the group size is the number of scorers seen.

## Calculations

- Cell mean: the mean of the effective scores for that item and frame.
- Cell spread: the population standard deviation. Alignment is "aligned" at 0.7 or less, "mixed" at 1.2 or less, "split" above 1.2, and "none" with fewer than 2 scores.
- Combined score for an item: the weighted mean of its cell means, over frames that have at least one score for that item. Items with no scores sort last.
- Group weights: for each frame, the mean points over all allocations, then scaled so the frames sum to 100. With no allocations, all frames weigh the same.

## Updates

After a write, the writer's app signals the other members of the tool instance, and their apps refetch. Each app also refetches every 15 seconds, which covers a missed signal.

## Not in this version

- Scores that are secret on the network
- Pairwise voting
- Saving a setup as a template
- A timed reveal
- Copying items from an earlier round
- Links from items to assets in other Moss tools

## Build approach

Three approaches were considered.

1. Own DNA with entries and links, in the style of Emergence. Scores are public and the UI hides them by stage. Chosen, because the concern is anchoring and not cheating.
2. The same with private score entries that each author publishes at the reveal. Rejected: each score stays hidden until its author comes back online. With 20 people, the reveal arrives in pieces.
3. One shared live document, in the style of Kando and Notebooks. Rejected: a score is not tied to its author, and up to 50 people write to one document.

## Code base

The build setup, the Svelte 5 UI shell, the Moss connection code, the peer signals and the test setup come from Ark. Ark is the most current Moss tool that keeps its data as its own entries and links. The template picker follows Emergence.
