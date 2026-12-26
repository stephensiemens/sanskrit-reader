# Rules for work in sanskrit-reader

- This is shared code. A change here can alter every text page that uses it.
  - Never rewrite history on main: the texts pin commits in it.
  - Raise `VERSION` for any change that alters a page's output.
  - Before releasing a change, build each text's current program from its repository with `READER_DIR=<this checkout>`. A text the change was not meant to alter must come out byte-identical to its published `site/` file.
- No text's data and no edition's text belongs here. The editions' texts belong to their publishers and are published nowhere.
- Releases to stephensiemens.com:
  - Use a browser with the owner's WordPress session. Never type, ask for or store a password.
  - Every release uploads new file names. Nothing in the Media Library is deleted without the owner's explicit OK.
  - Never touch another text's page or files. The Rāmāyaṇa is page 73, with files `rce-…`; the Devī Māhātmya is page 424, with files `dm-…`.
- Commit and push only when the owner asks for the work. Work on a branch and merge when the owner agrees.
- Public wording names no person; internal notes and revision lists stay out of this repository.
