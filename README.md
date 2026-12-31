# gitlife

Sanjeev's GitHub work as playable pictures: cloth, toys, ink, powder, glass, flowers, stickers, clay and paper. All of them draw the same public data.

Live: https://gitlife.sanjeevnode.in

## How it updates

A GitHub Actions job (`.github/workflows/site.yml`) runs three times a day (7:53, 14:53 and 21:53 in India) and after every push to `main`:

1. `tools/update-data.mjs` reads the public repositories and their commits, and writes `site/data.js`.
2. `tools/check-site.mjs` stops the job if a page is broken or holds something that must not be public.
3. The folder `site` goes to GitHub Pages.

The job needs no key of its own. It asks for public repositories only, so it never sees the name of a private one. Private work appears as one number per year, counted by GitHub.

## Files

- `site/index.html`: the bar and the gallery that switch between the designs
- `site/<design>.html`: one design per file, plain HTML, CSS and JavaScript, no build step
- `site/data.js`: the data, rebuilt by the job. The copy in this repo is only the starting point.
- `site/about.js`: project names and descriptions, written by hand

## Run it on your computer

```bash
npx serve site
```
