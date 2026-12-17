# Deploying Cubee

Cubee is a static site: HTML, CSS and JavaScript, with no server and no database. Any static
host works. The video links live in `src/data/videos.json`, and the admin page updates that file
by making a commit on GitHub, so the host only has to **redeploy whenever `main` changes**.

```
 admin.html ──Publish──▶ GitHub commit (src/data/videos.json on main)
                                 │
                                 ▼  push triggers a build
                         Host runs `npm run build` (tests, then copies the site to dist/)
                                 │
                                 ▼
                         Live site serves dist/ (about 1–2 minutes later)
```

## Choosing a host

The repository `pumpkininin/cubee` is **private**.

| Host | Private repo | Cost | Notes |
| --- | --- | --- | --- |
| **Cloudflare Pages** (recommended) | Yes | Free | Deploys on every push, a preview link for every branch, and can lock `/admin.html` behind a login (Cloudflare Access, free for small teams). |
| Netlify | Yes | Free tier | Similar. The free tier has a monthly build-minute limit, which is plenty here. |
| Vercel | Yes | Free tier (personal use) | Similar. The hobby plan is for non-commercial use. |
| GitHub Pages | Needs a paid GitHub plan, or a public repo | Free if public | Simplest if you are happy to make the repo public. |

Recommendation: **Cloudflare Pages**. It is free with a private repo, needs no config file, and
is the only one of these that can protect the admin page with a login at no cost.

## Steps (Cloudflare Pages)

1. **Make a `main` branch.** Right now the only branch is `claude/clever-goldberg-gps81d`. Merge
   it into a new `main` (for example open a pull request and merge it, or create `main` from it on
   GitHub), and set `main` as the default branch in the repository settings.
2. **Create the project.** In the Cloudflare dashboard, open *Workers & Pages* → *Create* →
   *Pages* → *Connect to Git*. Authorise GitHub for just this repository and pick
   `pumpkininin/cubee`.
3. **Build settings:**
   - Production branch: `main`
   - Framework preset: *None*
   - Build command: `npm run build` (runs the tests first, so a broken change never goes live)
   - Build output directory: `dist`
   - Environment variable (optional): `NODE_VERSION` = `22`
4. **Deploy.** The site goes live at `https://<project-name>.pages.dev`. Every later push to
   `main` redeploys it, and every other branch gets its own preview link.
5. **Custom domain (optional):** in the Pages project, *Custom domains* → *Set up a domain*.

## Admin page and publishing videos

1. Open `https://<your-site>/admin.html`.
2. Paste YouTube links into the cases. They are kept as a draft in your browser until you publish,
   so you can close the tab and continue later. *Preview in solver* opens the solver using
   your draft.
3. Create a **fine-grained personal access token** on GitHub (*Settings → Developer settings →
   Fine-grained tokens*): resource owner `pumpkininin`, *Only select repositories* →
   `cubee`, *Repository permissions* → **Contents: Read and write**, and an expiry date.
4. In the admin page press **Publish…**, check that the repository is `pumpkininin/cubee` and the
   branch is `main`, paste the token, and publish. This commits `src/data/videos.json`, and the
   host redeploys about a minute later.

No token? Use *File → Download videos.json* and commit the file to `src/data/videos.json`
yourself, with GitHub's web editor or git.

### Is the admin page safe to leave public?

Yes, by default. It cannot change anything without a GitHub token that has write access to the
repository, and that token exists only in your browser. It is sent only to `api.github.com`, and
is stored only if you tick *Remember the token on this device*. Visitors who open
`admin.html` can browse the list, but they cannot publish.

To hide it anyway, use Cloudflare Access: *Zero Trust* → *Access* → *Applications* → *Add an
application* → *Self-hosted*, with the path `admin.html` on your site's domain and a policy that
allows only your email address.

## Running it locally

```sh
npm start        # serves the repository root at http://localhost:8080
npm test         # all tests
npm run build    # tests, then the deployable site in dist/
```
