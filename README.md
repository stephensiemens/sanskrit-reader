# sanskrit-reader

The reading program shared by the Sanskrit text pages on stephensiemens.com. Each text keeps its own repository: its words, settings, home page, documentation and published files. This repository holds what they have in common:

- the page program: clickable words, grammar, dictionary entries, search, vocabulary lists, "Split sandhi", and roman letters as printed or with the words divided;
- the sandhi module that proves a word division;
- the build script;
- the release helpers.

| Text | Repository | Page | Reader |
|---|---|---|---|
| Devī Māhātmya | [stephensiemens/devimahatmya](https://github.com/stephensiemens/devimahatmya) | stephensiemens.com/devimahatmya | 1.0.0 |
| Rāmāyaṇa | [stephensiemens/ramayana](https://github.com/stephensiemens/ramayana) | stephensiemens.com/ramayana | its own copy (program v31); to move onto this reader |

## Layout

| | |
|---|---|
| `reader/` | The program parts, in build order: `part_translit.js` (transliteration, grammar labels), `v4_data.js` (drawing the text), `part_words.js` (the word panel, parsing, vocabulary lists), `part_tools.js` (search, lists), `v4_wiring.js` (navigation, controls). |
| `build/build_app.sh` | `build_app.sh <TEXT_DIR> <N> <OUT_DIR>`: joins the text's `head.js`, the reader, and the text's `about.js` in that order. It writes the data-file versions and the Documentation numbers into the program, then writes `<prefix>-app-vN.txt` (one English header line, then the program base64-encoded). |
| `tools/sandhi.py` | External sandhi written forwards, from separate words to printed letters. `check(line, words, compounds)` says whether the separated words rebuild the printed line, which is the proof behind every word division shown. Written for the Devī Māhātmya word analysis (Sept.–Oct. 2026). |
| `release/release_helpers.js` | `up` / `pre` / `sw`: upload a file from a text repository to the WordPress Media Library after checking its sha256, test-draw a version in a hidden frame, and point the page at it. Used from a browser signed in to WordPress; no password is ever typed or stored. |

## What a text supplies

A text directory (e.g. `devimahatmya/text/`) contains:

- `text.json`: `prefix` (file names, e.g. `dm`), `title`, `slug`, WordPress `page` id, `header` (the first line of the program file; `{N}` is replaced by the version), `base` (upload folder).
- `head.js`: settings (`CONFIG`, `FEAT`), the books and chapters, the home page, styles, saved state.
- `about.js`: the Documentation page.
- `release.json`: version numbers of the data files.
- `stats.json`: numbers for the Documentation page, written by the text's exporter.

The data files (`<prefix>-book1-vN.txt`, `-dict-`, `-index-`, `-alltext-`) are each one header line followed by JSON. They are made by the text's own exporter and published from the text's `site/` folder.

The built page is self-contained: it loads only its own program and data files from stephensiemens.com and calls no outside service.

## Versions

`VERSION` holds the version number. Each text pins the reader by commit (`reader.json` in its repository: the commit and the version number it carries), so a change here never alters a live page by itself.

- A change that alters what any text's page shows raises the version number.
- Each text moves its pin when its own next release is built and tested.
- Before releasing a change, build every text's current program with `READER_DIR` pointing at this checkout. Where the change was not meant to alter a text, its built file must be identical to its published one.
- History on `main` is never rewritten, because the texts' pins point into it.

- **1.10.0** (26 December 2026): `CONFIG.padaWrap` sets a half-verse as its two quarter-lines (`<span class="pd">`, split at the space nearest half its syllables), so a text can have a narrow screen break the line where the metre does; where the word panel is a sheet over the foot of the screen (phones), a word clicked low on the screen is scrolled up above it.
- **1.9.0** (26 December 2026): a compound that runs on across two quarter-lines of a long metre (its parts on both
  lines share one compound number) opens whole in the word panel from either line. `tools/sandhi.py` also lets a vowel
  double a following ch (*vai cchinne*), which the sandhi proof needs for such lines.
- **1.8.0** (26 December 2026): the word panel's notes on how a word or compound was analysed (checked by hand,
  corrected by the project, divided automatically or by the Heritage engine) may be reworded through `CONFIG.uncText` too
  (keys `checked`, `fixed`, `cpd`, `cpdHeritage`, `cpdChecked`, `cpdFixed`). Without them, nothing changes.
- **1.7.0** (26 December 2026): a text may reword the notes on uncertain words (`CONFIG.uncText`, key → text, `seam`
  for the note on a word across two half-lines) and relabel where a short meaning comes from (`CONFIG.glossLabels`, key
  `epic`, `d`, `m` or `f` → [label, title]). Without them, nothing changes.
- **1.6.0** (26 December 2026): the senses a dictionary cites from the text, for any text. With `CONFIG.sensesFile` the
  program reads `<prefix>-book<b>-senses-vN.txt` (`FILE.senses`) with the dictionary file; `CONFIG.sensesLabels` names the
  lists (`mw`, and `mw2` for a second list of Monier-Williams senses in place 3). Without them, nothing changes.
- **1.5.0** (26 December 2026): from the Rāmāyaṇa page (v34). A word shown on its own (split lines, word lists, the word
  panel, concordance) takes its pause form: final s and r become ḥ, a final voiced stop its voiceless one (*punaḥ*, not
  *punar*); compound members before the last stay stems. The sandhi can be chosen with Merged | Split tabs (`.sandhiT`,
  buttons `data-sn="0"`/`"1"`) instead of the `.splitT` toggle, and `CONFIG.splitHint` puts a short note above the text
  while it is split. A text with neither is drawn as before, apart from the pause forms.
- **1.4.0** (26 December 2026): more than one translation. A text lists them in `CONFIG.translations`
  (`key`, `label` for the box, `name` for the menu); the first may be the book file's own `pargiter`, the others come
  from `<prefix>-tr-vN.txt` (`FILE.tr`), loaded when chosen. A paragraph may give its first line
  (`[last, text, first]`). A `.trsel` menu beside the Translation button picks one; without `CONFIG.translations`
  the page is drawn as before.
- **1.3.0** (26 December 2026): the whole Monier-Williams entry on request. Where the dictionary file shortens an entry
  (over 900 letters, ending "…"), the entry carries a "Full entry" button that loads it from the text's
  `<prefix>-mwfull-vN.txt` (`FILE.mwfull`, with `mwfull` in release.json). A text without `FILE.mwfull` is drawn as before.
- **1.2.0** (26 December 2026): each translation paragraph is labelled with the verses it translates
  ("PARGITER (1904) · VERSES 1.3–1.14"); a paragraph covers the lines after the paragraph before it.
- **1.1.0** (25 December 2026): an optional note under each chapter heading (`CONFIG.chapterNote`, written by the text), and links of the form `#about-<id>` that open the Documentation at the element `doc-<id>`. Without `chapterNote` a page is drawn as before.
- **1.0.0** (25 December 2026, commit a83fd1c): taken from the Devī Māhātmya page (program v5). That program had been adapted the same day from the Rāmāyaṇa page's program v31, adding feature switches, roman spacing as printed or divided, and panel notes for corrected, seam and unproven words.
