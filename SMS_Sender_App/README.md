# NPS Communication Manager

Source for the Windows desktop SMS app. The GitHub project README is in the repository root: [../README.md](../README.md).

## Commands

```bash
npm install
npm run dev
npm run build:win
```

`src/data/Sms_Template.json` is the first-run template seed. The packaged installer includes this file. After the first launch, templates live in SQLite.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite on port 5173, then Electron with DevTools |
| `npm start` | Electron against the built `dist/` folder |
| `npm run lint` | ESLint |
| `npm run build:win` | Windows x64 installer in `dist-installer/` |
| `npm run release` | Build and publish a GitHub release. Needs `GH_TOKEN` on the publishing machine only. Publish the draft release on GitHub afterwards. |
