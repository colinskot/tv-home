// The home screen: clock, live weather, photos and videos, your apps, inputs, cast, sound and picture.
(function () {
  const C = window.HOME_CONFIG;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const root = $('#root');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('home-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('home-' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const S = {
    sounds: store.get('sounds', true), autoAmbient: store.get('autoAmbient', C.ambientAfter > 0),
    weather: store.get('weather', null), idle: false, layer: null, from: null, focusIdx: 0,
    volume: null, output: null, picture: store.get('picture', 'cinema'), canVolume: false, canOutput: false, canPicture: false,
    slide: 0, vidSound: false, photoFocus: false
  };
  Sound.setLevel(S.sounds ? (C.soundVolume || 0) / 100 : 0);
  const sfx = (n, a) => Sound.play(n, a);

  const ICON = {
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20h8"/>',
    cast: '<path d="M3 17a4 4 0 0 1 4 4M3 13a8 8 0 0 1 8 8M3 9a12 12 0 0 1 12 12"/><path d="M3 6V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/>',
    speaker: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    picture: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 2.5-2.5L21 18"/><circle cx="16" cy="9.5" r="1.5"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'
  };
  const svg = (n, s) => '<svg width="' + (s || 26) + '" height="' + (s || 26) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 4200); }

  // ---------------------------------------------------------------- colours: sun and weather
  const hx = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, t) => '#' + hx(a).map((v, k) => Math.round(v + (hx(b)[k] - v) * t).toString(16).padStart(2, '0')).join('');
  const rgba = (c, al) => 'rgba(' + hx(c).join(',') + ',' + al + ')';
  const TINT = { sunny: ['#F7EBD6', '#211C16'], clear: ['#EDF0F4', '#131A28'], cloudy: ['#E7E7E5', '#1E2023'], rain: ['#DFE5EA', '#18202A'], fog: ['#ECEBE7', '#222426'], snow: ['#F1F4F8', '#1B2230'], storm: ['#D7DCE2', '#13181F'] };
  const ACCENT = '#B0804A';
  const NIGHT = { '--text': '#F1EBE2', '--muted': '#A99F93', '--soft': '#D3C9BC', '--line': 'rgba(255,255,255,.08)', '--line2': 'rgba(255,255,255,.14)', '--hi': 'rgba(255,255,255,.08)', '--shadow': 'rgba(0,0,0,.55)', '--accent': ACCENT, '--accentText': ACCENT, '--ring': '#F1EBE2' };
  const DAY = { '--text': '#1D1915', '--muted': '#6B6155', '--soft': '#4A4238', '--line': 'rgba(29,25,21,.09)', '--line2': 'rgba(29,25,21,.12)', '--hi': 'rgba(255,255,255,.55)', '--shadow': 'rgba(60,40,20,.2)', '--accent': ACCENT, '--accentText': '#7A5C24', '--ring': '#1D1915',
    '--skyOp': '.6', '--skyFx': 'brightness(1.8) saturate(.6) sepia(.22)', '--wxText': '#2A1F15', '--wxSoft': '#5A4A38', '--wxPop': '#1F4273', '--wxShadow': 'none' };

  function sun(now) {
    const w = S.weather;
    if (w && w.sunrise && new Date(w.sunrise).toDateString() === now.toDateString()) return { rise: new Date(w.sunrise), set: new Date(w.sunset) };
    const lat = (C.location && C.location.lat) || (w && w.lat) || 45;
    const t = Weather.sunTimes(lat, now); return { rise: t.sunrise, set: t.sunset };
  }
  function isDay(now) {
    if (C.theme === 'day') return true; if (C.theme === 'night') return false;
    const s = sun(now); return now >= s.rise && now < s.set;
  }
  function applyTheme() {
    const now = new Date(), day = isDay(now), key = wxKey();
    const t = TINT[key] || ['#EDE8DF', '#1E1D1B'];
    let bg = day ? mix('#F2EDE4', t[0], 0.75) : mix('#1F1D1B', t[1], 0.6);
    bg = mix(bg, day ? '#F6E2C4' : '#2B2017', 0.42); // Paper's warmth
    const v = Object.assign({}, day ? DAY : NIGHT, {
      '--bg': bg,
      '--tileOn': day ? '#FFFFFF' : mix(bg, '#FFFFFF', 0.13),
      '--pill': day ? mix('#FFFFFF', bg, 0.25) : mix(bg, '#FFFFFF', 0.045),
      '--panel': day ? rgba(mix('#FFFFFF', bg, 0.3), 0.94) : rgba(mix(bg, '#FFFFFF', 0.05), 0.94)
    });
    Object.keys(v).forEach((k) => root.style.setProperty(k, v[k]));
    if (!day) ['--skyOp', '--skyFx', '--wxText', '--wxSoft', '--wxPop', '--wxShadow'].forEach((k) => root.style.removeProperty(k));
    root.dataset.day = day ? '1' : '0';
    S.day = day;
  }

  // ---------------------------------------------------------------- clock
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let lastMin = -1;
  function tickClock() {
    const d = new Date(); if (d.getMinutes() === lastMin) return; lastMin = d.getMinutes();
    const H = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0');
    $('#date').textContent = MON[d.getMonth()].toUpperCase() + ' ' + d.getDate();
    $('#hm').textContent = C.clock24 ? String(H).padStart(2, '0') + ':' + mm : (H % 12 || 12) + ':' + mm;
    $('#ap').textContent = C.clock24 ? '' : (H >= 12 ? 'pm' : 'am');
    const pod = H < 5 ? 'night' : H < 12 ? 'morning' : H < 17 ? 'afternoon' : H < 21 ? 'evening' : 'night';
    $('#pod').textContent = DAYS[d.getDay()] + ' ' + pod;
    applyTheme();
    renderWeatherText();
  }

  // ---------------------------------------------------------------- weather
  const SKY = {
    rain: { sky: 'linear-gradient(180deg,#1b2433 0%,#2b3647 50%,#3b4657 75%,#1a2029 100%)', cc: 'rgba(120,134,156,.65)', co: 1, drops: 90, rot: 12, hf: '#0f141c', hn: '#07090d', glow: 'radial-gradient(closest-side,rgba(110,130,165,.42),rgba(110,130,165,0))' },
    clear: { sky: 'linear-gradient(180deg,#040a1c 0%,#0b1838 55%,#1c2d55 85%,#2a3552 100%)', cc: 'rgba(90,110,150,.35)', co: 0.5, stars: true, hf: '#0a1020', hn: '#05070d', glow: 'radial-gradient(closest-side,rgba(130,150,215,.3),rgba(130,150,215,0))' },
    sunny: { sky: 'linear-gradient(180deg,#2c66b3 0%,#5a95db 55%,#a3c8ea 100%)', cc: 'rgba(255,255,255,.55)', co: 0.45, sun: true, day: true, hf: '#3f6b4c', hn: '#264a33', glow: 'radial-gradient(closest-side,rgba(255,206,120,.42),rgba(255,206,120,0))' },
    cloudy: { sky: 'linear-gradient(180deg,#222934 0%,#38414f 60%,#4a5361 100%)', cc: 'rgba(140,150,166,.6)', co: 1, hf: '#141921', hn: '#0a0d12', glow: 'radial-gradient(closest-side,rgba(130,140,155,.3),rgba(130,140,155,0))' },
    fog: { sky: 'linear-gradient(180deg,#363b43 0%,#50555d 60%,#62676f 100%)', cc: 'rgba(170,175,185,.5)', co: 0.7, fog: true, hf: '#454a52', hn: '#363a41', glow: 'radial-gradient(closest-side,rgba(190,195,205,.38),rgba(190,195,205,0))' },
    snow: { sky: 'linear-gradient(180deg,#2a3140 0%,#465062 60%,#5f6a7b 100%)', cc: 'rgba(170,180,196,.55)', co: 1, flakes: 60, rot: 6, hf: '#aeb8c6', hn: '#d9e0e8', glow: 'radial-gradient(closest-side,rgba(200,212,230,.32),rgba(200,212,230,0))' },
    storm: { sky: 'linear-gradient(180deg,#0c0f16 0%,#1b212d 50%,#29303d 100%)', cc: 'rgba(70,80,98,.85)', co: 1, drops: 140, rot: 22, storm: true, hf: '#0a0d13', hn: '#040508', glow: 'radial-gradient(closest-side,rgba(90,100,150,.42),rgba(90,100,150,0))' }
  };
  const AMB = {
    rain: { fog: 'rgba(150,165,190,.15)', glow: 'radial-gradient(50% 60% at 52% 16%,rgba(110,130,165,.22),rgba(0,0,0,0))', drops: 60 },
    clear: { fog: 'rgba(120,140,210,.09)', glow: 'radial-gradient(50% 60% at 52% 14%,rgba(120,140,215,.16),rgba(0,0,0,0))', stars: 90 },
    sunny: { fog: 'rgba(255,214,160,.12)', glow: 'radial-gradient(55% 65% at 58% 8%,rgba(255,206,130,.28),rgba(0,0,0,0))', motes: 40 },
    cloudy: { fog: 'rgba(150,160,175,.17)', glow: 'radial-gradient(50% 60% at 52% 16%,rgba(130,140,155,.18),rgba(0,0,0,0))' },
    fog: { fog: 'rgba(210,215,224,.24)', glow: 'radial-gradient(60% 70% at 52% 18%,rgba(190,195,205,.24),rgba(0,0,0,0))', thick: true },
    snow: { fog: 'rgba(215,224,238,.15)', glow: 'radial-gradient(50% 60% at 52% 16%,rgba(200,212,230,.2),rgba(0,0,0,0))', flakes: 50 },
    storm: { fog: 'rgba(100,110,140,.2)', glow: 'radial-gradient(50% 60% at 52% 16%,rgba(90,100,150,.24),rgba(0,0,0,0))', drops: 100 }
  };
  function wxKey() { const w = S.weather; if (!w) return 'cloudy'; if (w.key === 'sunny' && !isDayNoTheme()) return 'clear'; if (w.key === 'clear' && isDayNoTheme()) return 'sunny'; return w.key; }
  function isDayNoTheme() { const now = new Date(), s = sun(now); return now >= s.rise && now < s.set; }
  const rnd = (() => { let seed = 11; return () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; })();
  const drops = (n, k) => { let h = ''; for (let i = 0; i < n; i++) { const near = i % 3 === 0; h += '<i class="wx-drop" style="left:' + (rnd() * 100).toFixed(1) + '%;height:' + Math.round(near ? 28 + rnd() * 14 : 14 + rnd() * 10) + 'px;animation-duration:' + (near ? 0.45 + rnd() * 0.2 : 0.75 + rnd() * 0.35).toFixed(2) + 's;animation-delay:-' + (rnd() * 2).toFixed(2) + 's;opacity:' + ((near ? 0.95 : 0.55) * k).toFixed(2) + (near ? ';width:2.5px' : '') + '"></i>'; } return h; };
  const flakes = (n, k) => { let h = ''; for (let i = 0; i < n; i++) { const s = 2 + rnd() * 5; h += '<i class="wx-flake" style="left:' + (rnd() * 100).toFixed(1) + '%;width:' + s.toFixed(1) + 'px;height:' + s.toFixed(1) + 'px;animation-duration:' + (6 + rnd() * 8).toFixed(1) + 's;animation-delay:-' + (rnd() * 12).toFixed(1) + 's;opacity:' + ((0.5 + rnd() * 0.5) * k).toFixed(2) + '"></i>'; } return h; };
  const stars = (n, top) => { let h = ''; for (let i = 0; i < n; i++) h += '<i class="wx-star" style="left:' + (rnd() * 100).toFixed(1) + '%;top:' + (rnd() * top).toFixed(1) + '%;opacity:' + (0.25 + rnd() * 0.7).toFixed(2) + ';animation-delay:-' + (rnd() * 4).toFixed(1) + 's"></i>'; return h; };

  let drawnKey = null;
  function renderScene() {
    const key = wxKey(); if (key === drawnKey) return; drawnKey = key;
    const w = SKY[key], a = AMB[key];
    // Behind the weather: glow, rays or fog that spill past it.
    $('#wx .bleed').innerHTML = '<div style="position:absolute;inset:0;background:' + w.glow + '"></div>' +
      (w.sun ? '<div class="wx-rays" style="left:calc(66.7% - 800px);top:calc(34.7% - 800px)"></div>' : '') +
      (w.fog ? '<div class="wx-fog" style="top:28%;height:30%;animation-duration:40s"></div><div class="wx-fog" style="top:52%;height:30%;animation-duration:56s;animation-delay:-20s"></div>' : '') +
      '<div style="position:absolute;inset:-10%;transform:rotate(' + (w.rot || 0) + 'deg)">' + drops(Math.round((w.drops || 0) * 0.5), 0.5) + flakes(Math.round((w.flakes || 0) * 0.6), 0.6) + '</div>' +
      (w.storm ? '<div style="position:absolute;inset:0;opacity:.6"><div class="wx-flash"></div></div>' : '');
    // The sky itself, feathered into the page.
    $('#wx .sky').style.background = w.sky;
    $('#wx .sky').innerHTML =
      (w.stars ? stars(55, 62) + '<div style="position:absolute;right:166px;top:138px;width:64px;height:64px;border-radius:50%;background:#F4F1E6;box-shadow:0 0 40px 8px rgba(244,241,230,.25)"></div>' : '') +
      (w.sun ? '<div class="wx-rays" style="left:calc(100% - 910px);top:-690px;opacity:.8"></div><div style="position:absolute;right:180px;top:160px;width:80px;height:80px;border-radius:50%;background:#FFF6DC;box-shadow:0 0 60px 24px rgba(255,214,120,.6)"></div>' : '') +
      '<div style="position:absolute;inset:0;opacity:' + w.co + '">' +
      '<div class="wx-cloud" style="left:-15%;top:-10%;width:75%;height:42%;background:' + w.cc + ';animation-duration:44s"></div>' +
      '<div class="wx-cloud" style="left:35%;top:-6%;width:80%;height:38%;background:' + w.cc + ';animation-duration:58s;animation-delay:-20s"></div>' +
      '<div class="wx-cloud" style="left:5%;top:22%;width:60%;height:26%;background:' + w.cc + ';animation-duration:36s;animation-delay:-8s"></div>' +
      '<div class="wx-cloud" style="left:55%;top:26%;width:55%;height:24%;background:' + w.cc + ';animation-duration:50s;animation-delay:-30s"></div></div>' +
      '<div style="position:absolute;inset:-12%;transform:rotate(' + (w.rot || 0) + 'deg)">' + drops(w.drops || 0, 1) + flakes(w.flakes || 0, 1) + '</div>' +
      (w.fog ? '<div class="wx-fog" style="top:30%;height:26%;animation-duration:34s"></div><div class="wx-fog" style="top:55%;height:30%;animation-duration:48s;animation-delay:-12s"></div><div class="wx-fog" style="top:72%;height:26%;animation-duration:60s;animation-delay:-30s"></div>' : '') +
      (w.storm ? '<div class="wx-flash"></div>' : '') +
      '<svg viewBox="0 0 520 120" preserveAspectRatio="none" style="position:absolute;left:0;bottom:60px;width:100%;height:130px" aria-hidden="true"><path d="M0 70C80 40 140 60 210 50C290 38 350 72 430 58C470 52 500 60 520 56V120H0Z" fill="' + w.hf + '"/><path d="M0 92C90 78 170 96 260 86C350 76 430 98 520 84V120H0Z" fill="' + w.hn + '"/></svg>';
    // Across the whole page: drifting fog in every weather, plus stars, sun motes, drizzle or snow.
    let m = '<div style="position:absolute;inset:0;background:' + a.glow + '"></div>';
    if (a.stars) m += stars(a.stars, 48);
    for (let i = 0; i < (a.motes || 0); i++) { const s = 2 + rnd() * 4; m += '<i class="mote" style="left:' + (rnd() * 100).toFixed(1) + '%;top:' + (rnd() * 50).toFixed(1) + '%;width:' + s.toFixed(1) + 'px;height:' + s.toFixed(1) + 'px;opacity:' + (0.3 + rnd() * 0.5).toFixed(2) + ';animation-duration:' + (8 + rnd() * 10).toFixed(1) + 's;animation-delay:-' + (rnd() * 10).toFixed(1) + 's"></i>'; }
    const fogBands = [[-6, 30, 64, 0], [20, 26, 82, -30], [40, 24, 100, -55]].concat(a.thick ? [[6, 34, 56, -12], [50, 26, 74, -40]] : []);
    fogBands.forEach(([top, h, dur, dl]) => { m += '<div class="amb-fog" style="top:' + top + '%;height:' + h + '%;background:var(--fogCol);animation-duration:' + dur + 's;animation-delay:' + dl + 's"></div>'; });
    m += '<div style="position:absolute;inset:-10%;transform:rotate(' + (w.rot || 0) + 'deg)">' + drops(a.drops || 0, 0.32) + flakes(a.flakes || 0, 0.55) + '</div>';
    if (w.storm) m += '<div style="position:absolute;inset:0;opacity:.3"><div class="wx-flash"></div></div>';
    $('#amb').innerHTML = m;
    root.style.setProperty('--fogCol', a.fog);
  }
  const deg = (c) => (c == null ? '–' : Math.round(C.units === 'F' ? c * 9 / 5 + 32 : c) + '°');
  const fmtT = (d) => { const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return C.clock24 ? String(h).padStart(2, '0') + ':' + m : (h % 12 || 12) + ':' + m + (h >= 12 ? ' pm' : ' am'); };
  function renderWeatherText() {
    const w = S.weather, now = new Date(), s = sun(now);
    if (S.day && C.theme === 'sun') { /* light: next is sunset */ }
    const up = now >= s.rise && now < s.set;
    const sunTxt = up ? 'Sunset ' + fmtT(s.set) : 'Sunrise ' + fmtT(now < s.rise ? s.rise : (w && w.sunriseNext ? new Date(w.sunriseNext) : new Date(s.rise.getTime() + 864e5)));
    if (!w) { $('#temp').textContent = '–'; $('#cond').textContent = 'Weather is loading'; $('#hilo').textContent = sunTxt; $('#hours').innerHTML = ''; return; }
    $('#temp').textContent = deg(w.c);
    $('#cond').textContent = w.cond || '';
    $('#hilo').textContent = 'H ' + deg(w.hi) + '  ·  L ' + deg(w.lo) + '  ·  ' + sunTxt;
    $('#hours').innerHTML = (w.hours || []).map((h) => '<div><span class="t">' + (C.clock24 ? String(h.h).padStart(2, '0') + ':00' : (h.h % 12 || 12) + ' ' + (h.h >= 12 ? 'PM' : 'AM')) + '</span><span class="d">' + deg(h.c) + '</span><span class="p">' + (h.pop ? h.pop + '%' : '–') + '</span></div>').join('');
    renderScene();
  }
  async function refreshWeather() {
    try {
      const w = await Weather.fetchWeather(C);
      S.weather = w; store.set('weather', w);
    } catch (e) {
      if (!S.weather) $('#cond').textContent = 'Weather unavailable';
    }
    lastMin = -1; tickClock(); renderScene();
  }

  // ---------------------------------------------------------------- photos and videos
  const SAMPLES = [
    'radial-gradient(circle at 70% 58%,#FFE2B0 0 2.4%,rgba(255,196,128,.55) 5%,rgba(255,170,110,0) 24%),linear-gradient(180deg,#1E1A2C 0%,#55384C 36%,#B86A52 58%,#E5A26C 65%,#2A2230 65.6%,#17141C 82%,#0E0C11 100%)',
    'radial-gradient(60% 30% at 40% 60%,rgba(220,230,225,.35),rgba(220,230,225,0)),linear-gradient(168deg,rgba(0,0,0,0) 54%,#16261F 54.3%,#0C1512 100%),linear-gradient(196deg,rgba(0,0,0,0) 48%,#2A4236 48.3%,#15231D 100%),linear-gradient(180deg,#9FB8B4 0%,#6E8E86 45%,#40594F 100%)',
    'radial-gradient(circle at 22% 70%,rgba(255,196,120,.55) 0 .8%,rgba(255,196,120,0) 3%),radial-gradient(circle at 63% 68%,rgba(255,170,140,.45) 0 .7%,rgba(255,170,140,0) 2.8%),linear-gradient(180deg,#0B1020 0%,#1E2240 46%,#4A3350 64%,#1B1420 64.6%,#0D0A10 100%)'
  ];
  const isVid = (u) => /\.(mp4|m4v|webm|mov)(\?|$)/i.test(u);
  const capOf = (u) => decodeURIComponent(u.split('/').pop().replace(/\.[^.]+$/, '')).replace(/[_-]+/g, ' ').replace(/^\d+\s*/, '');
  const items = (window.HOME_PHOTOS || []).concat(C.photos || []).map((u) => ({ url: u, video: isVid(u), cap: capOf(u) }));
  const slides = items.length ? items : SAMPLES.map((bg, i) => ({ sample: bg, cap: i === 0 ? 'Add your photos to the photos folder' : 'Sample ' + (i + 1) }));
  let slideT, loops = 0;
  function buildSlides() {
    const f = $('#photos .frame');
    f.innerHTML = slides.map((s, i) => s.sample ? '<div class="slide sample" data-i="' + i + '" style="background:' + s.sample + '"></div>'
      : s.video ? '<video class="slide" data-i="' + i + '" muted playsinline preload="metadata" src="' + esc(s.url) + '"></video>'
        : '<img class="slide" data-i="' + i + '" alt="" decoding="async" src="' + esc(s.url) + '">').join('');
    $('#dots').innerHTML = slides.length > 1 ? slides.map(() => '<i></i>').join('') : '';
    $('#album').textContent = C.albumName || 'Photos';
    $$('video.slide', f).forEach((v) => v.addEventListener('ended', () => onVideoEnded(v)));
    showSlide(0);
  }
  function current() { return slides[S.slide]; }
  function showSlide(i) {
    clearTimeout(slideT);
    const prev = $('#photos .slide.on'); if (prev) { prev.classList.remove('on'); if (prev.tagName === 'VIDEO') { prev.pause(); prev.muted = true; } }
    S.slide = i; S.vidSound = false; loops = 0;
    const el = $('#photos .slide[data-i="' + i + '"]'); if (el) el.classList.add('on');
    $$('#dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    $('#slideCap').textContent = current().cap || '';
    const s = current();
    if (s.video && el) { el.currentTime = 0; el.muted = true; const p = el.play(); if (p && p.catch) p.catch(() => scheduleNext(4000)); scheduleNext(65000); }
    else scheduleNext((C.photoSeconds || 6.5) * 1000);
    renderPhotoChip();
  }
  function scheduleNext(ms) { clearTimeout(slideT); slideT = setTimeout(nextSlide, ms); }
  function nextSlide() {
    if (slides.length < 2) return;
    // A video stays while it's selected.
    if (S.photoFocus && current().video) { scheduleNext(1000); return; }
    showSlide((S.slide + 1) % slides.length);
  }
  // Short videos loop a few times before moving on; long ones play once (up to a minute).
  function onVideoEnded(v) {
    if (+v.dataset.i !== S.slide) return;
    loops++;
    const want = v.duration && v.duration < 20 ? 3 : 1;
    if (loops < want || (S.photoFocus && S.vidSound) || slides.length < 2) { v.currentTime = 0; v.play(); } else nextSlide();
  }
  function renderPhotoChip() {
    const chip = $('#vidChip'), s = current();
    chip.classList.toggle('show', !!s.video);
    chip.innerHTML = svg('speaker', 20) + (S.vidSound ? 'Sound on' : S.photoFocus ? 'OK for sound' : 'Muted');
    $('#photoBtn').setAttribute('aria-label', s.video ? 'Video: ' + s.cap + (S.vidSound ? ', sound on' : ', muted. Press OK for sound') : 'Photo: ' + s.cap + '. Press OK for the next one');
  }
  function photoOk() {
    const s = current(), el = $('#photos .slide.on');
    if (s.video && el) { S.vidSound = !S.vidSound; el.muted = !S.vidSound; sfx(S.vidSound ? 'on' : 'off'); renderPhotoChip(); }
    else { sfx('tap'); showSlide((S.slide + 1) % slides.length); }
  }

  // ---------------------------------------------------------------- apps
  const apps = (C.apps || []).slice(0, 27).map((a) => Object.assign({}, a, { id: (a.ids || [])[0], icon: null }));
  function deep(c) { const k = hx(c).map((v) => Math.round(v * 0.72)); return '#' + k.map((v) => v.toString(16).padStart(2, '0')).join(''); }
  function glyphMask(name) {
    const body = (window.GLYPHS[name] || window.GLYPHS.app).replace(/currentColor/g, '#000');
    const s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
    const u = 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
    return '-webkit-mask-image:' + u + ';mask-image:' + u;
  }
  function renderApps() {
    $('#apps').innerHTML = apps.map((a, i) => {
      const real = C.iconStyle === 'real' && a.icon;
      return '<button class="nav app' + (a.missing ? ' missing' : '') + '" data-app="' + i + '" aria-label="' + esc(a.name) + '" style="background:linear-gradient(170deg,' + a.color + ' 0%,' + deep(a.color) + ' 100%)">' +
        (real ? '<img alt="" src="' + esc(a.icon) + '">' : '<span class="g" style=\'' + glyphMask(a.glyph) + '\'></span>') + '</button>';
    }).join('');
  }
  async function matchInstalledApps() {
    let list = [];
    try { list = await TV.listApps(); } catch (e) { return; }
    if (!list.length) return;
    apps.forEach((a) => {
      const byId = list.find((x) => (a.ids || []).indexOf(x.id) >= 0);
      const m = (a.match || a.name).toLowerCase();
      const byName = list.find((x) => (x.title || '').toLowerCase() === m) || list.find((x) => (x.title || '').toLowerCase().indexOf(m) >= 0);
      const hit = byId || byName;
      if (hit) { a.id = hit.id; a.icon = hit.icon; a.missing = false; } else a.missing = true;
    });
    renderApps(); focusIndex(S.focusIdx, true);
  }
  async function openApp(i) {
    const a = apps[i], el = $('[data-app="' + i + '"]');
    sfx('select'); if (el) { el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 170); }
    for (const id of [a.id].concat(a.ids || []).filter((x, k, arr) => x && arr.indexOf(x) === k)) {
      try { await TV.launch(id); if (TV.demo) toast('Would open ' + a.name + ' (demo mode)'); return; } catch (e) { /* try the next ID */ }
    }
    sfx('error'); toast("Couldn't open " + a.name + '. Check its app ID in js/config.js.');
  }

  // ---------------------------------------------------------------- bottom bar
  const inputs = (C.inputs || []).map((p) => Object.assign({ connected: null }, p));
  let curInput = store.get('input', null);
  function renderBar() {
    $('#inputs').innerHTML = inputs.map((p, i) => {
      const port = !!p.hdmi, sig = p.connected;
      return '<button class="nav pill' + (port && sig === false ? ' nosig' : '') + (curInput === p.name ? ' cur' : '') + '" data-input="' + i + '" aria-label="' + esc(p.name + (port ? ', HDMI ' + p.hdmi + (sig === false ? ', no signal' : '') : '')) + '">' +
        (p.live ? svg('tv') : '<span class="dot' + (sig ? ' live' : '') + '"></span>') + esc(p.name) + (port ? '<span class="n">' + p.hdmi + '</span>' : '') + '</button>';
    }).join('') + '<span class="sep" aria-hidden="true"></span><button class="nav pill accent" data-id="cast" aria-label="Cast from your phone">' + svg('cast') + 'Cast<span class="n">ready</span></button>';
    const outName = { tv_speaker: 'TV speakers', external_arc: 'Soundbar', external_optical: 'Optical', bt_soundbar: 'Bluetooth', headphone: 'Headphones', tv_external_speaker: 'TV + soundbar' }[S.output] || 'Sound';
    $('#soundBtn').innerHTML = svg('speaker') + esc(outName) + (S.volume != null ? '<span class="n">' + S.volume + '</span>' : '');
    $('#soundBtn').setAttribute('aria-label', 'Sound: ' + outName + (S.volume != null ? ', volume ' + S.volume : ''));
    const picName = (PICS.find((p) => p[1] === S.picture) || ['Picture'])[0];
    $('#picBtn').innerHTML = svg('picture') + esc(S.canPicture ? picName : 'Picture');
    $('#setBtn').innerHTML = svg('settings', 28);
  }
  async function pickInput(i) {
    const p = inputs[i]; sfx('input'); curInput = p.name; store.set('input', p.name); renderBar(); focusSel('[data-input="' + i + '"]');
    try { if (p.live) await TV.liveTv(); else await TV.switchInput(p.hdmi); if (TV.demo) toast('Would switch to ' + p.name + ' (demo mode)'); }
    catch (e) { sfx('error'); toast("Couldn't switch to " + p.name); }
  }
  async function readInputs() {
    try {
      const list = await TV.listInputs();
      inputs.forEach((p) => { if (!p.hdmi) return; const d = list.find((x) => x.id === 'HDMI_' + p.hdmi); if (d) p.connected = !!d.connected; });
      renderBar();
    } catch (e) { /* no input list: dots stay neutral */ }
  }

  // ---------------------------------------------------------------- sound and picture
  const OUTS = [['TV speakers', 'tv_speaker'], ['Soundbar', 'external_arc'], ['Bluetooth', 'bt_soundbar']];
  const PICS = [['Filmmaker', 'filmMaker'], ['Cinema', 'cinema'], ['Standard', 'normal'], ['Vivid', 'vivid'], ['Game', 'game']];
  async function readSound() {
    try { const v = await TV.getVolume(); S.volume = v.volume; S.canVolume = v.volume != null; if (v.output) S.output = v.output; } catch (e) { S.canVolume = false; }
    try { const o = await TV.getSoundOutput(); if (o) { S.output = o; S.canOutput = true; } } catch (e) { S.canOutput = false; }
    try { const p = await TV.getPictureMode(); if (p) { S.picture = p; S.canPicture = true; } } catch (e) { S.canPicture = false; }
    renderBar(); if (S.layer === 'panel') renderPanel();
  }
  let volT;
  function setVolume(v) {
    v = Math.max(0, Math.min(100, v)); S.volume = v; sfx('vol', v); renderBar(); renderPanelVolume();
    clearTimeout(volT); volT = setTimeout(() => TV.setVolume(v).catch(() => { toast('Use the volume buttons on your remote'); }), 120);
  }
  function renderPanelVolume() { const f = $('#panel .fill'), n = $('#panel .vol .num'); if (f) f.style.width = (S.volume || 0) + '%'; if (n) n.textContent = S.volume == null ? '–' : S.volume; }

  // ---------------------------------------------------------------- quick settings panel and cast sheet
  function renderPanel() {
    const ha = C.homeAssistant || {};
    const scenes = ha.url && (ha.scenes || []).length ? ha.scenes : [];
    $('#panel').innerHTML =
      '<div class="head"><span class="serif">Quick settings</span><span class="hint">Back to close</span></div>' +
      '<div class="group" data-group="sound"><span class="label">SOUND</span>' +
      (S.canOutput || TV.demo ? '<div class="segs">' + OUTS.map(([n, v]) => '<button class="nav seg' + (S.output === v ? ' sel' : '') + '" aria-pressed="' + (S.output === v) + '" data-out="' + v + '">' + n + '</button>').join('') + '</div>' : '') +
      (S.canVolume || TV.demo ? '<div class="vol"><button class="nav step" data-vol="-2" aria-label="Volume down">−</button><span class="track"><span class="fill"></span></span><span class="num"></span><button class="nav step" data-vol="2" aria-label="Volume up">+</button></div>'
        : '<span class="note">This TV doesn’t let the home screen change the volume yet. Use your remote’s volume buttons, or allow the connection prompt when it appears.</span>') +
      '</div>' +
      '<div class="group" data-group="picture"><span class="label">PICTURE</span>' +
      (S.canPicture || TV.demo ? '<div class="segs">' + PICS.map(([n, v]) => '<button class="nav seg' + (S.picture === v ? ' sel' : '') + '" aria-pressed="' + (S.picture === v) + '" data-pic="' + v + '">' + n + '</button>').join('') + '</div>'
        : '<button class="nav btn" data-settings="picture">Open picture settings</button><span class="note">Changing picture mode from here needs a rooted TV (see README).</span>') +
      '</div>' +
      (scenes.length ? '<div class="group"><span class="label">HOME SCENES</span><div class="scenes">' + scenes.map((s, i) => '<button class="nav scene" data-scene="' + i + '"><b>' + esc(s.name) + '</b><span>' + esc(s.detail || '') + '</span></button>').join('') + '</div></div>' : '') +
      '<div class="group">' +
      '<button class="nav toggle" role="switch" data-toggle="sounds" aria-checked="' + S.sounds + '"><span class="tt"><b>Interface sounds</b><span>Soft clicks and chimes</span></span><span class="sw"><i></i></span></button>' +
      '<button class="nav toggle" role="switch" data-toggle="autoAmbient" aria-checked="' + S.autoAmbient + '"><span class="tt"><b>Ambient when idle</b><span>After ' + (C.ambientAfter || 5) + ' minutes</span></span><span class="sw"><i></i></span></button>' +
      '<button class="nav btn" data-settings="">All TV settings</button>' +
      '</div>';
    renderPanelVolume();
  }
  function renderCast() {
    $('#cast').innerHTML =
      '<div style="display:flex;align-items:center;gap:20px"><span style="width:72px;height:72px;border-radius:36px;display:grid;place-items:center;background:var(--tileOn);color:var(--accent)">' + svg('cast', 34) + '</span>' +
      '<span style="display:flex;flex-direction:column;gap:4px"><h2 class="serif">Ready to cast</h2><span style="font-size:19px;color:var(--muted)">Phones on this Wi-Fi can find this TV</span></span></div>' +
      '<p>In YouTube, Spotify or Netflix, tap the Cast button and pick this TV. To mirror your whole phone screen, open Screen Share here and use Screen Mirroring on your phone.</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:12px"><button class="nav btn" data-screenshare>Screen Share</button><button class="nav btn solid" data-close>Done</button></div>';
  }
  function openLayer(name, from, group) {
    wake(); sfx('open'); S.layer = name; S.from = from;
    if (name === 'panel') { renderPanel(); $('#panel').classList.add('open'); $('#cast').classList.remove('open'); readSound(); }
    else { renderCast(); $('#cast').classList.add('open'); $('#panel').classList.remove('open'); }
    root.classList.add('layer');
    setTimeout(() => {
      const scope = name === 'panel' ? $('#panel') : $('#cast');
      const el = (group && $('[data-group="' + group + '"] .sel, [data-group="' + group + '"] .nav', scope)) || $('.nav', scope);
      if (el) setFocus(el, false);
    }, 60);
  }
  function closeLayer() {
    if (!S.layer) return false;
    sfx('close'); $('#panel').classList.remove('open'); $('#cast').classList.remove('open'); root.classList.remove('layer');
    S.layer = null; focusSel('[data-id="' + (S.from || 'settings') + '"]'); return true;
  }

  // ---------------------------------------------------------------- focus and the remote
  let focused = null;
  function scopeEls() {
    const scope = S.layer === 'panel' ? $('#panel') : S.layer === 'cast' ? $('#cast') : $('#page');
    return $$('.nav', scope).filter((el) => el.offsetParent !== null);
  }
  function setFocus(el, withSound) {
    if (!el) return;
    if (focused) focused.classList.remove('on');
    focused = el; el.classList.add('on'); el.focus({ preventScroll: true });
    const ai = el.dataset.app;
    if (ai !== undefined) { S.focusIdx = +ai; if (withSound) sfx('move', +ai); } else if (withSound) sfx('nav');
    // A third row of apps scrolls into view.
    $('#page').style.transform = ai !== undefined && +ai >= 18 ? 'translateY(-194px)' : '';
    const ph = el.dataset.id === 'photos';
    if (ph !== S.photoFocus) { S.photoFocus = ph; renderPhotoChip(); }
  }
  function focusIndex(i, quiet) { const el = $('[data-app="' + i + '"]') || $('.app'); if (el) setFocus(el, !quiet); }
  function focusSel(sel) { setTimeout(() => { const el = $(sel); if (el) setFocus(el, false); }, 60); }
  function move(dx, dy) {
    const els = scopeEls();
    if (!focused || els.indexOf(focused) < 0) { focusIndex(S.focusIdx, true); return; }
    const r0 = focused.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bs = Infinity;
    for (const el of els) {
      if (el === focused) continue;
      const r = el.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
      const along = ex * dx + ey * dy; if (along <= 4) continue;
      const score = along + Math.abs(ex * dy + ey * dx) * 2.4;
      if (score < bs) { bs = score; best = el; }
    }
    if (best) setFocus(best, true); else sfx('bump');
  }
  function activate(el) {
    if (!el) return;
    wake();
    if (el.dataset.app !== undefined) return openApp(+el.dataset.app);
    if (el.dataset.input !== undefined) return pickInput(+el.dataset.input);
    if (el.dataset.out) { sfx('tap'); S.output = el.dataset.out; renderPanel(); focusSel('[data-out="' + S.output + '"]'); renderBar(); TV.setSoundOutput(S.output).catch(() => toast("Couldn't change the sound output")); return; }
    if (el.dataset.pic) { sfx('tap'); S.picture = el.dataset.pic; store.set('picture', S.picture); renderPanel(); focusSel('[data-pic="' + S.picture + '"]'); renderBar(); TV.setPictureMode(S.picture).catch(() => toast("Couldn't change the picture mode")); return; }
    if (el.dataset.vol) return setVolume((S.volume || 0) + +el.dataset.vol);
    if (el.dataset.scene !== undefined) return runScene(+el.dataset.scene);
    if (el.dataset.toggle) {
      const k = el.dataset.toggle; S[k] = !S[k]; store.set(k, S[k]);
      if (k === 'sounds') { Sound.setLevel(S.sounds ? (C.soundVolume || 0) / 100 : 0); if (S.sounds) sfx('on'); }
      else sfx(S[k] ? 'on' : 'off');
      el.setAttribute('aria-checked', String(S[k])); return;
    }
    if (el.dataset.settings !== undefined) { sfx('select'); closeLayer(); TV.openSettings(el.dataset.settings || null).catch(() => toast("Couldn't open the TV's settings")); return; }
    if (el.dataset.screenshare !== undefined) { sfx('select'); closeLayer(); TV.openScreenShare().catch(() => toast("Couldn't open Screen Share")); return; }
    if (el.dataset.close !== undefined) return closeLayer();
    const id = el.dataset.id;
    if (id === 'photos') return photoOk();
    if (id === 'cast') return openLayer('cast', 'cast');
    if (id === 'sound') return openLayer('panel', 'sound', 'sound');
    if (id === 'picture') return openLayer('panel', 'picture', 'picture');
    if (id === 'settings') return openLayer('panel', 'settings');
  }
  async function runScene(i) {
    const ha = C.homeAssistant, s = ha.scenes[i]; sfx('scene');
    try {
      const r = await fetch(ha.url.replace(/\/$/, '') + '/api/services/scene/turn_on', { method: 'POST', headers: { Authorization: 'Bearer ' + ha.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ entity_id: s.entity }) });
      if (!r.ok) throw new Error(r.status); toast(s.name);
    } catch (e) { sfx('error'); toast("Couldn't reach Home Assistant"); }
  }

  // Remote keys: arrows, OK (13), Back (461 on webOS; Escape/Backspace in a browser).
  document.addEventListener('keydown', (e) => {
    const k = e.keyCode;
    S.lastInput = Date.now();
    if (k === 461 || k === 27 || k === 8) { e.preventDefault(); if (S.idle) return wake(); if (!closeLayer() && S.photoFocus && S.vidSound) photoOk(); return; }
    if (S.idle) { e.preventDefault(); wake(); return; }
    const dir = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }[k];
    if (dir) { e.preventDefault(); move(dir[0], dir[1]); return; }
    if (k === 13) { e.preventDefault(); activate(focused); }
  });
  // The Magic Remote pointer: hovering focuses, clicking activates.
  root.addEventListener('mouseover', (e) => { const el = e.target.closest('.nav'); if (el && el !== focused && scopeEls().indexOf(el) >= 0) setFocus(el, true); });
  root.addEventListener('click', (e) => {
    S.lastInput = Date.now();
    if (S.idle) return wake();
    if (e.target.id === 'scrim') return closeLayer();
    const el = e.target.closest('.nav'); if (el) activate(el);
  });
  document.addEventListener('mousemove', () => { S.lastInput = Date.now(); root.classList.add('pointer'); });

  // ---------------------------------------------------------------- ambient mode when idle
  function wake() { S.lastInput = Date.now(); if (!S.idle) return false; S.idle = false; root.classList.remove('ambient'); sfx('wake'); return true; }
  setInterval(() => {
    const mins = C.ambientAfter || 0;
    if (!S.idle && !S.layer && S.autoAmbient && mins > 0 && Date.now() - S.lastInput > mins * 60000) { S.idle = true; root.classList.add('ambient'); sfx('sleep'); }
  }, 5000);

  // Coming back to the home screen from another app: refresh what may have changed.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { const v = $('#photos video.on'); if (v) v.pause(); return; }
    lastMin = -1; tickClock(); readSound(); readInputs(); showSlide(S.slide);
    if (!S.weather || Date.now() - S.weather.at > 15 * 60000) refreshWeather();
  });
  document.addEventListener('webOSRelaunch', () => { wake(); closeLayer(); });

  // ---------------------------------------------------------------- start
  S.lastInput = Date.now();
  renderApps(); renderBar(); buildSlides();
  tickClock(); renderScene();
  setInterval(tickClock, 1000);
  refreshWeather(); setInterval(refreshWeather, 15 * 60000);
  focusIndex(0, true);
  matchInstalledApps(); readInputs(); readSound();
  // Ask for the remote-control connection once, a few seconds in, so the TV can show its Allow prompt.
  setTimeout(() => { if (!TV.demo) TV.pairRemoteSocket().then(() => { readSound(); readInputs(); matchInstalledApps(); }); }, 4000);
  if (TV.demo) setTimeout(() => toast('Demo mode: running in a browser, so apps and inputs only pretend'), 800);
  window.HOME = { S, toast, openLayer, closeLayer, setFocus, refreshWeather };
})();
