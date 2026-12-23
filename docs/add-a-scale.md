# Add your university's grading scale

A scale is one JSON file in [`scales/`](../scales). You don't need to know JavaScript.

If you'd rather not edit files, open an issue with the "Add or correct a grading scale" form.

## 1. Check whether it is already there

Many universities in Saudi Arabia use the same table. If yours matches `sa-4` or `sa-5`, add
your official link to `sources` in that file instead of making a new one.

## 2. Write the file

Copy an existing file to `scales/your-id.json`. The file name and `id` must match.

```json
{
  "id": "my-uni",
  "name": { "ar": "جامعتي", "en": "My University" },
  "country": "SA",
  "max": 4,
  "fixed": true,
  "grades": [
    { "g": "A", "min": 90, "points": 4 },
    { "g": "B", "min": 80, "points": 3 },
    { "g": "F", "min": 0, "points": 0 }
  ],
  "sources": [
    { "name": { "ar": "عمادة القبول", "en": "Registrar" }, "url": "https://example.edu/grades", "checked": "2026-12-23" }
  ]
}
```

| Field | Meaning |
|---|---|
| `name` | `en` is needed. Add any other language the page has, by its code: `ar`, `es`, `fr`, `tr`, `ur`, `zh` |
| `country` | Two-letter country code |
| `max` | Points of the best grade |
| `fixed` | `true` if the official table gives the lowest mark for each grade. `false` if it gives only points; the page then tells students to check their syllabus |
| `grades` | Best first. The last one is the failing grade, with `min` 0 |
| `pass` | Only when a failing grade above the last one earns points: the letter of the lowest passing grade. See `metu.json` |
| `sources` | The official page. `checked` is the day you last opened it |
| `note` | Optional. Anything a maintainer should know |

If `fixed` is `false`, put common values in `min` and say in `note` that they are examples.

## 3. Check it

```sh
npm run build   # checks every file and updates src/scales.js and scales.json
npm test
```

Then open a pull request with your JSON file and the two files that changed.

A scale without an official source isn't merged. Calculator sites and student forums don't count.
