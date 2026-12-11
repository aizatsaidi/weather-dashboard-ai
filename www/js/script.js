/* =========================================================
   Weather Dashboard AI — main app logic (plain JavaScript)

   Part 1  Weather search (OpenWeatherMap Current + 5-day forecast)
   Part 2  Current weather display
   Part 3  Five-day forecast chart        (coming next)
   Part 4  AI weather assistant           (coming next)
   ========================================================= */

/* ---------- Settings ---------- */
const OWM_BASE = 'https://api.openweathermap.org/data/2.5';
const UNITS = (typeof CONFIG !== 'undefined' && CONFIG.UNITS) || 'metric';
const UNIT_LABELS = { temp: '°C', wind: 'm/s', pressure: 'hPa', visibility: 'km', rain: 'mm' };
const REQUEST_TIMEOUT_MS = 15000;

/* ---------- App state ----------
   The latest successful search is kept here. The forecast chart (Part 3)
   and the AI assistant (Part 4) will both read from this object, so they
   always use the most recently searched location. */
const appState = {
  location: null,     // { name, country, lat, lon }
  current: null,      // raw JSON from the Current Weather API
  forecast: null,     // raw JSON from the 5 Day / 3 Hour Forecast API
  timezoneOffset: 0,  // seconds from UTC for the searched location
  units: UNITS,
  retrievedAt: null   // when the data was fetched (Date)
};

let isLoading = false;

/* ---------- Grab page elements by ID ---------- */
const $ = (id) => document.getElementById(id);
const cityInput = $('cityInput');
const searchBtn = $('searchBtn');
const tabBar = $('tabBar');

/* =========================================================
   1. EVENT LISTENERS
   ========================================================= */
searchBtn.addEventListener('click', () => handleSearch());

// Pressing Enter / Search on the phone keyboard also searches
cityInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') handleSearch();
});

// Quick-search chips on the welcome screen
document.querySelectorAll('.quick-city').forEach((chip) => {
  chip.addEventListener('click', () => {
    cityInput.value = chip.dataset.city;
    handleSearch();
  });
});

// Bottom tab bar navigation
tabBar.addEventListener('ionTabButtonClick', (event) => {
  showTab(event.detail.tab);
});

function showTab(tabName) {
  tabBar.selectedTab = tabName;
  document.querySelectorAll('.tab-view').forEach((view) => view.classList.add('hidden'));
  $('view-' + tabName).classList.remove('hidden');
  $('mainContent').scrollToTop(200);
}

/* =========================================================
   2. SEARCH: fetch current weather + forecast for one place
   ========================================================= */
async function handleSearch() {
  if (isLoading) return;

  const place = (cityInput.value || '').trim();
  if (!place) {
    showToast('Please type a town or city name first.', 'warning');
    cityInput.setFocus();
    return;
  }

  if (!hasApiKey()) {
    showError('API key missing',
      'Copy www/js/config.example.js to www/js/config.js and paste your OpenWeatherMap API key.');
    return;
  }

  isLoading = true;
  searchBtn.disabled = true;
  hideKeyboard();
  const loader = await showLoading(`Fetching weather for ${place}…`);

  try {
    // Step 1: current weather, searched by place name
    const current = await fetchJson(
      `${OWM_BASE}/weather?q=${encodeURIComponent(place)}&units=${UNITS}&appid=${CONFIG.OWM_API_KEY}`
    );

    // Step 2: forecast for exactly the same place, using the coordinates
    // returned in step 1 (so both results always match)
    const { lat, lon } = current.coord;
    const forecast = await fetchJson(
      `${OWM_BASE}/forecast?lat=${lat}&lon=${lon}&units=${UNITS}&appid=${CONFIG.OWM_API_KEY}`
    );

    // Save the new data (replaces the previous location's data)
    appState.location = { name: current.name, country: current.sys.country, lat, lon };
    appState.current = current;
    appState.forecast = forecast;
    appState.timezoneOffset = current.timezone;
    appState.retrievedAt = new Date();

    hideError();
    renderCurrentWeather();
    renderForecastPlaceholder();
    showToast(`Weather updated for ${formatPlace(current)}`, 'success');
  } catch (error) {
    // Keep showing the previous result (if any) so the app stays usable
    showError(error.title || 'Could not get the weather', error.message);
    showToast(error.title || 'Request failed', 'danger');
  } finally {
    isLoading = false;
    searchBtn.disabled = false;
    loader.dismiss();
  }
}

