# Contributing

Write issues and pull requests in Arabic or English. حياك بالعربي أو بالإنجليزي.

## Good places to start

- **Add a grading scale.** This helps the most students. See [docs/add-a-scale.md](docs/add-a-scale.md).
- **Report a wrong result.** Include the numbers you entered and how you worked out the right answer.
- **Correct a translation, or add a language.** See [docs/add-a-language.md](docs/add-a-language.md).
- **Try the page with a screen reader or a keyboard,** and say where it gets in your way.

For a new feature or a change in how the planner decides, open an issue first.

## Work on the code

You need Node 22 or later. There is nothing to install.

```sh
npm start       # serves the page on your computer
npm test        # runs all tests
npm run build   # after changing a file in scales/
```

| Where | What |
|---|---|
| `src/core.js` | The maths. No page code, no dependencies |
| `src/app.js` | The page's behaviour |
| `src/scene.js` | The mountains, the sky and the long-term chart |
| `src/poster.js` | The picture of the plan |
| `src/lang/` | Every string, one file for each language. `src/i18n.js` fills them in |
| `scales/` | Grading scales. `src/scales.js` and `scales.json` are generated from them |
| `scripts/` | Building, checking and serving |
| `bin/` | The command line tool |

## What a change needs

- Tests for anything in `src/core.js`. The planner is checked against an exhaustive search; keep it that way.
- New text in every file in `src/lang`. A test fails if one is missing. For a language you don't speak, put the English there and say so in the pull request.
- No tracking, no accounts, and nothing that sends marks anywhere.
- No new dependency without a discussion first.

Reviews and releases are described in [docs/maintaining.md](docs/maintaining.md).
