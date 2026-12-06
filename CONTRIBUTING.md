# Contributing to Internet Blocker

Thanks for helping out! Bug reports, ideas and pull requests are all welcome.

## Reporting a bug

Open an issue and include:

- your Windows version (Settings → System → About),
- what you did, what you expected and what happened instead,
- for a program that is listed wrongly or can't be blocked: its name and where it is installed (Steam, Epic, Microsoft Store, its own installer…).

Please don't paste screenshots or logs that show personal details such as your user name or file paths you'd rather keep private.

## Setting up

You need Windows 10 or 11 and Node 22.

```powershell
npm install
npm run dev:admin   # runs the app elevated, so blocking works
npm run web         # UI only, in a browser, with mock data
```

## Before you open a pull request

```powershell
npm run typecheck
npm test
```

Both must pass. Add a unit test in `tests/` when you change scanning, classification, merging, the safety guard or the firewall rule format. Those modules are kept free of Electron imports so they can be tested in plain Node.

Some things to keep in mind:

- **Safety first.** Never let the app create rules for Windows' own files or for whole shared folders. `src/main/firewall/safety.ts` guards this; extend it rather than working around it.
- **The firewall is the source of truth.** Rules are found by their group (`Internet Blocker`) and the `entry=` id in their description, so keep that format backwards compatible, or users will end up with rules the app no longer recognises.
- **The renderer has no Node access.** Everything goes through the typed `window.api` bridge in `src/preload`. Add new calls to `src/shared/types.ts` and `src/shared/ipc.ts`, and to the mock in `src/renderer/src/lib/mockApi.ts` so `npm run web` keeps working.
- **Real blocking needs admin rights.** Mention in the pull request whether you tested your change with `npm run dev:admin`.

## Project layout

| Folder | What's in it |
| --- | --- |
| `src/main` | Electron main process: scanners, firewall, processes, IPC |
| `src/preload` | The `window.api` bridge |
| `src/renderer` | React UI |
| `src/shared` | Types and IPC channel names used on both sides |
| `resources/scripts` | PowerShell scripts that read the system and change firewall rules |
| `tests` | Vitest unit tests |

By contributing you agree that your work is released under the [MIT License](LICENSE).