/* Send a GET request with fetch(), check the status, return the JSON.
   Throws an error with a friendly title and message when something fails. */
async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (networkError) {
    throw friendlyError('No connection',
      'Could not reach the weather service. Check your internet connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw friendlyError('Location not found',
        `We couldn't find "${cityInput.value.trim()}". Check the spelling, or add the country, e.g. "Jitra, MY".`);
    }
    if (response.status === 401) {
      throw friendlyError('Invalid API key',
        'OpenWeatherMap rejected the API key. New keys can take up to an hour to start working.');
    }
    if (response.status === 429) {
      throw friendlyError('Too many requests', 'Please wait a moment and try again.');
    }
    throw friendlyError('Weather service error',
      `The weather service returned an error (HTTP ${response.status}). Please try again.`);
  }

  return response.json();
}

function friendlyError(title, message) {
  const err = new Error(message);
  err.title = title;
  return err;
}

function hasApiKey() {
  return typeof CONFIG !== 'undefined' &&
    CONFIG.OWM_API_KEY &&
    !CONFIG.OWM_API_KEY.startsWith('PASTE_');
}

/* =========================================================
   3. DISPLAY CURRENT WEATHER
   ========================================================= */
function renderCurrentWeather() {
  const w = appState.current;
  const tz = appState.timezoneOffset;
  const condition = w.weather[0];

  // Location and local time at that location
  $('placeName').textContent = formatPlace(w);
  $('localTime').textContent =
    `Local time ${formatLocalTime(w.dt, tz)} · ${formatLocalDate(w.dt, tz)} (${formatUtcOffset(tz)})`;

  // Main summary
  $('tempNow').textContent = Math.round(w.main.temp);
  $('weatherDesc').textContent = condition.description;
  $('feelsLike').textContent = `${Math.round(w.main.feels_like)}${UNIT_LABELS.temp}`;
  $('tempMax').textContent = `H ${Math.round(w.main.temp_max)}${UNIT_LABELS.temp}`;
  $('tempMin').textContent = `L ${Math.round(w.main.temp_min)}${UNIT_LABELS.temp}`;

  const icon = $('weatherIcon');
  icon.classList.remove('hidden');
  icon.onerror = () => icon.classList.add('hidden'); // hide if the icon can't load
  icon.src = `https://openweathermap.org/img/wn/${condition.icon}@4x.png`;
  icon.alt = condition.description;

  $('heroCard').className = 'hero-card ' + themeFor(condition);

  // Humidity
  $('humidity').textContent = w.main.humidity;
  $('humidityBar').style.width = `${w.main.humidity}%`;

  // Wind
  $('windSpeed').textContent = w.wind.speed.toFixed(1);
  const gust = w.wind.gust ? ` · gusts ${w.wind.gust.toFixed(1)} ${UNIT_LABELS.wind}` : '';
  $('windDir').textContent = `From ${degreesToCompass(w.wind.deg)} (${w.wind.deg}°)${gust}`;

  // Pressure
  $('pressure').textContent = w.main.pressure;
  $('pressureNote').textContent =
    w.main.pressure < 1009 ? 'Low pressure' : w.main.pressure > 1022 ? 'High pressure' : 'Normal range';

  // Cloud cover
  $('clouds').textContent = w.clouds.all;
  $('cloudsBar').style.width = `${w.clouds.all}%`;

  // Visibility (API gives metres)
  const visKm = (w.visibility ?? 0) / 1000;
  $('visibility').textContent = visKm.toFixed(visKm < 10 ? 1 : 0);
  $('visibilityNote').textContent = visKm >= 10 ? 'Clear view' : visKm >= 4 ? 'Moderate' : 'Poor visibility';

  // Rain in the last hour (only present in the response when it rained)
  const rain = (w.rain && w.rain['1h']) || 0;
  $('rain1h').textContent = rain.toFixed(1);
  $('rainNote').textContent = rain > 0 ? 'Rain in the last hour' : 'No rain in the last hour';

  // Sunrise and sunset in the searched location's local time
  $('sunrise').textContent = formatLocalTime(w.sys.sunrise, tz);
  $('sunset').textContent = formatLocalTime(w.sys.sunset, tz);

  $('updatedNote').textContent =
    `Updated ${appState.retrievedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · Data from OpenWeatherMap`;

  $('welcomeState').classList.add('hidden');
  $('weatherResult').classList.remove('hidden');
}

