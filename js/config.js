// Your settings. Edit this file, then rebuild the app with tools/build.sh (see README.md).
window.HOME_CONFIG = {
  // Where you live, for the weather, sunrise and sunset.
  // Leave lat/lon as null to look the location up from your internet connection instead.
  location: { name: '', lat: null, lon: null },
  units: 'C',             // 'C' or 'F'
  clock24: false,          // true for a 24-hour clock

  // Light from sunrise to sunset, dark after. 'sun', 'day' or 'night'.
  theme: 'sun',

  // Interface sounds, 0 to 100. 0 turns them off.
  soundVolume: 60,

  // Minutes without a button press before the screen goes into ambient mode. 0 turns it off.
  ambientAfter: 5,

  // App icons: 'glyph' draws the line icons from the design; 'real' uses each app's own icon
  // (only when the TV lets this app list your installed apps).
  iconStyle: 'glyph',

  // Your apps, in order. Up to 27 (three rows of nine).
  // `ids` are the webOS app IDs to try, first match wins. `match` finds the app by its name when the TV
  // lets this app list installed apps, so a wrong ID usually still works.
  apps: [
    { name: 'YouTube',      glyph: 'youtube',    color: '#FF7A59', ids: ['youtube.leanback.v4'],           match: 'youtube' },
    { name: 'Spotify',      glyph: 'spotify',    color: '#4CC38A', ids: ['spotify-beehive'],               match: 'spotify' },
    { name: 'Netflix',      glyph: 'netflix',    color: '#F2555A', ids: ['netflix'],                       match: 'netflix' },
    { name: 'Plex',         glyph: 'plex',       color: '#F5B544', ids: ['cdp-30'],                        match: 'plex' },
    { name: 'Prime Video',  glyph: 'prime',      color: '#4FA3FF', ids: ['amazon'],                        match: 'prime video' },
    { name: 'Disney+',      glyph: 'disney',     color: '#7C8CFF', ids: ['com.disney.disneyplus-prod'],    match: 'disney' },
    { name: 'Max',          glyph: 'max',        color: '#9B87FF', ids: ['com.hbo.hbomax'],                match: 'max' },
    { name: 'Apple TV',     glyph: 'appletv',    color: '#C7C7CC', ids: ['com.apple.appletv'],             match: 'apple tv' },
    { name: 'Hulu',         glyph: 'hulu',       color: '#3DDC84', ids: ['hulu'],                          match: 'hulu' },
    { name: 'Peacock',      glyph: 'peacock',    color: '#F472B6', ids: ['com.peacocktv.peacocktvapp'],    match: 'peacock' },
    { name: 'Paramount+',   glyph: 'paramount',  color: '#4F8BFF', ids: ['com.cbs-all-access.webapp.prod'], match: 'paramount' },
    { name: 'Twitch',       glyph: 'twitch',     color: '#A78BFA', ids: ['twitch'],                        match: 'twitch' },
    { name: 'Crunchyroll',  glyph: 'crunchyroll', color: '#FB923C', ids: ['crunchyroll'],                  match: 'crunchyroll' },
    { name: 'Pluto TV',     glyph: 'pluto',      color: '#FACC15', ids: ['com.pluto.plutotv'],             match: 'pluto' },
    { name: 'Tubi',         glyph: 'tubi',       color: '#FB7185', ids: ['com.tubitv.tubi'],               match: 'tubi' },
    { name: 'ESPN',         glyph: 'espn',       color: '#EF4444', ids: ['com.espn.espnapp'],              match: 'espn' },
    { name: 'Steam Link',   glyph: 'steam',      color: '#60A5FA', ids: ['com.valvesoftware.steamlink'],   match: 'steam link' },
    { name: 'Web Browser',  glyph: 'browser',    color: '#3DD6D0', ids: ['com.webos.app.browser'],         match: 'web browser' }
  ],

  // Inputs in the bottom bar. `hdmi` is the port number. The TV's own names for them are used when it shares them.
  inputs: [
    { name: 'Live TV', live: true },
    { name: 'PS5', hdmi: 1 },
    { name: 'Apple TV', hdmi: 2 },
    { name: 'Switch', hdmi: 3 },
    { name: 'PC', hdmi: 4 }
  ],

  // Photos and videos for the slideshow. Files in the app's photos/ folder are added by tools/build.sh.
  // You can also list web addresses here, for example a photo frame service that gives direct links.
  photos: [],
  photoSeconds: 6.5,      // how long each photo stays
  albumName: 'Family album',

  // Optional: Home Assistant scenes for the quick settings panel. Leave url empty to hide them.
  homeAssistant: {
    url: '',               // e.g. 'http://homeassistant.local:8123'
    token: '',             // a long-lived access token from your Home Assistant profile
    scenes: [
      // { name: 'Movie night', detail: 'Lights 10%, warm', entity: 'scene.movie_night' }
    ]
  },

  // Advanced: how the app talks to the TV. 'auto' tries everything it can.
  control: 'auto'
};
