# GitHub Pages deployment

VISTA LIVE uses GitHub Actions to test, build and publish the Vite application. There is no need to commit a generated `dist/` folder or use the legacy `gh-pages` branch.

## Workflows

### Continuous integration — `.github/workflows/ci.yml`

Runs on pushes and pull requests targeting `main` or `master`:

1. Checks out the repository.
2. Sets up Node.js 22 and npm caching.
3. Runs `npm ci`.
4. Runs `npm run test:run`.
5. Runs `npm run build` (TypeScript project build plus Vite production build).

### GitHub Pages — `.github/workflows/deploy.yml`

Runs on pushes to `main` and on manual dispatch:

1. Installs locked dependencies with `npm ci`.
2. Builds with `VITE_BASE_PATH=/<repository-name>/`.
3. Uploads the `dist/` directory as a Pages artifact.
4. Publishes it using `actions/deploy-pages`.

The workflow declares the required `contents: read`, `pages: write` and `id-token: write` permissions. The Vite base path is also used by GLB model loading through `import.meta.env.BASE_URL`.

## Why Actions shows multiple Pages entries

There are two repository-managed workflows: **CI** and **Deploy to GitHub Pages**. After the deploy workflow publishes the artifact, GitHub may also show its own **pages build and deployment** status run. That is part of GitHub Pages publishing, not a second application workflow that needs a separate YAML file. Each push can create a new run for CI and deployment.

## One-time repository setting

In **GitHub → kv-creates/vista-live → Settings → Pages → Build and deployment**:

- Set **Source** to **GitHub Actions**.
- Do not select **Deploy from a branch**.

The published site is:

<https://kv-creates.github.io/vista-live/>

## Deploy an update

Push or merge a change into `main`. GitHub Actions starts the CI and Pages workflows automatically.

To deploy without a new push, open **Actions → Deploy to GitHub Pages → Run workflow**, select `main`, and start it.

## Verify a release

1. Open the repository's **Actions** tab.
2. Confirm the **CI** run completed successfully. The test and build steps must both pass.
3. Confirm **Deploy to GitHub Pages** completed successfully, including both the build and deploy jobs.
4. Open <https://kv-creates.github.io/vista-live/> and hard-refresh the page.

## Troubleshooting

- **Blank page:** the page now shows a startup or React error panel instead of silently remaining empty. Copy the error text shown there; it identifies the first failure to fix.
- **404 page:** confirm Pages **Source** is set to **GitHub Actions**, and confirm the deployment workflow completed successfully.
- **Blank page or missing assets:** ensure the Pages build uses the repository base path. The checked-in deploy workflow sets `VITE_BASE_PATH` automatically; do not remove that environment variable.
- **Models fail to load:** keep model paths relative to `import.meta.env.BASE_URL` (as in `src/game/character/RiggedHumanGLB.tsx`) and ensure the GLB files remain under `public/models/`.
- **CI fails:** open the failed job in Actions and inspect the first failing step. Resolve the test or TypeScript error before treating the site as released.

## Local production check

```bash
npm ci
npm run test:run
npm run build
npm run preview
```

The preview command serves the generated production bundle locally. GitHub Pages itself is deployed by the workflow, not by `vite preview`.
