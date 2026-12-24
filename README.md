# danielneustadter.com

Personal site of Daniel Neustadter. Plain HTML, CSS and JS with no build step.

Every push to `main` deploys to two separate hosts:

- https://danielneustadter.com on Cloudflare Pages (project `danielneustadter-github-io`, connected to this repo)
- https://danielneustadter.github.io on GitHub Pages, via `.github/workflows/pages.yml`

Do not add a `CNAME` file or set a custom domain in the GitHub Pages settings. That makes github.io redirect to the .com.

If you add a new top-level file or folder, add it to the copy list in both `pages.yml` and the Cloudflare build command.

Local preview: serve the repo root with any static file server and open `index.html`.
