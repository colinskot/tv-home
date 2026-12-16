# tv-home — a new home screen for the LG C2

The 12 · Paper design as a real webOS app. It has a clock, live weather that themes the page (light from sunrise to sunset, dark after, coloured by the weather), your photos and videos, icon-only apps, inputs, Cast, sound and picture controls, and soft interface sounds.

![Home on a rainy afternoon](docs/day-rain-home.png)

```
index.html, css/, js/, fonts/   the app
appinfo.json, icon*.png         webOS packaging
js/config.js                    ← edit this: location, apps, inputs, Home Assistant
photos/                         ← put family photos and short videos here
tools/build.sh                  builds dist/com.ambient.home_1.0.0_all.ipk
```

## 1. Make it yours

Open `js/config.js` and edit the following:

- **location**: Leave `lat`/`lon` as `null` to find your location from your internet address. To pin a place, set your city's coordinates.
- **apps**: These are the order and colours of the tiles. Each app lists its known webOS IDs and a `match` name, so the app finds the real ID on your TV by name if the first one is wrong. A tile that can't be found is shown faded.
- **inputs**: Set which HDMI port each device is on.
- **homeAssistant** (optional): Add a URL, a long-lived token and scenes to get scene buttons in Quick settings.

Put photos and videos in `photos/`. They play in name order. Videos under 20 s loop three times. When a video is selected, OK turns its sound on.

Then build the package (needs Node.js 18+):

```bash
bash tools/build.sh
```

## 2. Install it: Developer Mode (no root, works on any C2)

1. On the TV, sign in to an LG account. On a computer, create a free account at webostv.developer.lge.com and sign in with it.
2. On the TV, install **Developer Mode** from the LG Content Store. Open it, sign in, and turn on **Dev Mode Status** and **Key Server**. The TV restarts. Note the IP address and passphrase shown.
3. On your computer, install LG's tools:

   ```bash
   npm install -g @webos-tools/cli
   ```

4. Add the TV. Choose a name such as `c2`, give the IP, use port 9922 and user `prisoner`:

   ```bash
   ares-setup-device
   ```

5. Get the key from the TV and enter the passphrase shown in the Developer Mode app:

   ```bash
   ares-novacom --device c2 --getkey
   ```

6. Install and open the app:

   ```bash
   ares-install --device c2 dist/com.ambient.home_1.0.0_all.ipk
   ```

   ```bash
   ares-launch --device c2 com.ambient.home
   ```

The first time it runs, the TV asks you to **allow** the app to control the TV. Say yes: that connection is what lets the app read inputs, change volume and sound output, and list your installed apps.

**To make it your home:**

- Put **Home** first in the launcher bar: press Home, hold its tile and move it.
- Assign it to a number key: hold **1** on the remote and choose Home. After that, holding 1 opens it.
- Turn off LG's **Home Auto Launch** so the TV starts on your last input instead of LG's home.

**Limits of Developer Mode:**

- The developer session lasts a set time: 50 hours per LG's page, longer per the webOS Homebrew site. Press **Extend** in the Developer Mode app before it runs out. If it expires, the TV removes the apps you installed, so reinstall with step 6. Community scripts (for example a Home Assistant automation) can extend it for you.
- The Home button still opens LG's launcher bar, and the TV can't start this app at power-on.
- Picture mode can't be changed from the app; the button opens the TV's picture settings instead. Volume, sound output and inputs work through the TV's control connection.

## 3. Replace LG's home completely: rooting with the Homebrew Channel

Rooting gives the app full control (including picture modes) and makes it permanent: no expiry, and it opens at power-on.

1. **Check whether your firmware can be rooted.** In Settings → Support → TV Information, note the webOS TV version and firmware. Look them up at **CanI.RootMy.TV**.
   - Exploits exist for many versions, including the C2's: RootMyTV, faultmanager-autoroot and jsbro-autoroot.
   - LG patches them in firmware updates. If your firmware isn't listed as rootable, don't update hoping for one, and don't downgrade.
2. **Turn off automatic updates first** (Settings → Support → Software Update). Otherwise an update can remove root.
3. Follow the root method that site gives for your version. It installs the **Homebrew Channel** and enables SSH.
4. Install the app. Use **webOS Dev Manager** (from the webOS Homebrew project), which installs `.ipk` files on a rooted TV over SSH. Apps installed this way don't expire. Follow the root guide's notes about the Developer Mode app: rooted TVs generally shouldn't keep using it.
5. **Open it at power-on.** The Homebrew Channel runs scripts in `/var/lib/webosbrew/init.d/` at boot. On the TV:

   ```bash
   cat > /var/lib/webosbrew/init.d/50-home <<'EOF'
   #!/bin/sh
   sleep 8
   luna-send -n 1 luna://com.webos.applicationManager/launch '{"id":"com.ambient.home"}'
   EOF
   ```

   ```bash
   chmod +x /var/lib/webosbrew/init.d/50-home
   ```

6. In the app, Quick settings → Picture now switches Filmmaker / Cinema / Standard / Vivid / Game directly.

**Honest limits:**

- Rooting is unofficial. It can void support and could brick the TV if done wrong.
- The Home button still opens LG's launcher bar until this app is set as the TV's Home app. Community tools such as lg-luma show this can be done on rooted C2s. Adding that to this app is planned.
- LG's own apps, input switching, casting and settings stay underneath. This replaces the screen you use, not the operating system.

## 4. Try it on a computer

Open `index.html` in Chrome. It runs in **demo mode** (apps and inputs only pretend):

- The arrow keys move.
- Enter is OK.
- Escape is Back.

## Roadmap

1. Iterate on the design on the TV in Developer Mode, using hosted mode:

   ```bash
   ares-launch --device c2 --hosted .
   ```

   This loads the app straight from this folder.
2. Root, then make this app the TV's Home app: the Home button and power-on open it.
3. A native version of the interface that also replaces LG's input picker and overlays.

## Not yet tested on a real TV

This was built and tested in Chromium at 1920×1080, with weather mocked, keys simulated and every theme checked. The TV-specific parts follow LG's and the webOS Homebrew project's documentation but haven't run on a C2:

- app launching
- the TV control connection
- input switching
- sound output
- picture modes on root

Some app IDs in `js/config.js` are best guesses. The app looks them up by name to correct them.
