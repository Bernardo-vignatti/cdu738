<div align="center">

<img src="app/painel/icone-180.png" width="88" alt="CDU 738">

# CDU 738

**The PMDG 737-800 CDU on your tablet or phone, for Microsoft Flight Simulator 2020.**<br>
Live screen, every key and the annunciator lights, over your own Wi-Fi. Nothing to install on the device.

[![Tests](https://github.com/Bernardo-vignatti/cdu738/actions/workflows/tests.yml/badge.svg)](https://github.com/Bernardo-vignatti/cdu738/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-FF8CF6)](LICENSE)
![Windows](https://img.shields.io/badge/PC-Windows%2010%2F11-4B4741)
![MSFS](https://img.shields.io/badge/sim-MSFS%202020-4B4741)
![PMDG](https://img.shields.io/badge/aircraft-PMDG%20737-4B4741)
![Electron](https://img.shields.io/badge/Electron-45-47848f?logo=electron&logoColor=white)

[**Download**](https://github.com/Bernardo-vignatti/cdu738/releases/latest) · [Leia em português](README.pt-BR.md)

<p align="center">
  <img src="docs/tablet.png" width="330" alt="Tablet with the whole CDU: LEGS page on the black screen, line select keys, function keys, letters and numbers">
  &nbsp;
  <img src="docs/celular.png" width="215" alt="Phone with the same CDU, taller keys and the EXEC light on">
</p>
<p align="center">
  <img src="docs/pc-painel.png" width="640" alt="PC app dashboard with status cards, setup checklist, CDU mirror and QR code">
</p>

</div>

## Why it exists

Programming the FMC with the mouse means zooming in, clicking tiny keys and losing the outside view. CDU 738 puts the CDU on the tablet or phone you already have, at a size made for fingers. It looks and works like the one in the cockpit because the screen is the aircraft's own.

## Features

| | |
|---|---|
| 📟 **Live screen** | The 24 × 14 screen the aircraft draws, with its colors, small font and highlights. |
| ⌨️ **Every key** | Line select, pages, letters, numbers. Keys fire on touch, and holding CLR repeats. |
| 💡 **Annunciators** | EXEC, MSG, CALL, FAIL and OFST. |
| 📱 **Tablet and phone** | Three layouts: authentic, side by side in landscape, and taller keys on phones. |
| 👨‍✈️ **Captain and first officer** | Pick a side on each device. Several devices can connect at once. |
| 🔳 **QR code pairing** | Scan once. An access code keeps other people on the network out. |
| 🖥️ **PC dashboard** | Status, CDU mirror and settings, running in the system tray. |
| 🧪 **Demo mode** | A make-believe CDU to try everything without the simulator. |
| ⬆️ **Updates itself** | Finds new versions on GitHub and installs them with one click. |

## How it works

PMDG publishes the CDU through SimConnect client data areas. The app reads them on the PC and relays them to the browser on your device.

| What | How |
|---|---|
| Screen | `PMDG_NG3_CDU_0` and `_1`: 24 × 14 cells with symbol, color and flags |
| Lights | The CDU fields of `PMDG_NG3_Data` |
| Keys | The aircraft's own events, numbers 70166 to 70234 (captain) and 72 above (first officer) |

```
Tablet or phone (any browser)
   │  WebSocket on your Wi-Fi, with an access code
   ▼
CDU 738.exe ── window, tray and updates (app/main.js)
   ├── servidor.js   serves the panel, relays screens and keys
   ├── pmdg.js       SimConnect: reads the CDU, presses the keys
   ├── opcoes.js     turns on PMDG's CDU broadcast
   └── simulada.js   the demo CDU
```

Public sources disagree on how the aircraft accepts key presses from outside. The app knows four ways, and the **Testar teclas** (test keys) button finds the right one: it types one letter each way, checks which shows up on the screen, erases it and remembers.

## Requirements

- Windows 10 or 11 with Microsoft Flight Simulator 2020
- PMDG 737 for MSFS 2020
- A tablet or phone on the same Wi-Fi as the PC

## Quick start

1. Download `CDU-738-Setup-<version>.exe` from the [latest release](../../releases/latest) and run it. It allows the app on **private** networks in Windows Firewall.
   - The installer is not code-signed, so SmartScreen may warn you: click **More info › Run anyway**.
   - Your Wi-Fi must be set as a **private** network in Windows.
2. With MSFS **closed**, open the **PMDG 737** page and click **Ligar a transmissão** (turn on the broadcast). A copy of each file is kept.
3. Scan the QR code with the device.
4. Load the PMDG 737, power it up and click **Testar teclas** (test keys).

From then on, just open the simulator: the app starts with Windows and connects by itself.

On iPad and iPhone, **Share › Add to Home Screen** opens the panel full screen.

## Troubleshooting

**The device doesn't open the page.** Check that it is on the same Wi-Fi and that Windows treats it as a private network. With a VPN or virtual adapters, pick another network on the **Tablet e celular** page.

**"Aguardando o CDU" with the aircraft loaded.** The broadcast is off. Close MSFS, turn it on in the **PMDG 737** page and open it again.

**The screen shows but the keys do nothing.** Run **Testar teclas**. If none works, **Configurações › Copiar diagnóstico** copies a report to open an [issue](../../issues).

**The home screen icon stopped working.** The PC's address changed. Scan the QR code again, or reserve an address for the PC in your router.

## Development

Needs Node.js 20.17 or newer.

```powershell
npm install
npm run demo      # opens the app with the demo CDU
npm test          # screen, keys, SimConnect protocol, pairing, PMDG files
npm run build     # installer in dist\
npm run prints    # regenerates the images in this README (needs Playwright)
```

The interfaces are plain HTML, CSS and JavaScript with no build step: the device panel in `app/painel/`, the PC window in `app/desktop/`. The window talks to the app through Electron's bridge, never over the network. The tests in `tests/*.e2e.mjs` drive the real app with a phone browser and a fake simulator that speaks the SimConnect protocol. Pushing a `v*` tag builds, installs and tests the app on Windows, then publishes the release.

## Known limitations

- PMDG 737 for MSFS 2020 only.
- The browser only keeps the screen awake after the first touch, and that depends on the device.
- The connection is not encrypted. Use it on your home network and never open the port to the internet.
- The installer is not code-signed, and the interface is in Portuguese.

## Credits

- [node-simconnect](https://github.com/EvenAR/node-simconnect) (LGPL-3.0), [ws](https://github.com/websockets/ws), [NoSleep.js](https://github.com/richtr/NoSleep.js) and [node-qrcode](https://github.com/soldair/node-qrcode) (MIT).
- [B612](https://b612-font.com/) typeface, designed by Airbus for cockpit displays (OFL).

## Disclaimer

CDU 738 is an independent project, not affiliated with or endorsed by PMDG, Boeing or Microsoft. For simulation only.

## License

[MIT](LICENSE) © 2026 Bernardo Vignatti
