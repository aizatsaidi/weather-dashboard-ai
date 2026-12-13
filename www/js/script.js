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
const statusArea = document.getElementById('statusArea');
const forecastArea = document.getElementById('forecastArea');
const tabBar = document.getElementById('tabBar');

// ---------- App state ----------
// The latest successful search is saved here. The forecast chart and the
// AI assistant will both read from this, so they always use the newest place.
const appState = {
  current: null,   // JSON from the Current Weather API
  forecast: null   // JSON from the 5 Day / 3 Hour Forecast API
};

// The Chart.js charts currently on screen (destroyed before drawing new ones)
let tempChart = null;
let rainChart = null;
let windChart = null;

// ---------- Run handleSearch() when Search is tapped ----------
searchBtn.addEventListener('click', handleSearch);

// Quick-pick city buttons on the welcome screen
document.querySelectorAll('.quick-city').forEach((chip) => {
  chip.addEventListener('click', () => {
    cityInput.value = chip.dataset.city;
    handleSearch();
  });
});

// Show the last searched place as the first quick-pick button (saved with localStorage)
function showLastCityChip() {
  const quickCities = document.getElementById('quickCities');
  const old = quickCities.querySelector('.last-city');
  if (old) old.remove();

  const lastCity = localStorage.getItem('lastCity');
  if (!lastCity) return;
  const chip = document.createElement('ion-chip');
  chip.className = 'quick-city last-city';
  chip.innerHTML = '<ion-icon name="time-outline"></ion-icon><ion-label></ion-label>';
  chip.querySelector('ion-label').textContent = lastCity;
  chip.addEventListener('click', () => {
    cityInput.value = lastCity;
    handleSearch();
  });
  quickCities.prepend(chip);
}
showLastCityChip();

// Pressing Enter (or Search on the phone keyboard) also searches
cityInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') handleSearch();
});

// ---------- Step 6: bottom tab bar navigation ----------
// Ionic fires "ionTabButtonClick" when a tab button is tapped.
tabBar.addEventListener('ionTabButtonClick', (event) => {
  showTab(event.detail.tab);
});

// Show one section (weather / forecast / ai) and hide the others
function showTab(tabName) {
  tabBar.selectedTab = tabName;
  document.querySelectorAll('.tab-view').forEach((view) => view.classList.add('hidden'));
  document.getElementById('view-' + tabName).classList.remove('hidden');
  document.getElementById('askBar').classList.toggle('hidden', tabName !== 'ai');
  document.getElementById('aiFab').classList.toggle('hidden', tabName === 'ai');
  document.getElementById('mainContent').scrollToTop(200);

  // Charts drawn while their tab was hidden need to be resized when shown
  if (tabName === 'forecast') {
    if (tempChart) tempChart.resize();
    if (rainChart) rainChart.resize();
    if (windChart) windChart.resize();
  }
  updateSelectionCard();   // the "selected time" card only shows on the Forecast tab
}

// ---------- Get the current weather from OpenWeatherMap ----------
async function handleSearch() {
  const city = (cityInput.value || '').trim();

  if (city === '') {
    showTab('weather');
    showMessage('error', 'alert-circle-outline', 'Please type a town or city first.');
    return;
  }

  // Build the request address. encodeURIComponent makes names with
  // spaces (e.g. "Kuala Lumpur") safe to put in a web address.
  const url = `${OWM_BASE}/weather?q=${encodeURIComponent(city)}&units=metric&appid=${CONFIG.OWM_API_KEY}`;

  // Loading feedback: show a spinner message and stop double-taps
  showTab('weather');   // results appear on the Weather tab
  showMessage('loading', null, 'Loading weather for ' + city + '...');
  showSkeleton(true);   // grey placeholder shapes while waiting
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

    // 4. Step 5: get the 5-day forecast for the SAME place.
    //    We use the coordinates (lat/lon) from the current weather reply,
    //    so the forecast always matches the location that was found.
    const forecastUrl = `${OWM_BASE}/forecast?lat=${data.coord.lat}&lon=${data.coord.lon}&units=metric&appid=${CONFIG.OWM_API_KEY}`;
    const forecastResponse = await fetch(forecastUrl);
    if (!forecastResponse.ok) {
      throw new Error('Could not load the forecast (HTTP ' + forecastResponse.status + ').');
    }
    const forecast = await forecastResponse.json();

    // 5. Save both results, replacing the previous location's data
    appState.current = data;
    appState.forecast = forecast;

    // 6. Show the values on screen
    clearMessage();
    showCurrentWeather(data);
    document.getElementById('mainContent').scrollToTop(300);   // show the top of the new result
    localStorage.setItem('lastCity', data.name + ', ' + data.sys.country);   // remember for next time
    showForecast();
    startNewChat();   // the AI assistant now uses this new location

  } catch (error) {
    // Network problems end up here too (e.g. no internet)
    const message = error.message === 'Failed to fetch'
      ? 'Could not connect. Check your internet connection.'
      : error.message;
    showMessage('error', 'alert-circle-outline', message);

  } finally {
    // Runs whether it worked or not
    searchBtn.disabled = false;
    showSkeleton(false);   // on an error, the previous result comes back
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

  // Change the whole app's sky to match this weather
  setSky(condition);
  document.getElementById('homePill').classList.remove('hidden');   // a place is showing: offer a way back
  setTurbineSpeed(data.wind.speed);
  document.getElementById('brandSub').textContent = 'Showing ' + place;

  result.innerHTML = `
    <div class="wx-layout">
    <div class="wx-main">
    <div class="hero fade-in">
      <div class="hero-place"><ion-icon name="location"></ion-icon> ${place}</div>
      <div class="hero-local">Local time ${formatLocalDay(data.dt, tz)}, ${formatLocalTime(data.dt, tz)} · ${formatUtcOffset(tz)}</div>
      <div class="hero-main">
        <img class="hero-icon" src="${iconUrl}" alt="${condition.description}" />
        <div class="hero-temp">${temp}<span class="hero-unit">°C</span></div>
      </div>
      <div class="hero-desc">${condition.description}</div>
      <div class="hero-meta">
        <span><ion-icon name="thermometer-outline"></ion-icon> Feels like <strong>${feelsLike}°C</strong></span>
        <span><ion-icon name="swap-vertical-outline"></ion-icon> H <strong>${tempMax}°</strong> · L <strong>${tempMin}°</strong></span>
      </div>
    </div>

    ${buildInsight()}

    <h3 class="section-title fade-in">Next 24 hours <small>Swipe →</small></h3>
    <div class="hourly fade-in">${buildHourly()}</div>
    </div>

    <div class="wx-side">
    <h3 class="section-title fade-in">Current conditions</h3>
    <div class="tile-grid fade-in">
      ${buildTiles(data)}
    </div>

    <h3 class="section-title fade-in">Sun</h3>
    <div class="sun-card fade-in">
      ${buildSunArc(data)}
      <div class="sun-row">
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
    </div>
    </div>
    </div>

    <p class="footnote fade-in">
      Times shown in ${place} local time · Data from OpenWeatherMap<br />
      5-day forecast loaded (${appState.forecast.list.length} time points, every 3 hours)
    </p>
  `;

  // The "Ask AI" button on the insight card
  const insightBtn = document.getElementById('insightBtn');
  if (insightBtn) {
    insightBtn.addEventListener('click', () => {
      openAiPopup();
      askAssistant(insightBtn.dataset.question);
    });
  }
}

