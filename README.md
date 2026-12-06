# Internet Blocker

A Windows desktop app that lists the **apps** and **games** installed on your PC and lets you cut any of them off from the internet with one click. A blocked program gets failed connections, the same as if the PC were offline.

Built with Electron, React 19, TypeScript, Tailwind CSS v4 and Motion.

**[Download the latest release](https://github.com/sabbirrifat/internet-blocker/releases/latest)** for Windows 10/11 (64-bit)

![Internet Blocker's Games library, with a blocked game marked Offline](docs/screenshots/games.jpg)

| Every installed app with its online status | Blocking a game with one click |
| --- | --- |
| ![The Apps library](docs/screenshots/apps.jpg) | ![A game's details page right after blocking it](docs/screenshots/block.jpg) |

<sub>Screenshots use the app's built-in demo data.</sub>

## Download

1. Open the [latest release](https://github.com/sabbirrifat/internet-blocker/releases/latest) and download `InternetBlocker-Setup-<version>.exe`.
2. Run the installer. It isn't code-signed yet, so Windows SmartScreen may warn you: click **More info**, then **Run anyway**.
3. Start **Internet Blocker** from the Start menu or the desktop shortcut and approve the administrator prompt. Only administrators can change firewall rules.

Uninstalling the app removes every firewall rule it created. Older versions and release notes are on the [Releases page](https://github.com/sabbirrifat/internet-blocker/releases).

## How it works

- Blocking creates **Windows Defender Firewall** rules: one outbound and one inbound *Block* rule for each program file, all in the rule group `Internet Blocker`. The rules work in the kernel, need no driver and stay in place after a reboot, even when the app isn't running.
- For desktop apps and games, every `.exe` in the install folder is blocked (launchers, helpers and crash reporters included). Microsoft Store apps also get a package rule for their app container.
- The firewall is the source of truth. If you delete a rule by hand, the app shows that program as online again. If a game update adds a new exe to a blocked folder, the app blocks it on the next scan.
- The app never blocks files that belong to Windows, or itself. It never treats a shared folder (a drive root, `Program Files`, your user folder) as a program folder.
- Changing firewall rules needs administrator rights, so the installed app asks for UAC once at launch.

## Where the library comes from

| Source | What it finds |
| --- | --- |
| Uninstall registry (HKLM, HKLM WOW6432Node, HKCU) | Desktop apps, plus games recognised by publisher |
| Steam (`libraryfolders.vdf`, `appmanifest_*.acf`) | Steam games in every library, with cover art |
| Epic, GOG, Ubisoft manifests / registry | Their games |
| `XboxGames` folders and Store packages | Xbox / Microsoft Store games and apps |
| Game Bar (`GameConfigStore`) | Anything Windows has seen running as a game |
| Start menu shortcuts | Programs that none of the above knew about |

Runtimes, redistributables, drivers and SDKs are hidden by default. Turn them on with **Settings → Show runtimes & drivers**.

## Development

Requires Node 22 and Windows 10/11.

```powershell
npm install
```

```powershell
npm run dev:admin
```

`dev:admin` opens an elevated PowerShell window that runs `npm run dev`. Plain `npm run dev` also works, but the app then runs in limited mode: you can browse the library, but blocking is disabled, and a banner offers to restart as administrator.

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run web` | Renderer only, in a browser at http://localhost:5199 with mock data (`?scan` replays the first-run scan, `?limited` simulates a non-admin run) |
| `npm run typecheck` | TypeScript checks for the main process and the renderer |
| `npm test` | Unit tests (VDF/ACF parser, classification, merging, safety guard, rule names, art and exe picking) |
| `npm run build:dir` | Unpacked app in `release/<version>/win-unpacked` |
| `npm run build:win` | NSIS installer in `release/<version>/` |

The app icon is drawn in `resources/icon.svg`. After changing it, regenerate `resources/icon.png` with `npx electron scripts/make-icon.cjs`.

## Checking that a block works

1. Block a program in the app, then list the rules it created:

   ```powershell
   Get-NetFirewallRule -Group 'Internet Blocker' | Select-Object DisplayName, Direction, Action
   ```

2. Open the program: it should fail to connect. Unblock it in the app and it reconnects.
3. To remove every rule the app ever made (the uninstaller also does this):

   ```powershell
   Get-NetFirewallRule -Group 'Internet Blocker' | Remove-NetFirewallRule
   ```

## Limitations

- **Connections that are already open stay open.** A firewall rule applies to new connections only, so if the program is running when you block it, its details page shows a banner with a **Restart now** button.
- **Some programs may still say they're online.** Programs that only ask Windows whether the PC is online can still show as online, but every request they make will fail.
- **Traffic sent through another process isn't blocked.** If a program uses a Windows service or a separate updater outside its folder, per-program rules can't reach that traffic. Custom programs you add yourself block only the exe you choose.
- **Other firewall software can interfere.** A third-party firewall that turns off Windows Defender Firewall also turns off these rules. The Settings page shows whether the firewall is on for each network profile.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and what to check before opening a pull request.

## License

[MIT](LICENSE)
