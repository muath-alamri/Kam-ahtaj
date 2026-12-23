# Looking after the project

A guide for whoever maintains it, so that answers stay quick and consistent.

## When something new comes in

Look at new issues and pull requests at least once a week. A short first answer matters more than
a complete one.

| Label | What it is | First step |
|---|---|---|
| `bug` | A wrong number, or something broken | Enter the same numbers. If you see it too, write a failing test before the fix |
| `scale` | A university to add or correct | Open the official source. Without one, ask for it and wait |
| `translation` | Text that reads wrong, or a new language | Ask someone who speaks the language, if you don't |
| `sources` | An official page that has moved; opened by the monthly check | Find the new page and compare it with the scale |
| `good first issue` | Small, with clear steps | Say which file to change, and offer help |

Close an issue that has waited 30 days for an answer, and say that it can be reopened.

## Reviewing a scale

A wrong scale gives every student at that university wrong advice, so check it line by line.

1. Open the link in `sources` yourself. It has to be the university's own site.
2. Compare every letter, lowest mark and number of points with the table there.
3. If the page gives no percentages, `fixed` must be `false`, and `note` must say that `min` holds examples.
4. If a failing grade earns points, `pass` must name the lowest passing one.
5. Check that `checked` is the day of the pull request, and that the tests pass.

## Reviewing a translation

- The tests check that nothing is missing. They can't tell whether it reads well, so ask a native speaker.
- Open the page in that language on a phone. Long words are the usual problem.

## What runs by itself

| Workflow | When | What it does |
|---|---|---|
| `test` | Every push and pull request | Runs all tests on Node 22 and 24 |
| `release` | A tag such as `v1.1.0` | Tests, then publishes a release with the notes from `CHANGELOG.md` |
| `sources` | Monthly, or by hand from the Actions tab | Opens an issue when an official page is gone |

Dependabot suggests new versions of the actions these use.

## Making a release

1. In `CHANGELOG.md`, put the changes under a heading with the new version number.
2. Set the same version in `package.json`.
3. If a file that the page loads changed, raise the number in `CACHE` at the top of `sw.js`.
4. Merge, then tag that commit and push the tag:

   ```sh
   git tag v1.1.0
   git push origin v1.1.0
   ```

A wrong number in the results is worth a release the same day. Everything else can wait for the next one.
