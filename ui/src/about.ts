/** The text of the About dialog: each design choice, the research behind it, and its sources. */

export interface Source {
  text: string;
  url?: string;
}

export interface Choice {
  title: string;
  /** What the tool does. */
  what: string;
  /** Why: what the research says. */
  why: string;
  sources: Source[];
}

export const ABOUT_LEAD =
  'WhatsNext helps a small group, about 5 to 50 people, rank a short list of options. ' +
  'We looked for a tested open-source tool to adapt and found none that fits a small team. ' +
  'So each step here follows a method with a long record in research or in practice.';

export const CHOICES: Choice[] = [
  {
    title: 'Score alone first, then reveal',
    what: 'In the Score step you see only your own scores. A steward reveals all scores at one time.',
    why:
      'People who see the scores of others move toward them, and the first or loudest voice sets the result. ' +
      'Groups also talk mostly about what everyone already knows, and facts that one person holds stay unsaid. ' +
      'Independent scores with a reason keep each view intact until the group can compare them.',
    sources: [
      {
        text: 'Dalkey and Helmer (1963). An Experimental Application of the Delphi Method to the Use of Experts. Management Science 9(3).',
        url: 'https://en.wikipedia.org/wiki/Delphi_method',
      },
      {
        text: 'Stasser and Titus (1985). Pooling of Unshared Information in Group Decision Making. Journal of Personality and Social Psychology 48(6).',
        url: 'https://en.wikipedia.org/wiki/Hidden_profile',
      },
    ],
  },
  {
    title: 'Talk about the disagreements, then score again',
    what:
      'After the reveal, the grid marks each cell as aligned, mixed or split. The group talks about the split cells, and then each person can change a score.',
    why:
      'This is the estimate, talk, estimate cycle of the Delphi method and of planning poker. ' +
      'A wide spread of scores usually means that people know different things or read the item differently. ' +
      'That is the most useful thing to talk about, and a second score after the talk is better than an average of the first.',
    sources: [
      { text: 'Grenning (2002). Planning Poker.', url: 'https://en.wikipedia.org/wiki/Planning_poker' },
      {
        text: 'Moløkken-Østvold, Haugen and Benestad (2008). Using planning poker for combining expert estimates in software projects. Journal of Systems and Software 81(12).',
      },
      {
        text: 'Ducalis, a commercial tool: evaluation poker and the alignment view. The closest existing design to this one.',
        url: 'https://help.ducalis.io/docs/prioritization/results/alignment/',
      },
    ],
  },
  {
    title: 'Score in frames, rank at the end',
    what:
      'You never rank the items directly. You score each item in each frame, one point of view at a time, such as a type of user or a need. The ranked list is computed last.',
    why:
      'An overall judgment made first colors every detail after it. ' +
      'A separate score for each point of view, with the overall result held back to the end, gives judgments that agree more between people and are easier to explain. ' +
      'Frames also show why people disagree: often they agree on the facts and differ on whose need comes first.',
    sources: [
      {
        text: 'Kahneman, Lovallo and Sibony (2019). A Structured Approach to Strategic Decisions. MIT Sloan Management Review.',
        url: 'https://sloanreview.mit.edu/article/a-structured-approach-to-strategic-decisions/',
      },
      { text: 'Kahneman, Sibony and Sunstein (2021). Noise: A Flaw in Human Judgment.' },
    ],
  },
  {
    title: 'A 1 to 5 score, not pairwise comparison',
    what: 'Each score is a number from 1 to 5 with a reason.',
    why:
      'Comparing items two at a time is the most exact method, but the number of comparisons grows fast and it stops being practical at about 20 items. ' +
      'With several frames it is too much work. A short scale is quick, and the reason carries the detail that the number cannot.',
    sources: [
      { text: 'Saaty (1980). The Analytic Hierarchy Process.', url: 'https://en.wikipedia.org/wiki/Analytic_hierarchy_process' },
      {
        text: 'Karlsson, Wohlin and Regnell (1998). An evaluation of methods for prioritizing software requirements. Information and Software Technology 39(14-15).',
      },
    ],
  },
  {
    title: 'Each person weighs the frames',
    what:
      'You set how much each frame matters to you with sliders. The tool turns them into shares of a whole. The group weight of a frame is the mean of the shares.',
    why:
      'A split of a fixed whole makes people trade off: a frame can only gain what another loses. ' +
      'This is the 100-point method (also called the 100-dollar test). It gives weights with real ratios, where a plain rating lets everything be "very important".',
    sources: [
      { text: 'Leffingwell and Widrig (2000). Managing Software Requirements: A Unified Approach.' },
    ],
  },
  {
    title: 'A steward moves the steps',
    what: 'A steward of the Moss group sets up each prioritization and moves it from one step to the next.',
    why:
      'Delphi and the nominal group technique both use a facilitator who keeps the steps apart, so that nobody sees scores early and the talk happens at the right time.',
    sources: [
      { text: 'Delbecq, Van de Ven and Gustafson (1975). Group Techniques for Program Planning.', url: 'https://en.wikipedia.org/wiki/Nominal_group_technique' },
    ],
  },
];

export const ABOUT_LIMIT =
  'A limit to know: scores are stored where every member of the group can read them. ' +
  'The tool hides them on screen until the reveal. It does not keep them secret from a person who reads the data directly.';

/** Who makes the tool and where its code is. */
export const COLOPHON = {
  maker: 'Lightningrod Labs',
  makerUrl: 'https://lightningrodlabs.org',
  repoUrl: 'https://github.com/lightningrodlabs/whatsnext',
  year: 2026,
};
