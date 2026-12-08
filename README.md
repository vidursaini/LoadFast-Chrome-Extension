> **This repo has moved to [vidursaini/LoadFast](https://github.com/vidursaini/LoadFast).** It is archived and kept only so old links keep working.

# LoadFast Chrome Extension

Final offline release (3.0.0). LoadFast has shut down and its website is gone.
The extension makes no network requests and never opens a website.

## How data is stored

- Snippets and categories live only in `chrome.storage.local` on this browser.
- Adding, editing and deleting snippets and categories works for everyone. There
  is no sign-in, subscription or entitlement check.
- On update from 2.x, existing snippets and categories are kept as they are.
  Old sign-in keys (`token`, `hasAccess`, subscription fields) are removed.
  Any category a snippet uses but that is missing gets created.
- On a fresh install with empty storage, one starter snippet (`.hi`) and the
  four default categories are added.

## Backup

- Export downloads `loadfast-backup-YYYY-MM-DD.json` with all snippets and categories.
- Import accepts that file, the Text Blaze style file the old website made at
  `/api/snippets/export`, or a plain JSON array of snippets. It only adds:
  exact duplicates and snippets whose trigger is already used are skipped.
- Import opens in a full extension tab (`popup.html?view=tab`) because the
  popup can close when the file picker opens.

## Commands

- `pnpm test` runs the unit tests in `tests/offline` (storage CRUD, update path, import/export).
- `pnpm compile` type-checks.
- `pnpm zip` builds `.output/chrome-mv3` and `.output/loadfast-text-expander-<version>-chrome.zip`.

## License

MIT. See [LICENSE](LICENSE). LoadFast is free and open source.