// ---------- Current conditions tiles, each with a small visual ----------
function buildTiles(data) {
  const humidity = data.main.humidity;
  const pressure = data.main.pressure;
  const wind = data.wind.speed;
  const windDeg = data.wind.deg || 0;
  const clouds = data.clouds.all;
  const visibilityKm = (data.visibility ?? 0) / 1000;
  const rain = data.rain && data.rain['1h'] ? data.rain['1h'] : 0;   // only sent when it rained

  // Plain-language labels for each value
  const humidityLabel = humidity < 30 ? 'Dry' : humidity <= 60 ? 'Comfortable' : 'Humid';
  const windLabel = wind < 0.5 ? 'Calm' : wind < 3.4 ? 'Light breeze' : wind < 8 ? 'Moderate wind' : wind < 13.9 ? 'Strong wind' : 'Gale';
  const pressureLabel = pressure < 1009 ? 'Low pressure' : pressure > 1022 ? 'High pressure' : 'Normal';
  const cloudLabel = clouds < 12 ? 'Clear' : clouds < 45 ? 'Partly cloudy' : clouds < 85 ? 'Mostly cloudy' : 'Overcast';
  const visLabel = visibilityKm >= 10 ? 'Clear view' : visibilityKm >= 4 ? 'Moderate' : 'Poor';
  const rainLabel = rain === 0 ? 'Dry hour' : rain < 2.5 ? 'Light rain' : rain < 7.6 ? 'Moderate rain' : 'Heavy rain';

  // Pressure gauge: 980 hPa (left) to 1040 hPa (right)
  const pressurePos = Math.min(1, Math.max(0, (pressure - 980) / 60));
  const needle = Math.PI * (1 - pressurePos);
  const nx = 26 + 18 * Math.cos(needle);
  const ny = 26 - 18 * Math.sin(needle);

  // Raindrop fill: 0 mm = empty, 10 mm or more = full
  const dropFill = Math.min(1, rain / 10);

  return `
    <div class="tile t-humidity">
      <div class="tile-head"><ion-icon name="water"></ion-icon> Humidity</div>
      <div class="tile-body">
        <div><div class="tile-value">${humidity}<small>%</small></div><div class="tile-sub">${humidityLabel}</div></div>
        ${ring(humidity)}
      </div>
    </div>
    <div class="tile t-wind">
      <div class="tile-head"><ion-icon name="flag"></ion-icon> Wind</div>
      <div class="tile-body">
        <div><div class="tile-value">${wind.toFixed(1)}<small>m/s</small></div><div class="tile-sub">${windLabel} · ${degreesToCompass(windDeg)}</div></div>
        <svg class="gauge" viewBox="0 0 52 52" aria-label="Wind from ${degreesToCompass(windDeg)}">
          <circle cx="26" cy="26" r="21" class="g-track" />
          <text x="26" y="10" class="g-n">N</text>
          <!-- Arrow points where the wind is blowing TO (opposite of where it comes from) -->
          <g transform="rotate(${windDeg + 180} 26 26)">
            <path d="M26 9 L32 30 L26 26 L20 30 Z" class="g-arrow" />
          </g>
        </svg>
      </div>
    </div>
    <div class="tile t-pressure">
      <div class="tile-head"><ion-icon name="speedometer"></ion-icon> Pressure</div>
      <div class="tile-body">
        <div><div class="tile-value">${pressure}<small>hPa</small></div><div class="tile-sub">${pressureLabel}</div></div>
        <svg class="gauge" viewBox="0 0 52 34" aria-hidden="true">
          <path d="M6 30 A20 20 0 0 1 46 30" class="g-track-arc" />
          <path d="M6 30 A20 20 0 0 1 46 30" class="g-fill-arc" pathLength="100" stroke-dasharray="${pressurePos * 100} 100" />
          <line x1="26" y1="30" x2="${nx}" y2="${ny + 4}" class="g-needle" />
          <circle cx="26" cy="30" r="3" class="g-hub" />
        </svg>
      </div>
    </div>
    <div class="tile t-clouds">
      <div class="tile-head"><ion-icon name="cloud"></ion-icon> Cloud cover</div>
      <div class="tile-body">
        <div><div class="tile-value">${clouds}<small>%</small></div><div class="tile-sub">${cloudLabel}</div></div>
        ${ring(clouds)}
      </div>
    </div>
    <div class="tile t-visibility">
      <div class="tile-head"><ion-icon name="eye"></ion-icon> Visibility</div>
      <div class="tile-value">${visibilityKm.toFixed(1)}<small>km</small></div>
      <div class="tile-sub">${visLabel}</div>
      <div class="tile-bar"><span style="width:${Math.min(100, visibilityKm * 10)}%"></span></div>
    </div>
    <div class="tile t-rain">
      <div class="tile-head"><ion-icon name="umbrella"></ion-icon> Rain (last hour)</div>
      <div class="tile-body">
        <div><div class="tile-value">${rain}<small>mm</small></div><div class="tile-sub">${rainLabel}</div></div>
        <svg class="gauge" viewBox="0 0 40 52" aria-hidden="true">
          <defs><clipPath id="dropClip"><path d="M20 3 C20 3 5 22 5 32 A15 15 0 0 0 35 32 C35 22 20 3 20 3 Z" /></clipPath></defs>
          <path d="M20 3 C20 3 5 22 5 32 A15 15 0 0 0 35 32 C35 22 20 3 20 3 Z" class="g-track-drop" />
          <rect x="0" y="${47 - 44 * dropFill}" width="40" height="${44 * dropFill + 5}" clip-path="url(#dropClip)" class="g-fill-drop" />
        </svg>
      </div>
    </div>
  `;
}

// A small ring gauge for a percentage (0–100)
function ring(percent) {
  return `
    <svg class="gauge" viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="20" class="g-track" />
      <circle cx="26" cy="26" r="20" class="g-fill" pathLength="100"
              stroke-dasharray="${percent} 100" transform="rotate(-90 26 26)" />
    </svg>
  `;
}

// ---------- Smart insight: one helpful sentence from the next 24 hours ----------
function buildInsight() {
  const tz = appState.current.timezone;
  const next = appState.forecast.list.slice(0, 8);   // 8 x 3 hours = 24 hours
  const when = (item) => formatLocalDay(item.dt, tz).split(' ')[0] + ' ' + formatLocalHour(item.dt, tz);

  let type = 'calm';
  let icon = 'leaf-outline';
  let title;
  let text;
  let question;

  const rainy = next.find((item) => (item.pop || 0) >= 0.5);
  const hottest = next.reduce((a, b) => (b.main.temp > a.main.temp ? b : a));
  const windiest = next.reduce((a, b) => (b.wind.speed > a.wind.speed ? b : a));

  if (rainy) {
    type = 'rain'; icon = 'umbrella';
    title = `Rain likely around ${when(rainy)}`;
    text = `${Math.round(rainy.pop * 100)}% chance in the forecast. Keep an umbrella close.`;
    question = 'When is rain most likely in the next 24 hours?';
  } else if (hottest.main.temp >= 33) {
    type = 'warn'; icon = 'sunny';
    title = 'Hot day ahead';
    text = `Up to ${Math.round(hottest.main.temp)}°C around ${when(hottest)}. Stay hydrated.`;
    question = 'When is the hottest time in the next 24 hours?';
  } else if (windiest.wind.speed >= 10) {
    type = 'warn'; icon = 'flag';
    title = 'Windy spell coming';
    text = `Winds up to ${windiest.wind.speed.toFixed(1)} m/s around ${when(windiest)}.`;
    question = 'How windy will it be in the next 24 hours?';
  } else {
    const temps = next.map((item) => item.main.temp);
    title = 'Calm next 24 hours';
    text = `Between ${Math.round(Math.min(...temps))}°C and ${Math.round(Math.max(...temps))}°C, with no heavy rain expected.`;
    question = 'What will the weather be like tomorrow?';
  }

  return `
    <div class="insight ${type} fade-in">
      <div class="insight-icon"><ion-icon name="${icon}"></ion-icon></div>
      <div class="insight-text"><strong>${title}</strong>${text}</div>
      <ion-button id="insightBtn" class="insight-btn" size="small" data-question="${question}">
        <ion-icon slot="start" name="sparkles"></ion-icon>Ask AI
      </ion-button>
    </div>
  `;
}

// ---------- Next 24 hours: "Now" (current weather) + the next 8 forecasts ----------
function buildHourly() {
  const current = appState.current;
  const tz = current.timezone;
  const icon = (code) => `https://openweathermap.org/img/wn/${code}@2x.png`;

  let html = `
    <button class="hour first" data-index="-1" aria-label="Details for now">
      <div class="hour-time">Now</div>
      <img src="${icon(current.weather[0].icon)}" alt="${current.weather[0].description}" />
      <div class="hour-temp">${Math.round(current.main.temp)}°</div>
      <div class="hour-rain"></div>
    </button>
  `;

  appState.forecast.list.slice(0, 8).forEach((item, index) => {
    const rainChance = Math.round((item.pop || 0) * 100);
    html += `
      <button class="hour" data-index="${index}" aria-label="Details for ${formatLocalHour(item.dt, tz)}">
        <div class="hour-time">${formatLocalHour(item.dt, tz)}</div>
        <img src="${icon(item.weather[0].icon)}" alt="${item.weather[0].description}" />
        <div class="hour-temp">${Math.round(item.main.temp)}°</div>
        <div class="hour-rain">${rainChance > 0 ? '💧' + rainChance + '%' : ''}</div>
      </button>
    `;
  });
  return html;
}

