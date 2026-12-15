# WhatsNext

WhatsNext is a tool for [Moss](https://theweave.social), an app in which groups share tools. WhatsNext helps a small group decide what to do next. Each person scores a short list of items alone, from several points of view, before they see anyone else's scores. The tool then shows where the group agrees and where it disagrees, so that the discussion goes to the disagreements, and people score again.

## Terms

- **Round**: one prioritization exercise, for example "Which features do we build next?". A tool instance holds many rounds.
- **Item**: one thing to prioritize. An item has a title and a description.
- **Frame**: a point of view from which people score items, for example "Families" or "Cost". A frame has a name, a question and a group label. The group label groups frames on screen. Every question is phrased so that a higher score is better.
- **Score**: one person's value from 1 to 5, plus a reason, for one item in one frame. A person scores only the frames they choose.
- **Pass**: pass 1 is the first scoring. Pass 2 is the re-score after the discussion.
- **Allocation**: one person's split of 100 points across the frames of a round. The allocations set how much each frame weighs in the ranked list.
- **Steward**: a person who can create rounds, edit them, remove them and move them from stage to stage.
- **Stage**: the step a round is at. A round has five stages.

## Stages

A steward moves a round through five stages, in this order. A steward can also move a round back one stage.

| Stage | What members do | What members see |
|---|---|---|
| Collect | Add items and frames. Two switches on the round can turn this off. A steward sets them when the round is created and changes them later with "Edit" | Items and frames |
| Score | Give pass-1 scores and reasons. Split 100 points | Only their own scores |
| Reveal | Read and discuss | All pass-1 scores and reasons |
| Re-score | Give pass-2 scores where they changed their mind | All pass-1 scores. Only their own pass-2 scores |
| Final | Read | All scores. A pass-2 score replaces the same person's pass-1 score |

A bar at the top of every round shows the stage ("Step 2 of 5: Score"), how far the group is in that stage, and what you do next.

## Who is a steward

Steward rights follow the Moss group. If a person has the Steward or Progenitor role in any Moss group that has this tool instance, that person is a steward.

- In an unstewarded (open) Moss group, Moss gives every member the Progenitor role. So everyone is a steward.
- In a stewarded (strict) Moss group, only the group's stewards are stewards in WhatsNext.
- Outside Moss, in a developer run, everyone is a steward.

The UI enforces steward rights. The network does not, because the network cannot see Moss roles. Any steward can edit any round. When two stewards edit the same round, the later edit wins.

A steward edits a round with the "Edit" button at the top of the round. The form changes the title, the description and the two switches. The form also has "Remove prioritization". A removed round goes out of every member's round list.

## Known limits

- **Scores are public on the network.** Every score is a public entry. Only the UI hides scores by stage. In a group whose members trust each other, this stops people from following the first scores they see. It does not stop a member who reads the network data directly.
- **A removed round stays on the network.** The UI hides it and stops fetching it. No screen brings it back.

## Requirements

- [Nix](https://nixos.org/download) with flakes turned on (`experimental-features = nix-command flakes`).

All commands below run inside the Nix development shell. The shell supplies Holochain, Rust, Node.js and the other tools. Either open the shell once with `nix develop` and run the commands in it, or put `nix develop -c` in front of each command, for example `nix develop -c npm test`.

Install the packages once, inside the shell:

```bash
npm install
```

## Commands

| Command | What it does |
|---|---|
| `npm start` | Builds the app and opens two agent windows, outside Moss. An agent is one person's copy of the app, with its own key. |
| `npm run start:moss` | Builds nothing. Runs the UI dev server and opens two Moss windows: agent 1 (Alice) and agent 2 (Bob). Both are in the group "Community", which has WhatsNext installed. Run `npm run build:happ` first. |
| `npm test` | Runs the Rust unit tests of the validation rules. Then builds the app and runs the backend tests against a real Holochain conductor. |
| `npm run verify` | Runs the UI unit tests and the type check. |
| `npm run package` | Builds the app and the UI and writes the Moss package to `workdir/whatsnext.webhapp`. |

## Checks to do by hand

The unit tests and the backend tests pass. Nobody has yet watched the screens run. Do these checks and note each one that fails.

Each check says what to do and what you see. "Agent 1" and "Agent 2" are the two windows. The apps fetch new data every 15 seconds, so some changes take up to 15 seconds to show in the other window.

### Part A: two agents outside Moss

Run `npm start`. Outside Moss, both agents are stewards.

1. Both windows show the round list with the introduction, with the five steps and, for a steward, a "Start the first prioritization" button.
2. Agent 1 clicks "Start the first prioritization". The setup screen opens. "Create" is disabled.
3. Agent 1 clicks "Use a template", and clicks "Features by user type". The dialog closes. Five frames appear in two groups, "Users" and "Delivery".
4. Agent 1 opens the template dialog again and closes it with "Cancel". Agent 1 opens it again and closes it with Escape. The dialog opens each time.
5. Agent 1 applies a template again. A dialog asks whether to replace the frames, with "Keep my frames" and "Replace". Agent 1 clicks "Keep my frames". The frames do not change.
6. Agent 1 types a title and adds two items. The fields show what was typed. The two switches ("Members can add items", "Members can add frames") turn on and off. When the round has a title and at least one frame with a name and a question, "Create" becomes enabled.
7. Agent 1 clicks "Create". The round opens with its title and the bar "Step 1 of 5: Collect". Agent 1 clicks "Back to the list" and sees the round in the list.
8. Within 15 seconds, agent 2's list shows the round with "Step 1 of 5: Collect" and "2 items".
9. Both agents open the round. Agent 2 adds an item on the round screen (collect has no tabs). Within 15 seconds, agent 1 sees the item, and agent 1's bar reads "3 items, 5 frames".
10. Agent 1 edits an item with the pencil button. The change shows for agent 2 within 15 seconds.
11. Agent 1 clicks "Edit". A dialog shows the title, the description and the two switches. "Save" is disabled. Agent 1 clears the title. "Save" stays disabled. Agent 1 types a new title and a new description, turns one switch, and clicks "Save". The dialog closes and the round shows the new title and description. Within 15 seconds, agent 2 sees them too. Agent 1 opens "Edit" again. The switch is as agent 1 left it.
12. Agent 1 clicks "Next". A dialog asks "3 items, 5 frames. Start scoring?". Agent 1 clicks "Yes". Within 15 seconds, both bars read "Step 2 of 5: Score", and the 1 to 5 controls in the Score tab are enabled.
13. In the Score tab, both agents pick the same frame and the same item. Agent 1 gives 5 with a reason. Agent 2 gives 1 with a reason. Each agent sees only their own value, with no group mean and no hint. Within 15 seconds, both bars read "2 of 2 people scored". The bar for that frame changes, and "Nobody yet" no longer shows on it. The frame picker shows "1 of 3 scored" for that frame.
14. Agent 1 types a reason in another row and does not pick a value. After 20 seconds, the reason is still there. Agent 1 picks a value. The reason saves with it.
15. Agent 1 changes a reason in a row that has a value, then clicks outside the field. The reason saves. Agent 2 does not see it.
16. Agent 1 changes a reason in a row that has a value. With the cursor still in the reason field, agent 1 clicks another value in that row. The row keeps the new value and the new reason, and no error text shows above the rows. Agent 1 leaves the round and opens it again. The row shows the new value and the new reason.
17. Agent 1 pastes more than 2000 bytes of text into a reason. The row shows "Reason is too long (N of 2000 bytes)" and does not save.
18. Agent 1 moves the importance sliders of the frames. The share bar and the percent beside each slider change, and the percents sum to 100. The footer reads "Not saved yet.". Agent 1 clicks "Save". The footer reads "Saved.". After a reload, the sliders keep their ratios, with the largest at 10. Within 15 seconds, the bar of agent 2 reads "1 split their points".
19. Agent 1 opens the Results tab. It shows "You have N scores so far." and "Results appear after a steward reveals the scores."
20. Agent 1 clicks "Next" and answers "Yes" to "Reveal now?". Within 15 seconds, both bars read "Step 3 of 5: Reveal" and "1 cells split, 0 mixed, 0 aligned". The Score tab shows "Scoring is closed in this stage", and its controls are disabled.
21. Agent 1 clicks "Next". The dialog asks "Start the re-score?". While the dialog is open, agent 2 clicks "Back", so the round goes to Score. Agent 1 clicks "Yes". The round goes to Re-score, the stage that the dialog named. Agent 1 clicks "Back" so that the round is in Reveal again. While a stage change is in progress, "Back" and "Next" are disabled.
22. In the Results tab of both agents, the cell scored 5 and 1 shows 3.0 and two dots. Cell colors go from light (mean 1) to dark (mean 5), and the text in each cell is easy to read.
23. Agent 1 clicks that cell. A dialog shows the item title, the frame name and question, and one row per person with avatar, name, value and reason. Outside Moss, the name is a short part of the person's key, for example "Q3x9aBqR…". The two rows have different names. The rows go from the highest value to the lowest. Agent 1 closes the dialog with the X button, opens another cell, and closes it with Escape.
24. Agent 1 clicks "Next" and answers "Yes" to "Start the re-score?". Both bars read "Step 4 of 5: Re-score". In the Score tab, each row shows "Your first score: X. Group mean: Y".
25. Agent 2 changes the score from 1 to 4 with a click on 4 and types no reason. Agent 1's grid still shows 3.0 for that cell.
26. Agent 2 types a reason in a row and does not pick a value. Agent 1 clicks "Back". The round goes back to Reveal with no dialog. Agent 1 clicks "Next" and "Yes" to return to Re-score. Agent 2's typed reason is still there.
27. Agent 1 clicks "Next" and answers "Yes" to "Close the prioritization?". Both bars read "Step 5 of 5: Final". The cell shows 4.5 and no dot. In the cell dialog, agent 2's row shows "1 → 4" and the reason that agent 2 gave with the 1.
28. In the ranked list, the weight choices are "Group", "Mine" and "What-if". In Group and Mine, the sliders are disabled. Agent 1 picks What-if and sets the slider of the frame that decides the top item to 0. The order of the ranked list changes, and the grid rows change to the same order.
29. In the "Items and frames" tab, agent 1 clicks the trash button of an item, then "Trash" in the dialog. The item goes away for both agents, and the counts go down.
30. Agent 1 clicks the trash button of a frame, then "Trash" in the dialog. Its grid column and its slider go away, and its group header gets narrower. No value in the ranked list reads "NaN".
31. Agent 1 opens the developer tools of the window (Ctrl+Shift+I) and watches the network calls. Agent 1 leaves the round and opens it again. The app fetches the round once every 15 seconds, not twice.
32. With a screen reader, a grid cell reads like "Docs, Cost: mean 3.0, split".
33. Agent 1 goes back to the round list and creates a second round. Agent 2 opens the second round. Agent 1 opens it, clicks "Edit", then "Remove prioritization". A dialog asks whether to remove the round and names it. Agent 1 clicks "Cancel". Nothing changes. Agent 1 clicks "Edit" and "Remove prioritization" again, then "Remove". Agent 1 is back in the round list, and the round is not in it. Within 15 seconds, agent 2 sees "A steward removed this round.". Agent 2 clicks "Back to the list". The round is not in agent 2's list.

### Part B: an open group in Moss

Run `npm run build:happ`, then `npm run start:moss`. The group "Community" is unstewarded, so both agents are stewards.

1. Both agents open WhatsNext in the group. Both see "New prioritization".
2. Agent 1 creates a round with two items and moves it to Score. Before anyone scores, both bars read "0 of 2 people scored". In Moss, the group size comes from Moss.
3. Agent 1 gives a score. Agent 2's bar changes within 3 seconds. This shows that the signal arrived and the app did not wait for the 15-second fetch.
4. Agent 1 moves the round to Reveal. In the cell dialog, each row shows the Moss avatar and, beside it, the name "Alice" or "Bob".

### Part C: a stewarded group in Moss

The dev config (`weave.dev.config.ts`) cannot make a stewarded group. The Weave CLI (version 0.16.0-rc.14) creates every dev group without a progenitor and has no setting for one. So make the stewarded group by hand in Moss. Do not change `weave.dev.config.ts`. If you change it for a test, change it back after the test.

Run `npm run build:happ`, then `npm run start:moss`.

1. In agent 1's window, click "Create Group". Pick "Stewarded". Agent 1 is the group's first steward.
2. Agent 1 adds WhatsNext to the new group from the tool library.
3. Agent 1 clicks "Invite People" and copies the invite link.
4. In agent 2's window, click "Join Group" and paste the link. Agent 2 opens WhatsNext in the new group.
5. Agent 2's list shows "Nothing is here yet. A steward of this group can start one." and no "New prioritization" button.
6. Agent 1 sees "New prioritization". Agent 1 creates a round with "Members can add items" on and "Members can add frames" off.
7. Agent 2 opens the round. Agent 2 sees the form to add an item and no form to add a frame. Agent 2 sees no pencil and no trash buttons, no "Back" or "Next", and no "Edit".
8. Agent 1 sees "Back" and "Next".
9. Agent 1 creates a second round with both switches off. In that round, agent 2 sees no add forms and no next-action text in the bar.
10. In the first round, agent 1 clicks "Edit", turns "Members can add items" off and clicks "Save". Within 15 seconds, agent 2 sees no form to add an item.
11. Agent 1 moves the first round to Score. Agent 2 can still score and split points.

## Build the package

```bash
nix develop -c npm run package
```

The command writes `workdir/whatsnext.webhapp`. Load this file in Moss to install the tool. The file is not in git.
