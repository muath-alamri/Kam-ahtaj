# Add your language

A language is one file in [`src/lang/`](../src/lang). You translate text between quotes; the page does the rest.

## 1. Copy a file

Copy `src/lang/en.js` to a file named after the
[two-letter code](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes) of your language, such as `src/lang/id.js`.
Set the first line:

```js
code: 'id', name: 'Bahasa Indonesia', dir: 'ltr', locale: 'id',
```

| Field | Meaning |
|---|---|
| `name` | The language's name in that language |
| `dir` | `rtl` if it is written from right to left |
| `locale` | How to write numbers, such as `ar-u-nu-latn` for Arabic text with Latin digits |

## 2. Translate

- Keep everything in braces, such as `{goal}`. You can move it anywhere in the sentence.
- Write the way students talk to each other, and use the words your universities use for credit hours, GPA and marks.
- `marksN` and `semestersN` need one form for each
  [plural category](https://cldr.unicode.org/index/cldr-spec/plural-rules) your language has. `other` is always needed.
- `demo` holds five course names for the example. Keep them short.

## 3. Connect it

1. Import the file in `src/i18n.js` and add it to `LANGS`.
2. Add its code to the list in `sw.js`, so that it works offline.

## 4. Check it

```sh
npm test    # finds missing text and lost braces
npm start   # then open http://localhost:8080/?lang=id
```

Look at the page at phone width too. If a letter of your alphabet looks different from the rest,
the page's fonts don't have it: say so in the pull request.

Not sure about a sentence? Leave it in English and mention it. Half a language is easier to finish than none.