// ---------- Sun's path: an arc from sunrise (east) to sunset (west) ----------
// The part already travelled is solid, the part still to come is dashed,
// and small arrows show the direction the sun moves.
function buildSunArc(data) {
  const { sunrise, sunset } = data.sys;
  const now = data.dt;
  const isDay = now >= sunrise && now <= sunset;
  const t = Math.min(1, Math.max(0, (now - sunrise) / (sunset - sunrise)));   // 0 = sunrise, 1 = sunset

  // A point on the arc for a fraction f (0–1) of the day
  const point = (f) => {
    const angle = Math.PI * (1 - f);
    return { x: 150 + 135 * Math.cos(angle), y: 70 - 60 * Math.sin(angle), angle };
  };
  // A small arrow at fraction f, turned to follow the arc
  const arrow = (f) => {
    const p = point(f);
    const rotate = Math.atan2(60 * Math.cos(p.angle), 135 * Math.sin(p.angle)) * 180 / Math.PI;
    return `<path d="M-5 -5 L4 0 L-5 5" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${rotate.toFixed(1)})"
                  fill="none" stroke="#fcd34d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />`;
  };

  const sun = point(t);
  const startPoint = point(0);

  // A short sentence about the daylight
  let caption;
  if (now < sunrise) {
    caption = `Sunrise in ${formatDuration(sunrise - now)}`;
  } else if (isDay) {
    caption = `${formatDuration(sunset - now)} of daylight left`;
  } else {
    caption = 'The sun has set';
  }

  return `
    <div class="sun-arc">
      <svg viewBox="0 0 300 92" aria-label="Sun's path from sunrise in the east to sunset in the west. ${caption}">
        <line x1="5" y1="70" x2="295" y2="70" stroke="rgba(255,255,255,0.3)" stroke-width="2" />
        <!-- The whole path (dashed) -->
        <path d="M15 70 A135 60 0 0 1 285 70" fill="none" stroke="rgba(252,211,77,0.55)" stroke-width="3" stroke-dasharray="6 6" />
        <!-- The part already travelled today (solid) -->
        ${isDay ? `<path d="M${startPoint.x} 70 A135 60 0 0 1 ${sun.x.toFixed(1)} ${sun.y.toFixed(1)}" fill="none" stroke="#fcd34d" stroke-width="3.5" stroke-linecap="round" />` : ''}
        <!-- Direction arrows -->
        ${arrow(0.22)}${arrow(0.78)}
        <!-- East / West -->
        <text x="15" y="86" text-anchor="middle" font-size="11" font-weight="700" fill="rgba(255,255,255,0.7)">East</text>
        <text x="285" y="86" text-anchor="middle" font-size="11" font-weight="700" fill="rgba(255,255,255,0.7)">West</text>
        <text x="150" y="86" text-anchor="middle" font-size="12" font-weight="700" fill="#fde68a">${caption}</text>
        ${isDay
          ? `<circle cx="${sun.x.toFixed(1)}" cy="${sun.y.toFixed(1)}" r="13" fill="#fbbf24" opacity="0.3" />
             <circle cx="${sun.x.toFixed(1)}" cy="${sun.y.toFixed(1)}" r="8" fill="#f59e0b" />`
          : ''}
      </svg>
    </div>
  `;
}

// 15720 seconds -> "4h 22m"
function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

// ---------- Sky theme for the whole app ----------
// Weather condition codes: 2xx thunderstorm, 3xx drizzle, 5xx rain,
// 6xx snow, 7xx mist/haze, 800 clear sky, 80x clouds. Icons ending in "n" = night.
function setSky(condition) {
  const id = condition.id;
  const night = condition.icon.endsWith('n');
  let sky;
  if (id >= 200 && id < 300) sky = 'sky-storm';
  else if (id >= 300 && id < 600) sky = 'sky-rain';
  else if (id >= 700 && id < 800) sky = 'sky-mist';
  else if (night) sky = 'sky-night';
  else if (id === 800) sky = 'sky-clear-day';
  else sky = 'sky-clouds-day';
  document.body.className = sky;
  setPlaneMessage(sky);
}

// The plane's banner message for each kind of weather
function setPlaneMessage(sky) {
  const messages = {
    'sky-default': 'Search any city! 🔍',
    'sky-clear-day': 'Perfect day outside! 😎',
    'sky-clouds-day': 'The sun is on a break ☁️',
    'sky-rain': 'Bring an umbrella! ☔',
    'sky-storm': 'Flights delayed… except me ⚡',
    'sky-mist': "Can't see a thing! 🌫️",
    'sky-night': 'Good night! 🌙'
  };
  document.getElementById('planeMessage').textContent = messages[sky] || messages['sky-default'];
}

// ---------- Skeleton: grey placeholder shapes while loading ----------
function showSkeleton(show) {
  let skeleton = document.getElementById('skeleton');
  if (!show) {
    if (skeleton) skeleton.remove();
    result.classList.remove('hidden');
    return;
  }
  if (!skeleton) {
    skeleton = document.createElement('div');
    skeleton.id = 'skeleton';
    skeleton.innerHTML = `
      <div class="skel-hero">
        <ion-skeleton-text class="skeleton" animated style="width: 55%; height: 22px;"></ion-skeleton-text>
        <ion-skeleton-text class="skeleton" animated style="width: 45%; height: 96px; border-radius: 24px;"></ion-skeleton-text>
        <ion-skeleton-text class="skeleton" animated style="width: 35%; height: 20px;"></ion-skeleton-text>
      </div>
      <ion-skeleton-text class="skeleton" animated style="width: 100%; height: 70px; margin-top: 20px; border-radius: 22px;"></ion-skeleton-text>
      <div class="skel-row">
        ${'<ion-skeleton-text class="skeleton" animated style="flex: 0 0 74px; height: 120px; border-radius: 20px;"></ion-skeleton-text>'.repeat(5)}
      </div>
      <div class="skel-grid">
        ${'<ion-skeleton-text class="skeleton" animated style="height: 100px; border-radius: 22px;"></ion-skeleton-text>'.repeat(4)}
      </div>
    `;
    result.before(skeleton);
  }
  result.classList.add('hidden');
}

// =========================================================
// Step 7: five-day forecast (Chart.js)
// =========================================================
function showForecast() {
  const list = appState.forecast.list;      // the 3-hour records (normally 40)
  const tz = appState.current.timezone;     // times shown in the searched place's local time
  const place = appState.current.name + ', ' + appState.current.sys.country;

  // 1. Group the records by local day, keeping them in time order
  const dayNames = [];
  list.forEach((item) => {
    const day = formatLocalDay(item.dt, tz);           // e.g. "Sat 12 Dec"
    if (!dayNames.includes(day)) dayNames.push(day);
  });

  const first = list[0];
  const last = list[list.length - 1];

  // 2. Build the Forecast tab layout
  const dayButtons = dayNames.map((day) =>
    `<ion-segment-button value="${day}"><ion-label>${shortDay(day)}</ion-label></ion-segment-button>`
  ).join('');

  forecastArea.innerHTML = `
    <div class="forecast-header">
      <h2><ion-icon name="location"></ion-icon> ${place}</h2>
      <p>${list.length} forecasts, every 3 hours · ${formatLocalDay(first.dt, tz)} ${formatLocalHour(first.dt, tz)}
         to ${formatLocalDay(last.dt, tz)} ${formatLocalHour(last.dt, tz)} (${formatUtcOffset(tz)})</p>
    </div>

    <div class="fc-highlights">${buildHighlights(list, tz)}</div>

    <ion-segment id="daySelector" value="all" scrollable="true">
      <ion-segment-button value="all"><ion-label>All 5 days</ion-label></ion-segment-button>
      ${dayButtons}
    </ion-segment>

    <div class="fc-grid">
      <div class="chart-card fc-temp">
        <div class="chart-head">
          <div class="chart-title"><ion-icon name="thermometer"></ion-icon> Temperature</div>
          <div class="chart-legend">
            <span><i class="lg-temp"></i>Temperature</span>
            <span><i class="lg-feels"></i>Feels like</span>
            <span><i class="lg-night"></i>Night</span>
          </div>
        </div>
        <div class="chart-box tall"><canvas id="tempCanvas"></canvas></div>
      </div>

      <div class="chart-card fc-rain">
        <div class="chart-head">
          <div class="chart-title"><ion-icon name="umbrella"></ion-icon> Rain</div>
          <div class="chart-legend">
            <span><i class="lg-pop"></i>Chance (%)</span>
            <span><i class="lg-mm"></i>Amount (mm)</span>
          </div>
        </div>
        <div class="chart-box"><canvas id="rainCanvas"></canvas></div>
      </div>

      <div class="chart-card fc-wind">
        <div class="chart-head">
          <div class="chart-title"><ion-icon name="flag"></ion-icon> Wind</div>
          <div class="chart-legend">
            <span><i class="lg-wind"></i>Speed</span>
            <span><i class="lg-gust"></i>Gusts</span>
          </div>
        </div>
        <div class="chart-box"><canvas id="windCanvas"></canvas></div>
      </div>

      <div class="fc-days">
        <h3 class="section-title">Day by day <small>Tap a day to zoom in</small></h3>
        <div class="day-list">${buildDaySummary(list, tz)}</div>
      </div>
    </div>
    <p class="scroll-hint"><ion-icon name="hand-left-outline"></ion-icon> Tap or hover on a chart to see exact values</p>
  `;

  // 3. Remove the old charts (from the previous search) before drawing new ones
  [tempChart, rainChart, windChart].forEach((chart) => { if (chart) chart.destroy(); });
  tempChart = rainChart = windChart = null;   // the old charts are gone, don't draw on them again
  clearForecastSelection();

  // 4. Temperature: colour-changing line, night shading, icons and high/low labels
  tempChart = new Chart(document.getElementById('tempCanvas'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Temperature',
          data: [],
          borderColor: (ctx) => verticalGradient(ctx.chart, ['#38bdf8', '#fde047', '#fb923c']),
          backgroundColor: (ctx) => verticalGradient(ctx.chart, ['rgba(56,189,248,0)', 'rgba(253,224,71,0.18)', 'rgba(251,146,60,0.38)']),
          borderWidth: 3,
          fill: 'origin',
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: '#ffffff',
          pointHoverBorderWidth: 3
        },
        {
          label: 'Feels like',
          data: [],
          borderColor: 'rgba(255, 255, 255, 0.55)',
          borderDash: [5, 5],
          borderWidth: 1.5,
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4
        }
      ]
    },
    options: chartOptions('°C', { topPadding: 40 }),
    plugins: [nightShading, dayDividers, weatherIcons, highLowLabels, selectedTimeLine]
  });

  // 5. Rain: bars for the chance of rain + a line for the amount in mm
  rainChart = new Chart(document.getElementById('rainCanvas'), {
    data: {
      labels: [],
      datasets: [
        {
          type: 'bar',
          label: 'Chance of rain',
          data: [],
          // Deeper blue when rain is more likely
          backgroundColor: (ctx) => `rgba(56, 189, 248, ${0.25 + (ctx.raw || 0) / 100 * 0.75})`,
          borderRadius: 6,
          borderSkipped: false,
          yAxisID: 'y'
        },
        {
          type: 'line',
          label: 'Rain amount',
          data: [],
          borderColor: '#a5f3fc',
          backgroundColor: '#a5f3fc',
          borderWidth: 2,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 5,
          yAxisID: 'mm'
        }
      ]
    },
    options: chartOptions('%', { yMax: 100, secondUnit: 'mm' }),
    plugins: [nightShading, dayDividers, selectedTimeLine]
  });

  // 6. Wind: speed (filled) and gusts (dashed)
  windChart = new Chart(document.getElementById('windCanvas'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Wind speed',
          data: [],
          borderColor: '#5eead4',
          backgroundColor: (ctx) => verticalGradient(ctx.chart, ['rgba(94,234,212,0)', 'rgba(94,234,212,0.35)']),
          borderWidth: 2.5,
          fill: 'origin',
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 5
        },
        {
          label: 'Gusts',
          data: [],
          borderColor: 'rgba(204, 251, 241, 0.6)',
          borderDash: [4, 4],
          borderWidth: 1.5,
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4
        }
      ]
    },
    options: chartOptions('m/s', { beginAtZero: true }),
    plugins: [nightShading, dayDividers, selectedTimeLine]
  });

  // 7. Show all 5 days first, and redraw when another day is chosen
  drawForecastCharts('all');
  document.getElementById('daySelector').addEventListener('ionChange', (event) => {
    drawForecastCharts(event.detail.value);
  });

  // Tapping a row in "Day by day" zooms the charts into that day
  forecastArea.querySelectorAll('.day-row').forEach((row) => {
    row.addEventListener('click', () => {
      document.getElementById('daySelector').value = row.dataset.day;
      drawForecastCharts(row.dataset.day);
      document.getElementById('mainContent').scrollToTop(400);
    });
  });
}

