// Live weather, sunrise and sunset from Open-Meteo (free, no account or key).
(function () {
  const CODES = {
    0: ['Clear', 'clear'], 1: ['Mostly clear', 'clear'], 2: ['Partly cloudy', 'cloudy'], 3: ['Overcast', 'cloudy'],
    45: ['Fog', 'fog'], 48: ['Freezing fog', 'fog'],
    51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'], 56: ['Freezing drizzle', 'rain'], 57: ['Freezing drizzle', 'rain'],
    61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
    71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
    80: ['Rain showers', 'rain'], 81: ['Rain showers', 'rain'], 82: ['Heavy showers', 'rain'], 85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'],
    95: ['Thunderstorms', 'storm'], 96: ['Thunderstorms', 'storm'], 99: ['Thunderstorms', 'storm']
  };

  async function locate(cfg) {
    const l = cfg.location || {};
    if (l.lat != null && l.lon != null) return l;
    const saved = JSON.parse(localStorage.getItem('home-location') || 'null');
    if (saved && Date.now() - saved.at < 7 * 864e5) return saved;
    // No location set: ask a free IP lookup roughly where this internet connection is.
    const r = await fetch('https://ipapi.co/json/');
    const j = await r.json();
    const loc = { name: j.city || '', lat: j.latitude, lon: j.longitude, at: Date.now() };
    localStorage.setItem('home-location', JSON.stringify(loc));
    return loc;
  }

  // Returns { key, cond, c, hi, lo, hours:[{h, c, pop}], sunrise: Date, sunset: Date, code } in °C.
  async function fetchWeather(cfg) {
    const loc = await locate(cfg);
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon +
      '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,precipitation_probability' +
      '&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=2';
    const r = await fetch(u);
    if (!r.ok) throw new Error('weather ' + r.status);
    const j = await r.json();
    const code = j.current.weather_code;
    const [cond, base] = CODES[code] || ['', 'cloudy'];
    const isDay = j.current.is_day === 1;
    const key = base === 'clear' ? (isDay ? 'sunny' : 'clear') : base;
    // The API gives local times without a zone; read them as the TV's local time.
    const local = (s) => { const [d, t] = s.split('T'); const [Y, M, D] = d.split('-').map(Number); const [h, m] = t.split(':').map(Number); return new Date(Y, M - 1, D, h, m); };
    const now = new Date();
    const times = j.hourly.time.map(local);
    let i0 = times.findIndex((t) => t > now); if (i0 < 0) i0 = 0;
    const hours = [];
    for (let i = i0; i < i0 + 5 && i < times.length; i++) hours.push({ h: times[i].getHours(), c: j.hourly.temperature_2m[i], pop: j.hourly.precipitation_probability[i] });
    const sunrises = j.daily.sunrise.map(local), sunsets = j.daily.sunset.map(local);
    return {
      key, cond: cond || (key === 'sunny' ? 'Sunny' : ''), code, c: j.current.temperature_2m,
      hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], hours,
      sunrise: sunrises[0], sunset: sunsets[0], sunriseNext: sunrises[1], place: loc.name, at: Date.now()
    };
  }

  // Sunrise and sunset worked out from the date and latitude, for when the weather service can't be reached.
  function sunTimes(lat, d) {
    const doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    const decl = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)) * Math.PI / 180;
    const cosW = Math.max(-1, Math.min(1, -Math.tan(lat * Math.PI / 180) * Math.tan(decl)));
    const half = Math.acos(cosW) * 12 / Math.PI;
    const jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    const noon = 12.2 + (d.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0);
    const at = (h) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setMinutes(Math.round(h * 60)); return x; };
    return { sunrise: at(noon - half), sunset: at(noon + half) };
  }

  window.Weather = { fetchWeather, sunTimes };
})();
