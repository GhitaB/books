# books [LIVE PREVIEW](https://ghitab.github.io/books/)
My personal library and reading tracker.

## GitHub Pages

Commit and push this directory to GitHub. In the repository's **Settings →
Pages**, select **Deploy from a branch**, choose your branch and **/(root)**,
then save. Open the site URL shown on the Pages settings screen.

## Edit the library

Enable **Admin mode** to add, edit, or delete books in the current tab.
Before closing or reloading it, click **Download JSON**. Replace the
repository's `books.json` with the downloaded file and commit and push it
to publish your changes. GitHub repository permissions control who can
publish changes.

IDs are stored as numbers and displayed with four digits. Put PNG covers in
`images/`, using filenames such as `0004.png`. The app displays a placeholder
when a cover is missing and sets the updated timestamp on each add or edit.

## Preview locally

Open `index.html` directly in your browser and select `books.json` using
**Open books.json**.

For automatic loading, run `python3 -m http.server --bind 127.0.0.1 8000` from this directory and open
`http://127.0.0.1:8000`. GitHub Pages serves the same files.
