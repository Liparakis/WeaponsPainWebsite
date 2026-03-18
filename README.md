# CSSkin Loadout Builder

Loadout manager for CSSkin with a static frontend and a Node.js backend.

## Stack

- Frontend: vanilla JS, HTML, CSS
- Backend: Express, TypeScript, MySQL
- Auth: Steam

## Run locally

```bash
npm install
npm run dev
```

The app starts from `server/dist/index.js` after compiling TypeScript.

## Useful scripts

```bash
npm run dev
npm run build
npm run check
```

## Project structure

```text
public/     frontend assets, dialogs, images, data files
server/     backend routes, services, repositories, db logic
```

## Notes

- The backend currently expects MySQL tables used by the CSSkin plugin.
- Local environment values should live in `.env`.
