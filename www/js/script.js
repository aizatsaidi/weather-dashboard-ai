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

// ---------- Run handleSearch() when Search is tapped ----------
searchBtn.addEventListener('click', handleSearch);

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
  document.getElementById('mainContent').scrollToTop(200);

  // Charts drawn while their tab was hidden need to be resized when shown
  if (tabName === 'forecast') {
    if (tempChart) tempChart.resize();
    if (rainChart) rainChart.resize();
  }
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
    showCurrentWeather(data);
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

    <p class="footnote">
      Times shown in ${place} local time · Data from OpenWeatherMap<br />
      5-day forecast loaded (${appState.forecast.list.length} time points, every 3 hours)
    </p>
  `;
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

  // 2. Build the Forecast tab layout (day selector + 2 charts + day list)
  const dayButtons = dayNames.map((day) =>
    `<ion-segment-button value="${day}"><ion-label>${day.split(' ').slice(0, 2).join(' ')}</ion-label></ion-segment-button>`
  ).join('');

  forecastArea.innerHTML = `
    <div class="forecast-header">
      <h2><ion-icon name="location"></ion-icon> ${place}</h2>
      <p>${list.length} forecasts, every 3 hours · ${formatLocalDay(first.dt, tz)} ${formatLocalHour(first.dt, tz)}
         to ${formatLocalDay(last.dt, tz)} ${formatLocalHour(last.dt, tz)} (${formatUtcOffset(tz)})</p>
    </div>

    <ion-segment id="daySelector" value="all" scrollable="true">
      <ion-segment-button value="all"><ion-label>All 5 days</ion-label></ion-segment-button>
      ${dayButtons}
    </ion-segment>

    <div class="chart-card">
      <div class="chart-title"><ion-icon name="thermometer-outline"></ion-icon> Temperature (°C)</div>
      <div class="chart-box"><canvas id="tempCanvas"></canvas></div>
    </div>

    <div class="chart-card">
      <div class="chart-title"><ion-icon name="umbrella-outline"></ion-icon> Chance of rain (%)</div>
      <div class="chart-box short"><canvas id="rainCanvas"></canvas></div>
    </div>
    <p class="scroll-hint"><ion-icon name="hand-left-outline"></ion-icon> Tap a day above for a closer look, or tap the chart for exact values</p>

    <h3 class="section-title">Day by day</h3>
    <div class="day-list">${buildDaySummary(list, tz)}</div>
  `;

  // 3. Remove the old charts (from the previous search) before drawing new ones
  if (tempChart) tempChart.destroy();
  if (rainChart) rainChart.destroy();

  // 4. Create the charts (empty for now; drawForecastCharts fills them)
  tempChart = new Chart(document.getElementById('tempCanvas'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Temperature (°C)',
          data: [],
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.12)',
          fill: true,
          tension: 0.35,
          pointRadius: 2
        },
        {
          label: 'Feels like (°C)',
          data: [],
          borderColor: '#f59e0b',
          borderDash: [5, 4],
          fill: false,
          tension: 0.35,
          pointRadius: 0
        }
      ]
    },
    options: chartOptions('°C')
  });

  rainChart = new Chart(document.getElementById('rainCanvas'), {
    type: 'bar',
    data: {
      labels: [],
      datasets: [{
        label: 'Chance of rain (%)',
        data: [],
        backgroundColor: 'rgba(56, 189, 248, 0.75)',
        borderRadius: 3
      }]
    },
    options: chartOptions('%', 100)
  });

  // 5. Show all 5 days first, and redraw when another day is tapped
  drawForecastCharts('all');
  document.getElementById('daySelector').addEventListener('ionChange', (event) => {
    drawForecastCharts(event.detail.value);
  });
}

// Fill both charts with either all records ("all") or one day's records
function drawForecastCharts(selectedDay) {
  const tz = appState.current.timezone;
  const records = selectedDay === 'all'
    ? appState.forecast.list
    : appState.forecast.list.filter((item) => formatLocalDay(item.dt, tz) === selectedDay);

  let previousDay = '';
  const labels = records.map((item) => {
    const day = formatLocalDay(item.dt, tz);
    const time = formatLocalHour(item.dt, tz);
    let label;
    if (selectedDay === 'all') {
      // All days: show the day name where each new day starts
      label = day !== previousDay ? day.split(' ').slice(0, 2).join(' ') : '';
    } else {
      // One day: show every 3-hour time
      label = time;
    }
    previousDay = day;
    return label;
  });

  // Keep the matching records so tooltips can show the full date and time
  tempChart.$records = records;
  rainChart.$records = records;

  tempChart.data.labels = labels;
  tempChart.data.datasets[0].data = records.map((item) => Math.round(item.main.temp * 10) / 10);
  tempChart.data.datasets[1].data = records.map((item) => Math.round(item.main.feels_like * 10) / 10);
  tempChart.data.datasets[0].pointRadius = selectedDay === 'all' ? 2 : 4;
  tempChart.update();

  rainChart.data.labels = labels;
  // pop = probability of precipitation, from 0 to 1, so multiply by 100 for %
  rainChart.data.datasets[0].data = records.map((item) => Math.round((item.pop || 0) * 100));
  rainChart.update();
}

// Shared Chart.js settings for both charts
function chartOptions(unit, yMax) {
  return {
    responsive: true,
    maintainAspectRatio: false,   // use the height set in CSS
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', align: 'start', labels: { boxWidth: 12, font: { size: 12 } } },
      tooltip: {
        callbacks: {
          // Tooltip title: full date and time, e.g. "Sat 12 Dec, 3 PM"
          title: (items) => {
            const tz = appState.current.timezone;
            const item = items[0].chart.$records[items[0].dataIndex];
            return formatLocalDay(item.dt, tz) + ', ' + formatLocalHour(item.dt, tz);
          },
          label: (ctx) => ` ${ctx.dataset.label.split(' (')[0]}: ${ctx.parsed.y}${unit}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { autoSkip: false, maxRotation: 0, font: { size: 11 } }
      },
      y: { beginAtZero: unit === '%', max: yMax, ticks: { callback: (value) => value + unit } }
    }
  };
}

// One row per day: lowest and highest temperature, and the highest chance of rain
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

  return Object.keys(days).map((day) => {
    const d = days[day];
    return `
      <div class="day-row">
        <div class="day-name">${day}</div>
        <img src="https://openweathermap.org/img/wn/${d.icon}.png" alt="${d.desc}" />
        <div class="day-desc">${d.desc}</div>
        <div class="day-rain"><ion-icon name="water"></ion-icon>${Math.round(d.rain * 100)}%</div>
        <div class="day-temp"><strong>${Math.round(d.max)}°</strong> / ${Math.round(d.min)}°</div>
      </div>
    `;
  }).join('');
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
  aiContext.innerHTML = `<ion-icon name="checkmark-circle-outline"></ion-icon>
    <span>Answering with OpenWeatherMap data for ${place}</span>`;
  addBubble('note', 'Now using weather data for ' + place);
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
      addBubble('note', 'Stopped.');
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
  setTimeout(() => document.getElementById('mainContent').scrollToBottom(300), 50);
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
