# WhatsNext

A tool that helps a small group decide what to do next.

A group has a short list of things it can do: features to build, posts to
write, projects to fund. Each person scores the list alone, from several
points of view, before they see the scores of anyone else. WhatsNext then
shows where the group agrees and where it does not. The group talks about the
disagreements, and each person can score again. The result is a ranked list
that everyone can trace back to the scores and the reasons behind it.

WhatsNext is a [Moss](https://theweave.social) tool.

## Why

In an open discussion, the first or loudest voice sets the result, and facts
that only one person holds stay unsaid. A plain vote hides the reasons and
gives no place to weigh one concern against another.

WhatsNext uses methods with a long record in research and in practice:

- People score alone first, and all scores show at one time, as in the Delphi
  method.
- The group talks about the items with the widest spread of scores and then
  scores again, as in planning poker.
- People score from several points of view, called frames, for example
  "Families" or "Cost". Each person also sets how much each frame matters.
  The group's weights turn the scores into one ranked list.

The About dialog in the tool gives each design choice with its sources.
[DOCS.md](DOCS.md) describes the terms, the stages, the steward rights and the
known limits.

WhatsNext is made for groups of 5 to 50 people and lists of 5 to 20 items.

## Environment Setup

> PREREQUISITE: set up the [holochain development environment](https://developer.holochain.org/docs/install/).

Enter the nix shell in the root folder of the repository:

```bash
nix develop
npm install
```

Run all the other commands in this README from inside that nix shell.

## Running it in Moss

Two agents, each in a Moss window, in one group:

```bash
npm run build:happ
npm run start:moss
```

One agent:

```bash
npm run start:moss-1
```

## Running it without Moss

```bash
npm start
```

This command starts a network of two conductors and their UIs.

## Tests

The DNA tests run against a real conductor and take a few minutes:

```bash
npm test
```

The UI tests and the type check need no conductor:

```bash
npm run verify
```

## Building

```bash
npm run package
```

This command writes `workdir/whatsnext.webhapp`.

[RELEASE.md](RELEASE.md) describes how to publish a release.

## License

[![License: CAL 1.0](https://img.shields.io/badge/License-CAL%201.0-blue.svg)](https://github.com/holochain/cryptographic-autonomy-license)

Copyright (C) 2026, Lightningrod Labs

This program is free software: you can redistribute it and/or modify it under
the terms of the license provided in the LICENSE file (CAL-1.0). This program
is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
without even the implied warranty of MERCHANTABILITY or FITNESS FOR A
PARTICULAR PURPOSE.
