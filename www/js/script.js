// Weather Dashboard AI — main app logic
// Sections: 1 Weather Search, 2 Current Weather, 3 Forecast Chart, 4 AI Assistant

if (typeof CONFIG === 'undefined') {
  console.error('Missing www/js/config.js — copy config.example.js to config.js and add your API keys.');
}

// OpenWeatherMap address. units=metric gives °C and m/s.
const OWM_BASE = 'https://api.openweathermap.org/data/2.5';

// ---------- Find the elements on the page ----------
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const result = document.getElementById('result');

// ---------- Run handleSearch() when Search is tapped ----------
searchBtn.addEventListener('click', handleSearch);

// ---------- Get the current weather from OpenWeatherMap ----------
async function handleSearch() {
  const city = (cityInput.value || '').trim();

  if (city === '') {
    showMessage('error', 'alert-circle-outline', 'Please type a town or city first.');
    return;
  }

  // Build the request address. encodeURIComponent makes names with
  // spaces (e.g. "Kuala Lumpur") safe to put in a web address.
  const url = `${OWM_BASE}/weather?q=${encodeURIComponent(city)}&units=metric&appid=${CONFIG.OWM_API_KEY}`;

  // Loading feedback: show a spinner message and stop double-taps
  showMessage('loading', null, 'Loading weather for ' + city + '...');
  searchBtn.disabled = true;

  try {
    // 1. Send the request and wait for the reply
    const response = await fetch(url);

    // 2. Check the reply was successful BEFORE reading the JSON
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Location not found. Check the spelling and try again.');
      }
      if (response.status === 401) {
        throw new Error('Invalid API key. New OpenWeatherMap keys can take up to an hour to work.');
      }
      throw new Error('Weather service error (HTTP ' + response.status + ').');
    }

    // 3. Turn the reply into a JavaScript object
    const data = await response.json();

    // 4. Show the values on screen
    showCurrentWeather(data);

  } catch (error) {
    // Network problems end up here too (e.g. no internet)
    const message = error.message === 'Failed to fetch'
      ? 'Could not connect. Check your internet connection.'
      : error.message;
    showMessage('error', 'alert-circle-outline', message);

  } finally {
    // Runs whether it worked or not
    searchBtn.disabled = false;
  }
}

