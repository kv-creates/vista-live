# GitHub & GitHub Pages Deployment Guide

## 1. Automated Workflows Included
- **CI (`.github/workflows/ci.yml`)**: Runs `npm ci`, `npm run test:run`, and `npm run build` on every push/PR.
- **GitHub Pages (`.github/workflows/deploy.yml`)**: Builds the Vite bundle with `VITE_BASE_PATH=/<repo-name>/` and deploys `dist/` via `actions/deploy-pages@v4`.

## 2. Publishing Steps
```bash
git init
git add .
git commit -m "VISTA LIVE 2.0: 3D Rapier Physics + Recast NavMesh + Rigged GLB Campus"
git branch -M main
git remote add origin https://github.com/<your-username>/vista-live.git
git push -u origin main
```
Then enable **Settings → Pages → Source: GitHub Actions** in your repository.