// Fill all three charts with either all records ("all") or one day's records
function drawForecastCharts(selectedDay) {
  const tz = appState.current.timezone;
  const records = selectedDay === 'all'
    ? appState.forecast.list
    : appState.forecast.list.filter((item) => formatLocalDay(item.dt, tz) === selectedDay);

  // How many time slots each day has (the first day is often only partly left)
  const slotsPerDay = {};
  records.forEach((item) => {
    const day = formatLocalDay(item.dt, tz);
    slotsPerDay[day] = (slotsPerDay[day] || 0) + 1;
  });

  let previousDay = '';
  const labels = records.map((item, i) => {
    const day = formatLocalDay(item.dt, tz);
    let label;
    if (selectedDay !== 'all') {
      label = formatLocalHour(item.dt, tz);          // one day: every 3-hour time
    } else if (day !== previousDay) {
      // all days: the day name where each new day starts
      // (skip a short first day, or its name would overlap the next one)
      // On narrow phone screens show only the weekday ("Sat") so the names don't touch
      const name = window.innerWidth < 700 ? day.split(' ')[0] : shortDay(day);
      label = i === 0 && slotsPerDay[day] < 3 ? '' : name;
    } else {
      label = '';
    }
    previousDay = day;
    return label;
  });

  const oneDay = selectedDay !== 'all';
  [tempChart, rainChart, windChart].forEach((chart) => {
    chart.$records = records;   // so the tooltips and extra drawings know the times
    chart.$oneDay = oneDay;
    chart.data.labels = labels;
  });

  tempChart.data.datasets[0].data = records.map((item) => round1(item.main.temp));
  tempChart.data.datasets[1].data = records.map((item) => round1(item.main.feels_like));
  tempChart.data.datasets[0].pointRadius = oneDay ? 4 : 0;
  tempChart.data.datasets[0].pointBackgroundColor = '#ffffff';

  // pop = probability of precipitation (0 to 1), rain['3h'] = expected mm in those 3 hours
  rainChart.data.datasets[0].data = records.map((item) => Math.round((item.pop || 0) * 100));
  rainChart.data.datasets[1].data = records.map((item) => (item.rain && item.rain['3h']) || 0);

  windChart.data.datasets[0].data = records.map((item) => round1((item.wind && item.wind.speed) || 0));
  windChart.data.datasets[1].data = records.map((item) => round1((item.wind && (item.wind.gust || item.wind.speed)) || 0));

  [tempChart, rainChart, windChart].forEach((chart) => chart.update());
}