// ---------- Step 4: display the current weather ----------
function showCurrentWeather(data) {
  const tz = data.timezone;              // seconds from UTC for this place
  const condition = data.weather[0];     // weather is an array, take the first item

  // Values from the JSON reply
  const place = data.name + ', ' + data.sys.country;
  const temp = Math.round(data.main.temp);
  const feelsLike = Math.round(data.main.feels_like);
  const tempMax = Math.round(data.main.temp_max);
  const tempMin = Math.round(data.main.temp_min);
  const humidity = data.main.humidity;
  const pressure = data.main.pressure;
  const windSpeed = data.wind.speed.toFixed(1);
  const windFrom = degreesToCompass(data.wind.deg);
  const clouds = data.clouds.all;
  const visibilityKm = (data.visibility / 1000).toFixed(1);
  const rain = data.rain && data.rain['1h'] ? data.rain['1h'] : 0; // only sent when it rained

  // OpenWeatherMap provides a picture for each weather type
  const iconUrl = `https://openweathermap.org/img/wn/${condition.icon}@4x.png`;

  result.innerHTML = `
    <div class="hero-card ${themeFor(condition)}">
      <div class="hero-top">
        <div>
          <div class="hero-place"><ion-icon name="location"></ion-icon> ${place}</div>
          <div class="hero-local">Local time ${formatLocalTime(data.dt, tz)} · ${formatUtcOffset(tz)}</div>
        </div>
        <img class="hero-icon" src="${iconUrl}" alt="${condition.description}" />
      </div>
      <div class="hero-temp">${temp}<span class="hero-unit">°C</span></div>
      <div class="hero-desc">${condition.description}</div>
      <div class="hero-meta">
        <span><ion-icon name="thermometer-outline"></ion-icon> Feels like <strong>${feelsLike}°C</strong></span>
        <span><ion-icon name="swap-vertical-outline"></ion-icon> H <strong>${tempMax}°C</strong> / L <strong>${tempMin}°C</strong></span>
      </div>
    </div>

    <h3 class="section-title">Current conditions</h3>
    <div class="tile-grid">
      <div class="tile">
        <div class="tile-head"><ion-icon name="water-outline"></ion-icon> Humidity</div>
        <div class="tile-value">${humidity}<small>%</small></div>
        <div class="tile-bar"><span style="width:${humidity}%"></span></div>
      </div>
      <div class="tile">
        <div class="tile-head"><ion-icon name="flag-outline"></ion-icon> Wind</div>
        <div class="tile-value">${windSpeed}<small>m/s</small></div>
        <div class="tile-sub">From ${windFrom}</div>
      </div>
      <div class="tile">
        <div class="tile-head"><ion-icon name="speedometer-outline"></ion-icon> Pressure</div>
        <div class="tile-value">${pressure}<small>hPa</small></div>
        <div class="tile-sub">Sea level</div>
      </div>
      <div class="tile">
        <div class="tile-head"><ion-icon name="cloud-outline"></ion-icon> Cloud cover</div>
        <div class="tile-value">${clouds}<small>%</small></div>
        <div class="tile-bar"><span style="width:${clouds}%"></span></div>
      </div>
      <div class="tile">
        <div class="tile-head"><ion-icon name="eye-outline"></ion-icon> Visibility</div>
        <div class="tile-value">${visibilityKm}<small>km</small></div>
      </div>
      <div class="tile">
        <div class="tile-head"><ion-icon name="umbrella-outline"></ion-icon> Rain (last hour)</div>
        <div class="tile-value">${rain}<small>mm</small></div>
      </div>
    </div>

    <h3 class="section-title">Sun</h3>
    <div class="sun-card">
      <div class="sun-item">
        <ion-icon name="sunny-outline" class="sunrise-icon"></ion-icon>
        <div><div class="sun-label">Sunrise</div><div class="sun-time">${formatLocalTime(data.sys.sunrise, tz)}</div></div>
      </div>
      <div class="sun-divider"></div>
      <div class="sun-item">
        <ion-icon name="moon-outline" class="sunset-icon"></ion-icon>
        <div><div class="sun-label">Sunset</div><div class="sun-time">${formatLocalTime(data.sys.sunset, tz)}</div></div>
      </div>
    </div>

    <p class="footnote">Times shown in ${place} local time · Data from OpenWeatherMap</p>
  `;
}

// ---------- Show a loading or error message in the result area ----------
function showMessage(type, iconName, text) {
  const icon = iconName
    ? `<ion-icon name="${iconName}"></ion-icon>`
    : '<ion-spinner name="crescent"></ion-spinner>';
  result.innerHTML = `<div class="message ${type}">${icon}<span>${text}</span></div>`;
}

// ---------- Pick a card colour based on the weather ----------
// Weather condition codes: 2xx thunderstorm, 3xx–5xx drizzle/rain, 800 clear sky
function themeFor(condition) {
  if (condition.id >= 200 && condition.id < 300) return 'theme-storm';
  if (condition.id >= 300 && condition.id < 600) return 'theme-rain';
  if (condition.icon.endsWith('n')) return 'theme-night'; // icon codes ending in "n" = night
  if (condition.id === 800) return 'theme-clear';
  return '';
}

// ---------- Show a time in the SEARCHED place's local time ----------
// OpenWeatherMap gives times as Unix timestamps (seconds since 1970, UTC)
// and the place's offset from UTC in seconds (e.g. Malaysia = 28800 = 8 hours).
// We add the offset, then format the result as if it were UTC.
function formatLocalTime(unixSeconds, offsetSeconds) {
  const localDate = new Date((unixSeconds + offsetSeconds) * 1000);
  return localDate.toLocaleTimeString('en-US', {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

// 28800 -> "UTC+08:00"
function formatUtcOffset(offsetSeconds) {
  const sign = offsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(offsetSeconds);
  const hours = String(Math.floor(abs / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
  return `UTC${sign}${hours}:${minutes}`;
}

// Wind direction in degrees -> compass point (e.g. 286 -> "WNW")
function degreesToCompass(degrees) {
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return points[Math.round((degrees % 360) / 22.5) % 16];
}
