# CloudPulse

CloudPulse is a website and API monitoring workspace built on the existing Lovable application foundation.

## Project folders

- `frontend/` — browser-facing dashboard and interface.
- `backend/` — shared validation and future edge-compatible server logic.
- `src/routes/` — TanStack route entry points for the single hosted app.

The frontend and backend folders are code areas inside one app, not separate Next.js and Express services. The current dashboard is a preview; saved accounts and live monitoring are still being connected.

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
