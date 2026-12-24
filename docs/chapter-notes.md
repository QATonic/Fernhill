# Notes on the chapter tags

What a tag may hold that the next one changed.

## App changes between chapters

Most chapters change only `e2e/`. When a chapter needs a change to Fernhill itself, the change is a commit whose message starts with `Fernhill:`, placed before that chapter's start tag. If you have been building the suite in your own working copy, take the app alone from the start tag, for example:

```bash
git checkout ch04-start -- app
```

The suite rebuilds Fernhill on every run. A copy you started by hand needs `npm run build` in `app/` first.

## Known issues at earlier tags

- **The header can still read "Cart, 0 items" after an add (tags `ch01-start` to `ch03-end`).** If the page's first cart request is answered after an "Add to cart", its empty cart replaces the one the add returned. With `--repeat-each=10`, about 1 run in 190 can fail this way. Fernhill is fixed from `ch04-start`, and Chapter 4 tells the story.
- **A status change can miss the order page, and checkout can call a placed order unpaid (tags `ch01-start` to `ch12-end`).** A status changed while the order page was connecting its socket reached no one, and when the answer to "Place order" was lost, checkout said nothing was charged while the server held the order. Fernhill is fixed from `ch13-start`, and Chapter 13 tells the story.
