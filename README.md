# Kam Ahtaj · كم أحتاج؟

*What do I need?* Your semester as a mountain range. Every course is a mountain, its flag is the grade you're aiming for, and your GPA is the sun. Find the easiest way to make it rise to your goal.

**[Open the page](https://muath-alamri.github.io/Kam-ahtaj/)** · **[اقرأ بالعربي](README.ar.md)**

![The page in English on a computer, and in Arabic and Chinese on phones](docs/preview.png)

## What it does

- **Shows what each course still needs.** A mountain is as high as the total you can still reach. Dark rock is what you've earned, and orange is the climb that's left. Drag the flag, and the GPA follows.
- **Finds the easiest way to a goal.** One button sets every flag so that the hardest thing you have to do, in any course, is as easy as it can be.
- **Points out the cheapest upgrade:** the grade that adds most to your GPA for the fewest extra marks.
- **Looks past this semester.** Enter an average and see how many semesters a higher GPA takes, and how much sooner it comes if you do a little better.
- **Turns the plan into a picture** to share or keep.
- **Fits real courses.** Curves, separate assessments with weights, courses you want left alone, and a lowest grade you'd accept.
- **Works on a phone, with a keyboard,** and offline after the first visit.
- **Keeps marks private.** No account and no server. Everything stays in the browser.

## Languages

العربية · English · Español · Français · Türkçe · اردو · 简体中文

The page opens in the visitor's language, and a link ending in `?lang=fr` [opens it in French](https://muath-alamri.github.io/Kam-ahtaj/?lang=fr). The Spanish, French, Turkish, Urdu and Chinese texts haven't been checked by native speakers yet, so corrections are very welcome. [Adding a language](docs/add-a-language.md) takes one file.

## Grading scales

| Scale | Covers | Out of | Lowest marks |
|---|---|---|---|
| `sa-4` | Saudi Arabia: the table published by Umm Al-Qura, Prince Sultan, Najran, Majmaah and Princess Nourah universities | 4 | Official |
| `sa-5` | Saudi Arabia: the table published by King Saud (College of Science), Prince Sultan, Najran and Princess Nourah universities | 5 | Official |
| `kfupm` | King Fahd University of Petroleum & Minerals, Saudi Arabia | 4 | Examples |
| `pmu` | Prince Mohammad Bin Fahd University, Saudi Arabia | 4 | Examples |
| `qu` | Qatar University | 4 | Official |
| `uaeu` | United Arab Emirates University | 4 | Official |
| `metu` | Middle East Technical University, Türkiye | 4 | Official |
| `pu` | University of the Punjab, Pakistan | 4 | Official |
| `sufe` | Shanghai University of Finance and Economics, China | 4 | Official |
| `uottawa` | University of Ottawa, Canada | 10 | Official |
| `inter` | Inter American University of Puerto Rico | 4 | Official |
| `ccny` | City College of New York, United States | 4 | Examples |

Each file in [`scales/`](scales) links to the official page it came from, and a monthly check opens an issue when one of those pages disappears. Where a page gives points but no percentages, the lowest marks are examples, and the site asks students to check their syllabus.

**Is your university missing?** [Add it](docs/add-a-scale.md) with one JSON file and a link to its regulation.

## Run it

You need Node 22 or later. There is nothing to install.

```sh
npm start   # serves the page at http://localhost:8080
npm test
```

Opening `index.html` straight from a folder doesn't work, because browsers block JavaScript modules there. Any static host does, GitHub Pages included.

## Use it in your own project

### The library

It isn't on npm yet, so install it from GitHub:

```sh
npm install github:muath-alamri/Kam-ahtaj
```

```js
import { SCALES, need, plan, semestersTo } from 'kam-ahtaj';

need(58, 60, 90);
// { status: 'need', marks: 32, rest: 40, share: 0.8 }

const scale = SCALES.find(s => s.id === 'sa-4');
const courses = [
  // h: credit hours, got/of: marks so far, t: index of the target in scale.grades
  { h: 3, got: 54, of: 60, t: 3 },
  { h: 4, got: 49, of: 60, t: 4 },
  { h: 3, got: 58, of: 60, t: 1, lock: true },
];
const best = plan(scale, courses, { prevHours: 62, prevGpa: 3.21, goal: 3.25 });

best.picks.map(k => scale.grades[k].g); // [ 'B+', 'B+', 'A' ]
best.peak;                              // 0.9: no course needs more than 90% of what is left

semestersTo({ hours: 78, gpa: 3.19, load: 15, avg: 3.75, goal: 3.5 }); // 7
```

Types are included. It has no dependencies and works in Node and in browsers. A page can also load it straight from a CDN:

```js
import { plan } from 'https://cdn.jsdelivr.net/gh/muath-alamri/Kam-ahtaj@1/src/index.js';
```

### The data

[`scales.json`](scales.json) holds every grading scale with its sources, for any language or tool:

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/muath-alamri/Kam-ahtaj@1/scales.json"
scales = {s["id"]: s for s in json.load(urllib.request.urlopen(url))}
scales["metu"]["grades"][0]  # {'g': 'AA', 'min': 90, 'points': 4}
```

### The command line

```console
$ node bin/kam-ahtaj.mjs plan docs/semester.example.json
Calculus 3                B+            31 of 40
Physics 2                 B             31 of 40
Dynamics                  B+            29 of 40
Programming               A             32 of 40
Technical English         B+            41 of 50

GPA 3.25. No course needs more than 82% of what is left.
```

`need --got 58 --of 60` lists what every grade needs, and `scales` lists the scales.

## How it decides

First it makes the largest share of remaining marks needed in any course as small as possible. Then, among the plans that tie, it takes the one that needs the fewest marks in total. The tests compare it with an exhaustive search on hundreds of random semesters. [Read the method](docs/method.md), including what it doesn't know.

Results are estimates. Your university's record is what counts.

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Adding a scale or correcting a translation is the easiest and most useful first step. [Looking after the project](docs/maintaining.md) explains how issues, reviews and releases are handled.

## License

[MIT](LICENSE)
