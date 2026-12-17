# Deploying Cubee

Cubee is a static site: HTML, CSS and JavaScript, with no server and no database. Any static
host works. The video links live in `src/data/videos.json`, and the admin page updates that file
by making a commit on GitHub, so the host only has to **redeploy whenever `main` changes**.

```
 admin.html ──Publish──▶ GitHub commit (src/data/videos.json on main)
                                 │
                                 ▼  push to main starts .github/workflows/deploy.yml
                         GitHub Actions runs `npm run build` (tests, then copies the site to dist/)
                                 │
                                 ▼
                         GitHub Pages serves dist/ (about 1–2 minutes later)
```

## Host: GitHub Pages (recommended)

The repository `pumpkininin/cubee` is public, so GitHub Pages is free. Everything stays on
GitHub: the code, the video links the admin page commits, and the deploys. The workflow
`.github/workflows/deploy.yml` is already in the repository.

### One-time setup

1. **Make a `main` branch.** Right now the only branch is `claude/clever-goldberg-gps81d`.
   Create `main` from it (open a pull request and merge it, or create the branch on GitHub), then
   make `main` the default branch: *Settings → General → Default branch*.
2. **Turn on Pages:** *Settings → Pages → Build and deployment → Source:* **GitHub Actions**.
3. **First deploy:** push to `main`, or run the workflow by hand from *Actions → Deploy to GitHub
   Pages → Run workflow*. When it finishes, the site is at
   **`https://pumpkininin.github.io/cubee/`** and the admin page at
   `https://pumpkininin.github.io/cubee/admin.html`.
4. **Custom domain (optional):** *Settings → Pages → Custom domain*.

Every push to `main` then runs the tests and redeploys. If a test fails, the deploy stops and the
live site keeps the previous version.

### Other hosts

Cloudflare Pages, Netlify or Vercel also work: connect the repository, build command
`npm run build`, output directory `dist`. The main reason to choose Cloudflare Pages is if you want
to put a login on the admin page (Cloudflare Access, free for small teams). GitHub Pages cannot
do that, and it is not needed (see below).

## Admin page and publishing videos

1. Open `https://<your-site>/admin.html`.
2. Paste YouTube links into the cases. They are kept as a draft in your browser until you publish,
   so you can close the tab and continue later. *Preview in solver* opens the solver using
   your draft.
3. Create a **fine-grained personal access token** on GitHub (*Settings → Developer settings →
   Fine-grained tokens*): resource owner `pumpkininin`, *Only select repositories* →
   `cubee`, *Repository permissions* → **Contents: Read and write**, and an expiry date.
4. In the admin page press **Publish…**, check that the repository is `pumpkininin/cubee` and the
   branch is `main`, paste the token, and publish. This commits `src/data/videos.json`. The
   commit starts the deploy workflow, and the live site updates about a minute or two later.

No token? Use *File → Download videos.json* and commit the file to `src/data/videos.json`
yourself, with GitHub's web editor or git.

### Is the admin page safe to leave public?

Yes, by default. It cannot change anything without a GitHub token that has write access to the
repository, and that token exists only in your browser. It is sent only to `api.github.com`, and
is stored only if you tick *Remember the token on this device*. Visitors who open
`admin.html` can browse the list, but they cannot publish.

Because the repository is public, anyone can read `videos.json` and the code, but only people
with write access to the repository (you, or a token you create) can change them.

To hide the admin page behind a login as well, host on Cloudflare Pages instead and add a
Cloudflare Access rule for the path `admin.html`.

## Running it locally

```sh
npm start        # serves the repository root at http://localhost:8080
npm test         # all tests
npm run build    # tests, then the deployable site in dist/
```
