# xPads for webOS

Pair an Xbox Bluetooth controller with a rooted LG webOS TV and keep it connected, to play through
[Moonlight](https://github.com/mariotaku/moonlight-tv) or any other app.

*[Version française](README.fr.md)*

LG's Bluetooth stack on older webOS TVs can pair a gamepad but has no screen to do it, and it loses
the controller after every standby. xPads adds the missing screen and a small background service
that does the pairing work for you.

## Features

- **Pair and connect** in one button, with the right sequence and automatic retries.
- **Auto-connect service**: started at boot by the Homebrew Channel, it reconnects the controller,
  pairs it again when you put it in pairing mode, and repairs the TV's Bluetooth service when it
  gets stuck.
- **Battery level** of the controller.
- **Button test**: live view of buttons, sticks and triggers, plus a rumble test (strong motor, light
  motor, triggers).
- **TV navigation with the controller** (optional): D-pad / left stick = arrows, A = OK, B = Back,
  Xbox button = Home. It is switched off while a game app is in the foreground.

## Requirements

- A **rooted** LG webOS TV with the [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel).
- A Bluetooth Xbox Wireless Controller.

Tested on one setup only: **LG OLED C9 (2019), webOS 4.10.2**, Xbox controller model 1708
(USB id `045e:02fd`). Other TVs and controllers may or may not work; reports are welcome.

The interface is available in **English and French**. It follows the TV language and can be switched
with the button at the top right.

## Install

### From the Homebrew Channel

1. Open the Homebrew Channel, go to **Settings → Add repository**.
2. Enter this address:

   ```
   https://raw.githubusercontent.com/notpixxl/xpads-webos/main/repo/apps.json
   ```

3. Go back to the app list and install **xPads**.

### Manually

Download the `.ipk` from the [`repo/`](repo) folder and install it with
[webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) or `ares-install`.

## Usage

1. Open xPads, choose **Choose another controller**, put the controller in pairing mode
   (hold the pairing button until the Xbox logo blinks fast) and pick it in the list.
2. Press **Pair and connect**. The logo becomes steady once connected.
3. Press **Enable auto-connect** to install the background service.

Afterwards:

- While the TV stays on, the controller reconnects by itself with the Xbox button.
- **After each TV power cycle, hold the pairing button again**: the service detects the controller
  and pairs it automatically, within three minutes after wake-up or whenever Moonlight or xPads is
  in the foreground. See *Known limitations*.

## Known limitations

- **Pairing is needed again after each TV standby.** After a wake-up the TV's Bluetooth stack
  leaves the controller's reconnection request unanswered, so only a fresh pairing works. xPads
  automates it, but you still have to hold the pairing button.
- **The controller may freeze during play** (logo steady, no input). This was observed with
  vibration enabled and is still being investigated; turning the controller off and on recovers
  it. Disabling vibration in the game is the suggested workaround.
- Stick navigation does not work inside Moonlight's own menus (the D-pad does).
- Only one controller is managed.

## What it does to your TV

xPads runs its scripts as root through the Homebrew Channel `exec` service. It:

- creates `/var/lib/webosbrew/init.d/60-xpad` (auto-connect service) and stores its settings in
  `/var/lib/webosbrew/xpad/`;
- calls the TV's Bluetooth service (`com.webos.service.bluetooth2`) to scan, pair, unpair and
  connect, and restarts `webos-bluetooth-service` when it is stuck;
- reads the controller's raw HID reports and, when navigation is enabled, injects key presses
  into the remote control's input device.

To remove it cleanly, choose **Disable auto-connect** before uninstalling the app.

## Configuration

Files in `/var/lib/webosbrew/xpad/`:

| File | Content |
| --- | --- |
| `address` | Bluetooth address of the controller |
| `apps` | Space-separated app ids treated as games (default `com.limelight.webos`) |
| `nav` | `0` disables navigation with the controller |

Logs: `/tmp/xpad-daemon.log` and `/tmp/xpad-pair.log`.

## Build

The package is built without the LG SDK, with PowerShell 7 on Windows:

```
pwsh ./build.ps1
```

The result is written to `dist/`. To publish a new version, copy the ipk to `repo/` and update the
version, file name and SHA-256 in `repo/org.homebrew.xpad.manifest.json`.

## Layout

- `app/` — the web app (ES5, for the webOS 4 browser)
- `app/service/` — shell and Python 2.7 scripts run on the TV
- `repo/` — Homebrew Channel repository (index, manifest, package)

## License

[MIT](LICENSE). Not affiliated with LG or Microsoft.
