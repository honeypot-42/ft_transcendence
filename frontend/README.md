# SENTINEL — Frontend

Web client for the **SENTINEL** dashboard, built with React 18, TypeScript (strict mode), and Vite.

## Tech Stack

- **Framework:** React 18 (`react` / `react-dom` v18.3.x)
- **Build Tool:** Vite (configured on port `3000` with `strictPort: true`)
- **Language:** TypeScript (`strict` mode enabled across `tsconfig.app.json` and `tsconfig.node.json`)
- **Code Quality:** ESLint (zero-warnings policy) and Prettier

## Prerequisites

- Node.js 20+
- npm 10+

## Getting Started

1. Navigate to the frontend directory:
   `cd frontend`
2. Install dependencies cleanly from the lockfile:
   `npm ci`
3. Start the development server:
   `npm run dev`
4. Open `http://localhost:3000/` in your browser.

## Available Scripts

| Script    | Command           | Description                                                         |
| --------- | ----------------- | ------------------------------------------------------------------- |
| `dev`     | `npm run dev`     | Starts the Vite development server on port `3000`                   |
| `build`   | `npm run build`   | Runs TypeScript project build (`tsc -b`) and bundles for production |
| `preview` | `npm run preview` | Serves the production build locally for verification                |
| `lint`    | `npm run lint`    | Runs ESLint across the project                                      |
| `format`  | `npm run format`  | Formats all supported files using Prettier                          |

## Project Structure

- `public/favicon.svg` — Static favicon asset
- `src/App.tsx` — Root application component
- `src/index.css` — Base CSS reset
- `src/main.tsx` — React DOM entry point
- `index.html` — Main HTML template
- `tsconfig.json` — Root TypeScript project references
- `tsconfig.app.json` — Strict TypeScript configuration for `src/`
- `tsconfig.node.json` — Strict TypeScript configuration for `vite.config.ts`
- `vite.config.ts` — Vite configuration (React plugin, port 3000)
- `eslint.config.js` — ESLint configuration
- `.prettierrc` — Prettier formatting rules
