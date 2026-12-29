# Security

## Model

CDU 738 opens one port (7380) on your local network to serve the panel. It has no accounts and no analytics. Its only internet connection is the check for new versions on GitHub.

- Without the access code, the PC sends no screen and accepts no keys. Changing the code disconnects every device.
- The WebSocket only accepts the page served by the PC itself, so other sites open in the browser can't press keys.
- Over the network you can only see the screen and press CDU keys. Settings and files are only reachable from the PC window.
- The installer allows the app in the firewall on private networks only.
- The connection is not encrypted: anyone able to snoop on your Wi-Fi can see the traffic. Don't expose the port to the internet.

## Reporting a problem

Open an issue without exploitable details asking for a private contact, or use GitHub's [private vulnerability reporting](https://github.com/Bernardo-vignatti/cdu738/security/advisories/new).