// Shared Chart.js settings (white text for the glass cards)
function chartOptions(unit, extra = {}) {
  const tickColor = 'rgba(255, 255, 255, 0.7)';
  const options = {
    responsive: true,
    maintainAspectRatio: false,   // use the height set in CSS
    animation: { duration: 700, easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    layout: { padding: { top: extra.topPadding || 8, right: 4 } },
    // Tap/click a time on any chart: select it on all three charts
    onClick: (event, elements, chart) => {
      const index = timeIndexAtEvent(chart, event);
      if (index !== null) selectForecastTime(chart.$records[index].dt);
    },
    // Hover on one chart: show a faint line at the same time on the others
    onHover: (event, elements, chart) => {
      const index = timeIndexAtEvent(chart, event);
      const dt = index !== null ? chart.$records[index].dt : null;
      if (dt === hoverDt) return;
      hoverDt = dt;
      [tempChart, rainChart, windChart].forEach((c) => { if (c && c !== chart) c.draw(); });
    },
    plugins: {
      legend: { display: false },   // our own legend is shown above each chart
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 10,
        titleFont: { size: 13, weight: '700' },
        bodyFont: { size: 13 },
        boxPadding: 4,
        callbacks: {
          // Tooltip title: full date and time, e.g. "Sat 12 Dec, 3 PM" + the weather description
          title: (items) => {
            const tz = appState.current.timezone;
            const item = items[0].chart.$records[items[0].dataIndex];
            return `${formatLocalDay(item.dt, tz)}, ${formatLocalHour(item.dt, tz)} · ${item.weather[0].description}`;
          },
          label: (ctx) => {
            const u = ctx.dataset.yAxisID === 'mm' ? 'mm' : unit;
            return ` ${ctx.dataset.label}: ${ctx.parsed.y}${u === '%' ? '%' : ' ' + u}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { autoSkip: false, maxRotation: 0, color: tickColor, font: { size: 11, weight: '600' } }
      },
      y: {
        beginAtZero: unit === '%' || !!extra.beginAtZero,
        max: extra.yMax,
        grace: unit === '°C' ? '12%' : 0,
        border: { display: false },
        grid: { color: 'rgba(255, 255, 255, 0.08)' },
        ticks: { color: tickColor, font: { size: 11 }, maxTicksLimit: 6, callback: (value) => value + (unit === '%' ? '%' : unit === '°C' ? '°' : '') }
      }
    }
  };
  // Rain chart: a second axis on the right for millimetres
  if (extra.secondUnit) {
    options.scales.mm = {
      position: 'right', beginAtZero: true, suggestedMax: 4,
      border: { display: false },
      grid: { display: false },
      ticks: { color: 'rgba(165, 243, 252, 0.8)', font: { size: 11 }, maxTicksLimit: 5, callback: (value) => value + ' mm' }
    };
  }
  return options;
}

// ---------- Small drawing helpers for the charts ----------

// A colour gradient from the bottom of the chart to the top
function verticalGradient(chart, colors) {
  const { ctx, chartArea } = chart;
  if (!chartArea) return colors[colors.length - 1];   // first draw, size not known yet
  const gradient = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

// Is this forecast at night? OpenWeatherMap marks it with sys.pod = "n" (or an icon ending in "n")
function isNight(item) {
  return (item.sys && item.sys.pod === 'n') || item.weather[0].icon.endsWith('n');
}

// Shade the night-time parts of a chart
const nightShading = {
  id: 'nightShading',
  beforeDatasetsDraw(chart) {
    const records = chart.$records;
    if (!records) return;
    const { ctx, chartArea, scales } = chart;
    const step = records.length > 1 ? scales.x.getPixelForValue(1) - scales.x.getPixelForValue(0) : chartArea.width;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
    records.forEach((item, i) => {
      if (!isNight(item)) return;
      const x = scales.x.getPixelForValue(i);
      const left = Math.max(chartArea.left, x - step / 2);
      const right = Math.min(chartArea.right, x + step / 2);
      ctx.fillRect(left, chartArea.top, right - left, chartArea.height);
    });
    ctx.restore();
  }
};

// Thin dashed line where each new day starts (All 5 days view)
const dayDividers = {
  id: 'dayDividers',
  beforeDatasetsDraw(chart) {
    if (chart.$oneDay || !chart.$records) return;
    const { ctx, chartArea, scales } = chart;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.setLineDash([3, 4]);
    chart.data.labels.forEach((label, i) => {
      if (!label || i === 0) return;
      const x = scales.x.getPixelForValue(i);
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
    });
    ctx.restore();
  }
};

// Weather icons along the top of the temperature chart
const iconCache = {};
function weatherIconImage(code, chart) {
  if (!iconCache[code]) {
    const img = new Image();
    img.onload = () => { if (tempChart) tempChart.draw(); };   // redraw once the picture arrives
    img.src = `https://openweathermap.org/img/wn/${code}@2x.png`;
    iconCache[code] = img;
  }
  return iconCache[code];
}
const weatherIcons = {
  id: 'weatherIcons',
  afterDatasetsDraw(chart) {
    const records = chart.$records;
    if (!records) return;
    const { ctx, chartArea, scales } = chart;
    const every = chart.$oneDay ? 1 : 4;          // one day: every slot; all days: every 12 hours
    const size = chart.$oneDay ? 36 : 30;
    records.forEach((item, i) => {
      if (i % every !== 0) return;
      const img = weatherIconImage(item.weather[0].icon, chart);
      if (!img.complete || !img.naturalWidth) return;
      const x = scales.x.getPixelForValue(i);
      ctx.drawImage(img, x - size / 2, chartArea.top - size - 2, size, size);
    });
  }
};

// Label the highest and lowest temperature on the chart
const highLowLabels = {
  id: 'highLowLabels',
  afterDatasetsDraw(chart) {
    const data = chart.data.datasets[0].data;
    if (!data.length) return;
    const meta = chart.getDatasetMeta(0);
    const maxI = data.indexOf(Math.max(...data));
    const minI = data.indexOf(Math.min(...data));
    const { ctx } = chart;
    const pill = (i, text, color, above) => {
      const point = meta.data[i];
      if (!point) return;
      ctx.save();
      ctx.font = '700 12px "Segoe UI", Roboto, sans-serif';
      const w = ctx.measureText(text).width + 14;
      const h = 20;
      const x = Math.min(Math.max(point.x - w / 2, chart.chartArea.left), chart.chartArea.right - w);
      const y = above ? point.y - h - 8 : point.y + 8;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(text, x + 7, y + 14);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    };
    pill(maxI, `High ${Math.round(data[maxI])}°`, '#fdba74', true);
    pill(minI, `Low ${Math.round(data[minI])}°`, '#7dd3fc', false);
  }
};

// ---------- Forecast highlights (warmest, coolest, rainiest, windiest) ----------
function buildHighlights(list, tz) {
  const pick = (better) => list.reduce((a, b) => (better(b, a) ? b : a));
  const warmest = pick((b, a) => b.main.temp > a.main.temp);
  const coolest = pick((b, a) => b.main.temp < a.main.temp);
  const rainiest = pick((b, a) => (b.pop || 0) > (a.pop || 0));
  const windiest = pick((b, a) => ((b.wind && b.wind.speed) || 0) > ((a.wind && a.wind.speed) || 0));
  const when = (item) => `${shortDay(formatLocalDay(item.dt, tz))}, ${formatLocalHour(item.dt, tz)}`;

  const chip = (cls, icon, label, value, item) => `
    <div class="hl ${cls}">
      <ion-icon name="${icon}"></ion-icon>
      <div><div class="hl-label">${label}</div><div class="hl-value">${value}</div><div class="hl-when">${when(item)}</div></div>
    </div>`;

  return chip('hl-warm', 'sunny', 'Warmest', `${Math.round(warmest.main.temp)}°C`, warmest) +
         chip('hl-cool', 'snow', 'Coolest', `${Math.round(coolest.main.temp)}°C`, coolest) +
         chip('hl-rain', 'umbrella', 'Rainiest', `${Math.round((rainiest.pop || 0) * 100)}%`, rainiest) +
         chip('hl-wind', 'flag', 'Windiest', `${round1((windiest.wind && windiest.wind.speed) || 0)} m/s`, windiest);
}

// ---------- Day by day: one row per day with a temperature range bar ----------
function buildDaySummary(list, tz) {
  const days = {};
  list.forEach((item) => {
    const day = formatLocalDay(item.dt, tz);
    if (!days[day]) days[day] = { min: Infinity, max: -Infinity, rain: 0, icon: item.weather[0].icon, desc: item.weather[0].description };
    days[day].min = Math.min(days[day].min, item.main.temp_min);
    days[day].max = Math.max(days[day].max, item.main.temp_max);
    days[day].rain = Math.max(days[day].rain, item.pop || 0);
    // Use the midday picture for the day if there is one
    if (formatLocalHour(item.dt, tz) === '12 PM') {
      days[day].icon = item.weather[0].icon;
      days[day].desc = item.weather[0].description;
    }
  });

  // The range bars share one scale: the coolest to the warmest temperature of all 5 days
  const allMin = Math.min(...Object.values(days).map((d) => d.min));
  const allMax = Math.max(...Object.values(days).map((d) => d.max));
  const span = Math.max(1, allMax - allMin);

  return Object.keys(days).map((day) => {
    const d = days[day];
    const left = ((d.min - allMin) / span) * 100;
    const width = Math.max(6, ((d.max - d.min) / span) * 100);
    return `
      <button class="day-row" data-day="${day}" aria-label="Show ${day} on the charts">
        <div class="day-name">${shortDay(day)}</div>
        <img src="https://openweathermap.org/img/wn/${d.icon}@2x.png" alt="${d.desc}" />
        <div class="day-rain">${d.rain >= 0.1 ? '<ion-icon name="water"></ion-icon>' + Math.round(d.rain * 100) + '%' : ''}</div>
        <div class="day-min">${Math.round(d.min)}°</div>
        <div class="day-range"><span style="left:${left}%; width:${width}%"></span></div>
        <div class="day-max">${Math.round(d.max)}°</div>
      </button>
    `;
  }).join('');
}

// "Sat 12 Dec" -> "Sat 12"
function shortDay(day) {
  return day.split(' ').slice(0, 2).join(' ');
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

// ---------- Show a loading or error message in the result area ----------
function showMessage(type, iconName, text) {
  const icon = iconName
    ? `<ion-icon name="${iconName}"></ion-icon>`
    : '<ion-spinner name="crescent"></ion-spinner>';
  // Messages go ABOVE the last result, so an error never hides the previous weather
  statusArea.innerHTML = `<div class="message ${type}">${icon}<span>${escapeHtml(text)}</span></div>`;
}

// Remove the loading/error message
function clearMessage() {
  statusArea.innerHTML = '';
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

// e.g. "Sat 12 Dec" in the searched place's local time
function formatLocalDay(unixSeconds, offsetSeconds) {
  const localDate = new Date((unixSeconds + offsetSeconds) * 1000);
  return localDate.toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'
  });
}

// e.g. "3 PM" in the searched place's local time
function formatLocalHour(unixSeconds, offsetSeconds) {
  const localDate = new Date((unixSeconds + offsetSeconds) * 1000);
  return localDate.toLocaleTimeString('en-US', {
    timeZone: 'UTC', hour: 'numeric', hour12: true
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


// =========================================================
// Part 4: AI weather assistant (Google Gemini API)
// =========================================================
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// Flash-Lite answers quickly because it does not spend time "thinking" first
const FALLBACK_MODEL = 'gemini-flash-lite-latest';  // used if the model in config.js is not available
const BUSY_MODEL = 'gemini-flash-latest';           // backup model, used if the main one stays busy
const MAX_RETRY_DELAY_MS = 5000;                    // longest wait between retries when Google is busy

const questionInput = document.getElementById('questionInput');
const askBtn = document.getElementById('askBtn');
const chatLog = document.getElementById('chatLog');
const aiContext = document.getElementById('aiContext');

// Previous questions and answers for the CURRENT location, so the AI
// can understand follow-up questions like "what about the day after?"
let chatHistory = [];
let isAsking = false;
let thinkingBubble = null;   // the "Thinking..." bubble shown while waiting
let stopController = null;   // lets the user cancel the AI request (Stop button)
let activeModel = (typeof CONFIG !== 'undefined' && CONFIG.GEMINI_MODEL) || FALLBACK_MODEL;

// The same button sends a question, or stops the AI while it is answering
askBtn.addEventListener('click', () => {
  if (isAsking) {
    stopAssistant();
  } else {
    askAssistant(questionInput.value);
  }
});

// Enter sends the question (Shift + Enter makes a new line)
questionInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    if (!isAsking) askAssistant(questionInput.value);
  }
});

// Tapping an example question asks it straight away
document.querySelectorAll('.suggestion').forEach((chip) => {
  chip.addEventListener('click', () => askAssistant(chip.textContent));
});

// Called after every successful search
function startNewChat() {
  const place = appState.current.name + ', ' + appState.current.sys.country;
  chatHistory = [];   // forget answers about the previous location
  aiContext.classList.add('ready');
  document.getElementById('aiPopupSub').textContent = 'Using live data for ' + place;
  aiContext.innerHTML = `<ion-icon name="checkmark-circle-outline"></ion-icon>
    <span>Answering with OpenWeatherMap data for ${place}</span>`;
  // If the last thing in the chat is already a "Now using…" note, just update it
  const last = chatLog.lastElementChild;
  if (last && last.classList.contains('note')) {
    last.textContent = 'Now using weather data for ' + place;
  } else {
    addBubble('note', 'Now using weather data for ' + place);
  }
}

async function askAssistant(rawQuestion) {
  const question = (rawQuestion || '').trim();
  if (question === '' || isAsking) return;

  addBubble('user', question);
  questionInput.value = '';

  // No weather data yet: ask the user to search first (no AI request needed)
  if (!appState.current || !appState.forecast) {
    addBubble('ai', 'I don\'t have any weather data yet. Please search for a town or city first using the search box at the top, then ask me again.');
    return;
  }

  isAsking = true;
  stopController = new AbortController();   // a new "stop switch" for this question
  setAskButton('stop');
  thinkingBubble = addBubble('thinking', '');
  showThinking('Thinking...');
  const thinking = thinkingBubble;

  try {
    const answer = await callGemini(question);

    // Remember this exchange for follow-up questions
    chatHistory.push({ role: 'user', parts: [{ text: question }] });
    chatHistory.push({ role: 'model', parts: [{ text: answer }] });

    thinking.remove();
    addBubble('ai', answer);
  } catch (error) {
    thinking.remove();
    if (error.name === 'AbortError') {
      // The user tapped Stop: nothing is saved, the question can be asked again
      // (no note if the chat was cleared, because the thinking bubble is gone)
      if (thinking.isConnected) addBubble('note', 'Stopped.');
    } else {
      addBubble('error', error.message);
    }
  } finally {
    isAsking = false;
    stopController = null;
    thinkingBubble = null;
    setAskButton('send');
  }
}

// ---------- Clear chat ----------
// Removes all questions and answers (keeps the welcome message) and makes
// the AI forget the conversation. The searched place is kept.
document.getElementById('clearChatBtn').addEventListener('click', clearChat);
document.getElementById('aiPopupClear').addEventListener('click', clearChat);

function clearChat() {
  if (isAsking) stopAssistant();   // cancel an answer that is still loading
  chatHistory = [];
  chatLog.querySelectorAll('.bubble:not(.intro)').forEach((bubble) => bubble.remove());
  questionInput.value = '';
  if (appState.current) {
    addBubble('note', 'Chat cleared. Still using weather data for ' +
      appState.current.name + ', ' + appState.current.sys.country);
  }
}

// Cancel the AI request that is in progress
function stopAssistant() {
  if (stopController) stopController.abort();
}

// Switch the button between "send" (blue arrow) and "stop" (red square)
function setAskButton(mode) {
  const stopping = mode === 'stop';
  askBtn.color = stopping ? 'danger' : 'primary';
  askBtn.setAttribute('aria-label', stopping ? 'Stop the AI' : 'Ask');
  askBtn.innerHTML = `<ion-icon slot="icon-only" name="${stopping ? 'stop' : 'send'}"></ion-icon>`;
}

// Send the question + weather data to Gemini with fetch(), return the answer text
async function callGemini(question) {
  const requestBody = {
    // Instructions + the latest weather data (rebuilt every time, so it is never stale)
    systemInstruction: { parts: [{ text: buildWeatherContext() }] },
    // Earlier questions/answers for this location, then the new question
    contents: [...chatHistory, { role: 'user', parts: [{ text: question }] }],
    generationConfig: { temperature: 0.2 }
  };

  // Keep trying until there is an answer, a real error, or the user taps Stop.
  // When Google is busy (503), switch between the main and backup models.
  for (let attempt = 0; ; attempt++) {
    const model = attempt % 2 === 0 ? activeModel : BUSY_MODEL;
    const response = await sendToGemini(model, requestBody);

    // Model name not available (404): switch to the Flash-Lite model and try again
    if (response.status === 404 && activeModel !== FALLBACK_MODEL) {
      console.warn(`Gemini model "${activeModel}" not found, using "${FALLBACK_MODEL}" instead.`);
      activeModel = FALLBACK_MODEL;   // remember, so later questions go straight to it
      attempt = -1;                   // start counting again with the new model
      continue;
    }

    // Google is busy: tell the user, wait a little (longer each time), then retry
    if (response.status === 503 || response.status === 500) {
      showThinking('The AI is busy, still trying... Tap the red button to stop.');
      await waitOrStop(Math.min(1000 * (attempt + 1), MAX_RETRY_DELAY_MS));
      continue;
    }

    if (!response.ok) {
      if (response.status === 400 || response.status === 403) {
        throw new Error('The AI service rejected the request. Check the GEMINI_API_KEY in config.js.');
      }
      if (response.status === 429) {
        throw new Error('Too many AI requests. Please wait a minute and try again.');
      }
      throw new Error('The AI service is having problems (HTTP ' + response.status + ').');
    }

    const data = await response.json();

    // The answer text is inside candidates[0].content.parts
    const parts = data.candidates && data.candidates[0] && data.candidates[0].content
      ? data.candidates[0].content.parts : [];
    const answer = parts.map((part) => part.text || '').join('').trim();

    if (!answer) {
      throw new Error('The AI did not return an answer. Please try rephrasing your question.');
    }
    return answer;
  }
}

// Send one request to a Gemini model with fetch()
async function sendToGemini(model, requestBody) {
  try {
    return await fetch(`${GEMINI_BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': CONFIG.GEMINI_API_KEY
      },
      body: JSON.stringify(requestBody),
      signal: stopController.signal   // lets the Stop button cancel this request
    });
  } catch (networkError) {
    if (networkError.name === 'AbortError') throw networkError;   // stopped by the user
    throw new Error('Could not reach the AI service. Check your internet connection and try again.');
  }
}

// Wait for a number of milliseconds, but finish early if the user taps Stop
function waitOrStop(ms) {
  return new Promise((resolve, reject) => {
    const signal = stopController.signal;
    if (signal.aborted) return reject(new DOMException('Stopped by the user', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Stopped by the user', 'AbortError'));
    }, { once: true });
  });
}

// Build the instructions and weather data sent to the AI
function buildWeatherContext() {
  const current = appState.current;
  const forecast = appState.forecast;
  const tz = current.timezone;
  const place = current.name + ', ' + current.sys.country;
  const localStamp = (unix) => formatLocalDay(unix, tz) + ' ' + formatLocalTime(unix, tz);

  // Raw API data, with readable local times added to make answers accurate
  const weatherData = {
    location: { name: current.name, country: current.sys.country, lat: current.coord.lat, lon: current.coord.lon },
    units: {
      temperature: '°C', wind_speed: 'm/s', pressure: 'hPa', humidity: '%', clouds: '%',
      visibility: 'metres', rain_volume: 'mm', pop: 'probability of precipitation, 0 to 1 (0.6 = 60%)'
    },
    time_zone: {
      utc_offset: formatUtcOffset(tz),
      utc_offset_seconds: tz,
      note: 'All *_local fields are already converted to the location\'s local time. dt, sunrise and sunset are Unix timestamps in UTC.'
    },
    data_retrieved_local: localStamp(Math.floor(Date.now() / 1000)),
    current_weather: {
      observed_local: localStamp(current.dt),
      sunrise_local: localStamp(current.sys.sunrise),
      sunset_local: localStamp(current.sys.sunset),
      raw: current
    },
    forecast_3_hourly: forecast.list.map((item) => ({ time_local: localStamp(item.dt), raw: item }))
  };

  return `You are the weather assistant inside a mobile weather app.
Answer the user's questions using ONLY the weather data below for ${place}.

Rules:
- Base every answer on the supplied data. Do not guess or use outside knowledge about the weather.
- Clearly separate CURRENT weather (current_weather) from FORECASTS (forecast_3_hourly). Say "currently" or "forecast" so the user knows which one you mean.
- Give times in the location's local time (use the *_local fields), e.g. "Sun 13 Dec 2:00 PM".
- "Today" and "tomorrow" are based on the location's local date in data_retrieved_local.
- Include units (°C, %, m/s, hPa, mm). Convert pop to a percentage.
- If the data cannot answer the question (e.g. more than 5 days ahead, or not about weather), say so politely.
- Keep answers short and friendly: 1 to 4 sentences, or a short bullet list for several time periods.
- Use plain text. You may use **bold** and "- " bullets.

WEATHER DATA (JSON):
${JSON.stringify(weatherData)}`;
}

// Change the text of the "Thinking..." bubble
function showThinking(text) {
  if (thinkingBubble) {
    thinkingBubble.innerHTML = '<ion-spinner name="dots"></ion-spinner> ' + escapeHtml(text);
  }
}

// Add a chat bubble ("user", "ai", "error", "note" or "thinking") and scroll to it
function addBubble(type, text) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble ' + (type === 'error' || type === 'thinking' || type === 'note' ? 'ai ' + type : type);
  bubble.innerHTML = type === 'ai' ? formatAnswer(text) : escapeHtml(text);
  chatLog.appendChild(bubble);
  scrollChatToBottom();
  return bubble;
}

// Turn the AI's simple formatting (**bold**, "- " bullets) into HTML safely
function formatAnswer(text) {
  const lines = escapeHtml(text).split('\n');
  let html = '';
  let inList = false;
  lines.forEach((line) => {
    const bullet = line.match(/^\s*[-*•]\s+(.*)/);
    if (bullet) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += '<li>' + bullet[1] + '</li>';
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      if (line.trim() !== '') html += line + '<br />';
    }
  });
  if (inList) html += '</ul>';
  return html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(<br \/>)+$/, '');
}

// Stop text from being treated as HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}


// =========================================================
// Pop-up AI chat (opened from the floating button)
// The pop-up does not have its own chat: it borrows the Assistant
// page's chat and question box while open, so both always show
// the same conversation.
// =========================================================
const aiPopup = document.getElementById('aiPopup');
const aiPopupBody = document.getElementById('aiPopupBody');
const aiPopupFoot = document.getElementById('aiPopupFoot');
const askBar = document.getElementById('askBar');
let popupOpen = false;

document.getElementById('aiFabBtn').addEventListener('click', openAiPopup);
document.getElementById('aiPopupClose').addEventListener('click', () => closeAiPopup());
document.getElementById('aiPopupBackdrop').addEventListener('click', () => closeAiPopup());
document.getElementById('aiPopupExpand').addEventListener('click', () => {
  closeAiPopup();
  showTab('ai');
});

// Escape key closes the pop-up (desktop)
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (detailOpen) closeDetail();
  else if (popupOpen) closeAiPopup();
});

// Android Back button closes the pop-up instead of leaving the app
window.addEventListener('popstate', () => {
  if (detailOpen) closeDetail(true);
  else if (popupOpen) closeAiPopup(true);
});

function openAiPopup() {
  if (popupOpen) return;
  popupOpen = true;

  // Move the chat and the question box into the pop-up
  aiPopupBody.appendChild(chatLog);
  aiPopupFoot.appendChild(askBar);
  askBar.classList.remove('hidden');

  aiPopup.classList.remove('hidden');
  requestAnimationFrame(() => aiPopup.classList.add('open'));   // slide in
  history.pushState({ aiPopup: true }, '');                    // so Back closes it
  scrollChatToBottom();
}

function closeAiPopup(fromBackButton = false) {
  if (!popupOpen) return;
  popupOpen = false;

  // Put the chat and question box back on the Assistant page
  document.querySelector('#view-ai .chat-tools').after(chatLog);   // back under the Clear chat button
  document.querySelector('ion-footer').prepend(askBar);
  askBar.classList.toggle('hidden', tabBar.selectedTab !== 'ai');

  aiPopup.classList.remove('open');
  setTimeout(() => aiPopup.classList.add('hidden'), 250);      // after the slide-out
  if (!fromBackButton) history.back();                         // remove the Back step we added
}

// Scroll to the newest message, wherever the chat is showing
function scrollChatToBottom() {
  setTimeout(() => {
    if (popupOpen) {
      aiPopupBody.scrollTo({ top: aiPopupBody.scrollHeight, behavior: 'smooth' });
    } else if (!document.getElementById('view-ai').classList.contains('hidden')) {
      document.getElementById('mainContent').scrollToBottom(300);
    }
  }, 50);
}


// =========================================================
// Time-slot details (tap a card in the "Next 24 hours" strip)
// index -1 = current weather ("Now"), 0–39 = the 3-hour forecasts
// =========================================================
const detailSheet = document.getElementById('detailSheet');
const detailBody = document.getElementById('detailBody');
let detailOpen = false;
let detailIndex = -1;

// One listener for all cards (the cards are re-created after each search)
result.addEventListener('click', (event) => {
  const card = event.target.closest('.hour');
  if (card) openDetail(Number(card.dataset.index));
});

document.getElementById('detailClose').addEventListener('click', () => closeDetail());
document.getElementById('detailBackdrop').addEventListener('click', () => closeDetail());

function openDetail(index) {
  detailIndex = index;
  renderDetail();
  if (detailOpen) return;
  detailOpen = true;
  detailSheet.classList.remove('hidden');
  requestAnimationFrame(() => detailSheet.classList.add('open'));
  history.pushState({ detail: true }, '');   // so the phone's Back button closes it
}

function closeDetail(fromBackButton = false) {
  if (!detailOpen) return;
  detailOpen = false;
  detailSheet.classList.remove('open');
  setTimeout(() => detailSheet.classList.add('hidden'), 250);
  if (!fromBackButton) history.back();
}

// Fill the details panel for the chosen time slot
function renderDetail() {
  const tz = appState.current.timezone;
  const list = appState.forecast.list;
  const isNow = detailIndex === -1;
  const item = isNow ? appState.current : list[detailIndex];
  const condition = item.weather[0];

  // Rain amount: current weather gives the last 1 hour, forecasts give the next 3 hours
  const rainMm = isNow
    ? (item.rain && item.rain['1h']) || 0
    : (item.rain && item.rain['3h']) || 0;
  const rainChance = isNow ? null : Math.round((item.pop || 0) * 100);
  const wind = item.wind || {};
  const gust = wind.gust ? ` · gusts ${wind.gust.toFixed(1)} m/s` : '';
  const visibility = item.visibility !== undefined ? (item.visibility / 1000).toFixed(1) + ' km' : '—';
  const when = `${formatLocalDay(item.dt, tz)} · ${isNow ? formatLocalTime(item.dt, tz) : formatLocalHour(item.dt, tz)}`;

  const stat = (icon, label, value) => `
    <div class="d-stat">
      <ion-icon name="${icon}"></ion-icon>
      <div><div class="d-label">${label}</div><div class="d-value">${value}</div></div>
    </div>`;

  detailBody.innerHTML = `
    <div class="d-top">
      <span class="d-badge ${isNow ? 'now' : ''}">${isNow ? 'Current weather' : 'Forecast'}</span>
      <div class="d-when">${when}</div>
      <div class="d-place">${appState.current.name}, ${appState.current.sys.country} (${formatUtcOffset(tz)})</div>
    </div>

    <div class="d-hero">
      <img src="https://openweathermap.org/img/wn/${condition.icon}@4x.png" alt="${condition.description}" />
      <div>
        <div class="d-temp">${Math.round(item.main.temp)}<span>°C</span></div>
        <div class="d-desc">${condition.description}</div>
        <div class="d-feels">Feels like ${Math.round(item.main.feels_like)}°C</div>
      </div>
    </div>

    <div class="d-grid">
      ${isNow
        ? stat('umbrella-outline', 'Rain (last hour)', rainMm + ' mm')
        : stat('umbrella-outline', 'Chance of rain', rainChance + '%')}
      ${isNow
        ? stat('cloud-outline', 'Cloud cover', item.clouds.all + '%')
        : stat('rainy-outline', 'Rain (3 hours)', rainMm + ' mm')}
      ${stat('water-outline', 'Humidity', item.main.humidity + '%')}
      ${stat('flag-outline', 'Wind', (wind.speed ?? 0).toFixed(1) + ' m/s' + (wind.deg !== undefined ? ' ' + degreesToCompass(wind.deg) : '') + gust)}
      ${stat('speedometer-outline', 'Pressure', (item.main.pressure ?? '—') + ' hPa')}
      ${isNow
        ? stat('eye-outline', 'Visibility', visibility)
        : stat('cloud-outline', 'Cloud cover', (item.clouds ? item.clouds.all : '—') + '%')}
      ${isNow ? '' : stat('eye-outline', 'Visibility', visibility)}
      ${stat('swap-vertical-outline', 'Low / High', Math.round(item.main.temp_min) + '° / ' + Math.round(item.main.temp_max) + '°')}
    </div>

    <div class="d-nav">
      <ion-button id="detailPrev" fill="clear" ${detailIndex <= -1 ? 'disabled' : ''}>
        <ion-icon slot="start" name="chevron-back"></ion-icon>Earlier
      </ion-button>
      <span class="d-count">${isNow ? 'Now' : (detailIndex + 1) + ' of ' + list.length}</span>
      <ion-button id="detailNext" fill="clear" ${detailIndex >= list.length - 1 ? 'disabled' : ''}>
        Later<ion-icon slot="end" name="chevron-forward"></ion-icon>
      </ion-button>
    </div>

    <ion-button id="detailAsk" expand="block" class="d-ask">
      <ion-icon slot="start" name="sparkles"></ion-icon>Ask AI about this time
    </ion-button>
  `;

  document.getElementById('detailPrev').addEventListener('click', () => { detailIndex--; renderDetail(); });
  document.getElementById('detailNext').addEventListener('click', () => { detailIndex++; renderDetail(); });
  document.getElementById('detailAsk').addEventListener('click', () => {
    const question = isNow
      ? "What's the weather like right now?"
      : `What is the forecast for ${formatLocalDay(item.dt, tz)} at ${formatLocalHour(item.dt, tz)}?`;
    closeDetail();
    setTimeout(() => { openAiPopup(); askAssistant(question); }, 300);
  });

  // Highlight the matching card in the strip (only the first 9 are shown there)
  document.querySelectorAll('.hour').forEach((card) => {
    card.classList.toggle('selected', Number(card.dataset.index) === detailIndex);
  });
}


// =========================================================
// Linked charts: tap a time on any chart to select it on all three,
// and show its values in a card at the bottom of the screen
// =========================================================
let selectedDt = null;   // the selected forecast time (Unix seconds), or null
let hoverDt = null;      // the time under the mouse (desktop), or null

// Which time slot (index in the chart) is under the finger / mouse?
function timeIndexAtEvent(chart, event) {
  if (!chart.$records || !chart.$records.length) return null;
  const points = chart.getElementsAtEventForMode(event, 'index', { intersect: false }, false);
  return points.length ? points[0].index : null;
}

function selectForecastTime(dt) {
  selectedDt = dt;
  [tempChart, rainChart, windChart].forEach((chart) => chart && chart.draw());
  updateSelectionCard();
}

function clearForecastSelection() {
  selectedDt = null;
  hoverDt = null;
  [tempChart, rainChart, windChart].forEach((chart) => chart && chart.draw());
  updateSelectionCard();
}

// Draws the glowing line for the selected time (and a faint line while hovering)
const selectedTimeLine = {
  id: 'selectedTimeLine',
  afterDatasetsDraw(chart) {
    const records = chart.$records;
    if (!records) return;
    const { ctx, chartArea, scales } = chart;
    const drawLine = (dt, selected) => {
      const i = records.findIndex((item) => item.dt === dt);
      if (i === -1) return;   // that time is not in the current view (another day)
      const x = scales.x.getPixelForValue(i);
      ctx.save();
      if (selected) {
        ctx.shadowColor = 'rgba(253, 224, 71, 0.9)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
      }
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      if (selected) {
        // A dot on each line of the chart at the selected time
        ctx.shadowBlur = 0;
        chart.data.datasets.forEach((dataset, d) => {
          const meta = chart.getDatasetMeta(d);
          if (meta.type !== 'line' || !meta.data[i]) return;
          ctx.beginPath();
          ctx.arc(meta.data[i].x, meta.data[i].y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#f59e0b';
          ctx.stroke();
        });
      }
      ctx.restore();
    };
    if (hoverDt !== null && hoverDt !== selectedDt) drawLine(hoverDt, false);
    if (selectedDt !== null) drawLine(selectedDt, true);
  }
};

// The card at the bottom with all the values for the selected time
function updateSelectionCard() {
  const card = document.getElementById('selectionCard');
  const onForecast = tabBar.selectedTab === 'forecast';
  const show = selectedDt !== null && onForecast && appState.forecast;
  card.classList.toggle('hidden', !show);
  // The card has its own "Ask AI" button, so hide the floating one while it shows
  document.getElementById('aiFab').classList.toggle('hidden', show || tabBar.selectedTab === 'ai');
  if (!show) return;

  const tz = appState.current.timezone;
  const index = appState.forecast.list.findIndex((item) => item.dt === selectedDt);
  const item = appState.forecast.list[index];
  const rainMm = (item.rain && item.rain['3h']) || 0;
  const wind = item.wind || {};

  card.innerHTML = `
    <button class="sel-close" aria-label="Clear the selected time"><ion-icon name="close"></ion-icon></button>
    <div class="sel-top">
      <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" alt="${item.weather[0].description}" />
      <div class="sel-when">
        <div class="sel-label">Selected time · forecast</div>
        <div class="sel-time">${formatLocalDay(item.dt, tz)}, ${formatLocalHour(item.dt, tz)}</div>
        <div class="sel-desc">${item.weather[0].description}</div>
      </div>
      <div class="sel-temp">${Math.round(item.main.temp)}°<small>Feels ${Math.round(item.main.feels_like)}°</small></div>
    </div>
    <div class="sel-stats">
      <span><ion-icon name="umbrella"></ion-icon>${Math.round((item.pop || 0) * 100)}%</span>
      <span><ion-icon name="rainy"></ion-icon>${rainMm} mm</span>
      <span><ion-icon name="flag"></ion-icon>${(wind.speed ?? 0).toFixed(1)} m/s${wind.deg !== undefined ? ' ' + degreesToCompass(wind.deg) : ''}</span>
      <span><ion-icon name="water"></ion-icon>${item.main.humidity}%</span>
    </div>
    <div class="sel-actions">
      <ion-button class="sel-details" fill="outline" size="small"><ion-icon slot="start" name="list"></ion-icon>Details</ion-button>
      <ion-button class="sel-ask" size="small"><ion-icon slot="start" name="sparkles"></ion-icon>Ask AI</ion-button>
    </div>
  `;
  card.querySelector('.sel-close').addEventListener('click', clearForecastSelection);
  card.querySelector('.sel-details').addEventListener('click', () => openDetail(index));
  card.querySelector('.sel-ask').addEventListener('click', () => {
    openAiPopup();
    askAssistant(`What is the forecast for ${formatLocalDay(item.dt, tz)} at ${formatLocalHour(item.dt, tz)}?`);
  });
}


// =========================================================
// Home: tap the app logo/name to go back to the first page
// =========================================================
// Keep the original start screens so they can be shown again later
const welcomeScreen = result.querySelector('.welcome');
const forecastStartHtml = forecastArea.innerHTML;
const aiContextStartHtml = aiContext.innerHTML;
const brandSubStart = document.getElementById('brandSub').textContent;

document.getElementById('homeBtn').addEventListener('click', goHome);
document.getElementById('homePill').addEventListener('click', goHome);

function goHome() {
  // Close anything that is open on top
  if (detailOpen) closeDetail();
  if (popupOpen) closeAiPopup();
  if (isAsking) stopAssistant();

  // Forget the searched place
  appState.current = null;
  appState.forecast = null;
  [tempChart, rainChart, windChart].forEach((chart) => { if (chart) chart.destroy(); });
  tempChart = rainChart = windChart = null;
  clearForecastSelection();

  // Back to the start screens
  cityInput.value = '';
  clearMessage();
  showSkeleton(false);
  result.innerHTML = '';
  result.appendChild(welcomeScreen);
  showLastCityChip();
  forecastArea.innerHTML = forecastStartHtml;
  document.body.className = 'sky-default';
  setPlaneMessage('sky-default');
  document.getElementById('brandSub').textContent = brandSubStart;
  document.getElementById('homePill').classList.add('hidden');   // already home
  document.body.style.removeProperty('--turbine-duration');
  document.body.style.removeProperty('--turbine-state');

  // The assistant has no place any more
  chatHistory = [];
  aiContext.classList.remove('ready');
  aiContext.innerHTML = aiContextStartHtml;
  document.getElementById('aiPopupSub').textContent = 'Search for a place first';
  if (chatLog.children.length > 1) addBubble('note', 'No place selected. Search for a town or city to ask more.');

  showTab('weather');
}


// =========================================================
// Wind turbines in the landscape spin at the real wind speed
// (one full turn takes longer when the wind is light; they stop when calm)
// =========================================================
function setTurbineSpeed(windMs) {
  const calm = windMs < 0.3;
  const secondsPerTurn = Math.min(12, Math.max(0.8, 10 / Math.max(windMs, 0.1)));
  document.body.style.setProperty('--turbine-duration', secondsPerTurn.toFixed(2) + 's');
  document.body.style.setProperty('--turbine-state', calm ? 'paused' : 'running');
}