/* Temporary message on the Forecast tab until Part 3 is built */
function renderForecastPlaceholder() {
  const count = appState.forecast.list.length;
  $('forecastPlaceholder').textContent =
    `Loaded ${count} three-hour forecast records for ${formatPlace(appState.current)}. The chart is coming next.`;
}

/* Pick a background theme for the summary card */
function themeFor(condition) {
  const id = condition.id;
  if (id >= 200 && id < 300) return 'theme-storm';
  if (id >= 300 && id < 600) return 'theme-rain';
  if (condition.icon.endsWith('n')) return 'theme-night';
  if (id === 800) return 'theme-clear';
  return '';
}

/* =========================================================
   4. FORMATTING HELPERS
   ========================================================= */

/* "Jitra, MY" */
function formatPlace(w) {
  return w.sys && w.sys.country ? `${w.name}, ${w.sys.country}` : w.name;
}

/* Convert a Unix timestamp to the searched location's local time.
   OpenWeatherMap gives the location's offset from UTC in seconds, so we
   add it and then format the result as if it were UTC. */
function formatLocalTime(unixSeconds, tzOffsetSeconds) {
  const shifted = new Date((unixSeconds + tzOffsetSeconds) * 1000);
  return shifted.toLocaleTimeString('en-US', {
    timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true
  });
}

function formatLocalDate(unixSeconds, tzOffsetSeconds) {
  const shifted = new Date((unixSeconds + tzOffsetSeconds) * 1000);
  return shifted.toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'
  });
}

/* 28800 -> "UTC+08:00" */
function formatUtcOffset(tzOffsetSeconds) {
  const sign = tzOffsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(tzOffsetSeconds);
  const h = String(Math.floor(abs / 3600)).padStart(2, '0');
  const m = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
  return `UTC${sign}${h}:${m}`;
}

/* 286 -> "WNW" */
function degreesToCompass(deg) {
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return points[Math.round((deg % 360) / 22.5) % 16];
}

/* =========================================================
   5. FEEDBACK: loading, toast, error card
   ========================================================= */
async function showLoading(message) {
  const loading = document.createElement('ion-loading');
  loading.message = message;
  loading.spinner = 'crescent';
  document.body.appendChild(loading);
  await loading.present();
  return loading;
}

async function showToast(message, color = 'dark') {
  const toast = document.createElement('ion-toast');
  toast.message = message;
  toast.color = color;
  toast.duration = 2200;
  toast.position = 'bottom';
  toast.positionAnchor = 'tabBar'; // show just above the bottom tab bar
  document.body.appendChild(toast);
  await toast.present();
}

function showError(title, message) {
  $('errorTitle').textContent = title;
  $('errorText').textContent = message;
  $('errorCard').classList.remove('hidden');
  showTab('weather');
}

function hideError() {
  $('errorCard').classList.add('hidden');
}

/* Close the phone keyboard after searching */
async function hideKeyboard() {
  try {
    const input = await cityInput.getInputElement();
    input.blur();
  } catch (e) { /* ignore */ }
}

/* Warn in the console if config.js is missing */
if (typeof CONFIG === 'undefined') {
  console.error('Missing www/js/config.js. Copy config.example.js to config.js and add your API keys.');
}
