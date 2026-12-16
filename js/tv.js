// How the home screen talks to the TV.
//
// webOS gives an ordinary app very little: it can open other apps (including the HDMI inputs, which are apps too)
// and not much else. So each action tries, in order:
//   1. luna  - the TV's own service bus, as any installed app can use it.
//   2. root  - the Homebrew Channel's root service, if the TV is rooted. This can do everything.
//   3. ssap  - the TV's remote-control socket, the one phone remote apps use. The TV asks once, with a prompt
//              on screen, whether to allow it; after that this app can change volume, sound output and inputs.
// In a desktop browser none of these exist, so the app runs in demo mode and only pretends.
(function () {
  const log = (...a) => { if (window.HOME_DEBUG) console.log('[tv]', ...a); };
  const hasBridge = typeof window.PalmServiceBridge === 'function';

  // ---- luna: one call through the PalmServiceBridge, the same thing webOSTV.js wraps ----
  function luna(uri, params, timeout) {
    return new Promise((resolve, reject) => {
      if (!hasBridge) return reject(new Error('no-bridge'));
      let done = false;
      const bridge = new window.PalmServiceBridge();
      const t = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout ' + uri)); } }, timeout || 6000);
      bridge.onservicecallback = (msg) => {
        if (done) return; done = true; clearTimeout(t);
        let r; try { r = JSON.parse(msg); } catch (e) { return reject(e); }
        if (r.returnValue === false) reject(Object.assign(new Error(r.errorText || 'luna error'), { response: r })); else resolve(r);
      };
      bridge.call(uri, JSON.stringify(params || {}));
    });
  }

  // ---- root: run a command through the Homebrew Channel (rooted TVs only) ----
  const HB = 'luna://org.webosbrew.hbchannel.service/exec';
  let rootOk = null;
  async function rootExec(cmd) {
    const r = await luna(HB, { command: cmd }, 8000);
    return r.stdoutString || '';
  }
  const q = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
  async function rootLuna(uri, params) {
    const out = await rootExec('luna-send -n 1 -f ' + uri + ' ' + q(JSON.stringify(params || {})));
    try { return JSON.parse(out); } catch (e) { return { raw: out }; }
  }
  async function hasRoot() {
    if (rootOk !== null) return rootOk;
    try { const out = await rootExec('id -u'); rootOk = out.trim() === '0'; } catch (e) { rootOk = false; }
    log('root', rootOk);
    return rootOk;
  }

  // ---- ssap: the remote-control socket on the TV itself ----
  const ssap = {
    ws: null, ready: null, n: 0, waiting: {}, failed: false,
    connect() {
      if (this.ready) return this.ready;
      this.ready = new Promise((resolve, reject) => {
        const urls = ['wss://127.0.0.1:3001', 'ws://127.0.0.1:3000'];
        const tryUrl = (i) => {
          if (i >= urls.length) { this.failed = true; this.ready = null; return reject(new Error('ssap unavailable')); }
          let ws; try { ws = new WebSocket(urls[i]); } catch (e) { return tryUrl(i + 1); }
          let opened = false;
          const giveUp = setTimeout(() => { if (!opened) { try { ws.close(); } catch (e) {} tryUrl(i + 1); } }, 4000);
          ws.onopen = () => {
            opened = true; clearTimeout(giveUp); this.ws = ws;
            const key = localStorage.getItem('ssap-client-key') || undefined;
            const payload = {
              forcePairing: false, pairingType: 'PROMPT', 'client-key': key,
              manifest: {
                manifestVersion: 1, appVersion: '1.0',
                permissions: ['LAUNCH', 'LAUNCH_WEBAPP', 'APP_TO_APP', 'CONTROL_AUDIO', 'CONTROL_INPUT_TV', 'CONTROL_INPUT_MEDIA_PLAYBACK',
                  'READ_INSTALLED_APPS', 'READ_INPUT_DEVICE_LIST', 'READ_CURRENT_CHANNEL', 'READ_RUNNING_APPS', 'CONTROL_TV_SCREEN',
                  'READ_SETTINGS', 'READ_TV_CURRENT_TIME', 'CONTROL_POWER']
              }
            };
            this.waiting.reg = { resolve: (m) => { if (m.payload && m.payload['client-key']) localStorage.setItem('ssap-client-key', m.payload['client-key']); resolve(this); }, reject, keep: true };
            ws.send(JSON.stringify({ type: 'register', id: 'reg', payload }));
          };
          ws.onmessage = (ev) => {
            let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
            const w = this.waiting[m.id]; if (!w) return;
            if (m.type === 'error') { delete this.waiting[m.id]; w.reject(new Error(m.error || 'ssap error')); return; }
            if (m.id === 'reg' && m.type !== 'registered') return; // still waiting for someone to press Allow
            delete this.waiting[m.id]; w.resolve(m);
          };
          ws.onerror = () => { if (!opened) { clearTimeout(giveUp); tryUrl(i + 1); } };
          ws.onclose = () => { this.ws = null; this.ready = null; };
        };
        tryUrl(0);
      });
      return this.ready;
    },
    async req(uri, payload) {
      await this.connect();
      const id = 'r' + (++this.n);
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => { delete this.waiting[id]; reject(new Error('ssap timeout')); }, 6000);
        this.waiting[id] = { resolve: (m) => { clearTimeout(t); resolve(m.payload || {}); }, reject: (e) => { clearTimeout(t); reject(e); } };
        this.ws.send(JSON.stringify({ type: 'request', id, uri, payload: payload || {} }));
      });
    }
  };

  // Try each way in turn; the first that works wins.
  async function first(...fns) {
    let last;
    for (const f of fns) { try { return await f(); } catch (e) { last = e; log('fallback', e && e.message); } }
    throw last || new Error('nothing worked');
  }
  const useSsap = () => (window.HOME_CONFIG.control || 'auto') !== 'luna';

  const demo = !hasBridge;
  const state = { volume: 18, muted: false, output: 'tv_speaker', picture: 'cinema' };

  const TV = {
    demo,
    hasRoot,

    // Open another app, or an HDMI input / Live TV (they are apps on webOS).
    async launch(id, params) {
      if (demo) { log('demo launch', id); return { demo: true }; }
      return first(
        () => luna('luna://com.webos.applicationManager/launch', { id, params: params || {} }),
        () => luna('luna://com.webos.service.applicationmanager/launch', { id, params: params || {} }),
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.applicationManager/launch', { id, params: params || {} }); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://system.launcher/launch', { id, params }); }
      );
    },

    // Installed apps with their titles and icons, when the TV allows it.
    async listApps() {
      if (demo) return [];
      const pick = (r) => (r.launchPoints || r.apps || []).map((a) => ({ id: a.id, title: a.title, icon: a.largeIcon || a.icon || a.mediumIcon }));
      return pick(await first(
        () => luna('luna://com.webos.applicationManager/listLaunchPoints', {}),
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.applicationManager/listLaunchPoints', {}); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://com.webos.applicationManager/listLaunchPoints'); }
      ));
    },

    // HDMI inputs with their labels and whether something is plugged in.
    async listInputs() {
      if (demo) return [{ id: 'HDMI_1', connected: true }, { id: 'HDMI_2', connected: true }, { id: 'HDMI_3', connected: false }, { id: 'HDMI_4', connected: false }];
      const r = await first(
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.service.eim/getAllInputStatus', {}); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://tv/getExternalInputList'); }
      );
      return (r.devices || r.inputStatus || []).map((d) => ({ id: d.id || d.inputId, label: d.label, connected: d.connected !== false && d.activate !== false, appId: d.appId }));
    },

    async switchInput(port) {
      if (demo) return;
      return first(
        () => TV.launch('com.webos.app.hdmi' + port),
        () => ssap.req('ssap://tv/switchInput', { inputId: 'HDMI_' + port })
      );
    },
    liveTv() { return TV.launch('com.webos.app.livetv'); },

    // Volume and sound output.
    async getVolume() {
      if (demo) return { volume: state.volume, muted: state.muted, output: state.output };
      const r = await first(
        () => luna('luna://com.webos.audio/getVolume', {}),
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.audio/getVolume', {}); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://audio/getVolume'); }
      );
      const s = r.volumeStatus || r;
      return { volume: s.volume, muted: !!(s.muteStatus || s.muted), output: s.soundOutput || r.scenario || null };
    },
    async setVolume(v) {
      v = Math.max(0, Math.min(100, Math.round(v)));
      if (demo) { state.volume = v; return; }
      return first(
        () => luna('luna://com.webos.audio/setVolume', { volume: v }),
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.audio/setVolume', { volume: v }); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://audio/setVolume', { volume: v }); }
      );
    },
    async getSoundOutput() {
      if (demo) return state.output;
      const r = await first(
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.service.apiadapter/audio/getSoundOutput', {}); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://audio/getSoundOutput'); }
      );
      return r.soundOutput || null;
    },
    async setSoundOutput(out) {
      if (demo) { state.output = out; return; }
      return first(
        async () => { if (!(await hasRoot())) throw new Error('no root'); return rootLuna('luna://com.webos.service.apiadapter/audio/changeSoundOutput', { output: out }); },
        () => { if (!useSsap()) throw new Error('ssap off'); return ssap.req('ssap://audio/changeSoundOutput', { output: out }); }
      );
    },

    // Picture mode needs root: webOS doesn't let ordinary apps or the remote socket change it.
    async getPictureMode() {
      if (demo) return state.picture;
      if (!(await hasRoot())) throw new Error('no root');
      const r = await rootLuna('luna://com.webos.settingsservice/getSystemSettings', { category: 'picture', keys: ['pictureMode'] });
      return r.settings && r.settings.pictureMode;
    },
    async setPictureMode(mode) {
      if (demo) { state.picture = mode; return; }
      if (!(await hasRoot())) throw new Error('no root');
      return rootLuna('luna://com.webos.settingsservice/setSystemSettings', { category: 'picture', settings: { pictureMode: mode } });
    },

    // The TV's own settings, opened on a page when possible.
    openSettings(target) { return TV.launch('com.palm.app.settings', target ? { target } : {}); },
    openScreenShare() { return first(() => TV.launch('com.webos.app.miracast'), () => TV.launch('com.webos.app.screensharing')); },

    // A toast in the corner of the screen, for when something can't be done here.
    toast(msg) { return ssap.req('ssap://system.notifications/createToast', { message: msg }).catch(() => {}); },

    // Tries the socket once so the TV can show its "Allow this app?" prompt at a calm moment.
    pairRemoteSocket() { if (demo || !useSsap()) return Promise.resolve(false); return ssap.connect().then(() => true, () => false); }
  };
  window.TV = TV;
})();
