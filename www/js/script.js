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

// ---------- Step 3: get the current weather from OpenWeatherMap ----------
async function handleSearch() {
  const city = (cityInput.value || '').trim();

  if (city === '') {
    result.textContent = 'Please type a town or city first.';
    return;
  }

  // Build the request address. encodeURIComponent makes names with
  // spaces (e.g. "Kuala Lumpur") safe to put in a web address.
  const url = `${OWM_BASE}/weather?q=${encodeURIComponent(city)}&units=metric&appid=${CONFIG.OWM_API_KEY}`;

  // Loading feedback: show a message and stop double-taps
  result.textContent = 'Loading weather for ' + city + '...';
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

    // 4. Show the values (Step 4 will make this look nicer)
    showCurrentWeather(data);

  } catch (error) {
    // Network problems end up here too (e.g. no internet)
    const message = error.message === 'Failed to fetch'
      ? 'Could not connect. Check your internet connection.'
      : error.message;
    result.textContent = message;

  } finally {
    // Runs whether it worked or not
    searchBtn.disabled = false;
  }
}

// ---------- Display the current weather ----------
function showCurrentWeather(data) {
  // Values come from different parts of the JSON reply
  const place = data.name + ', ' + data.sys.country;
  const temp = Math.round(data.main.temp);
  const feelsLike = Math.round(data.main.feels_like);
  const description = data.weather[0].description; // weather is an array
  const humidity = data.main.humidity;
  const pressure = data.main.pressure;
  const wind = data.wind.speed;
  const clouds = data.clouds.all;
  const sunrise = formatLocalTime(data.sys.sunrise, data.timezone);
  const sunset = formatLocalTime(data.sys.sunset, data.timezone);

  result.innerHTML = `
    <ion-card>
      <ion-card-header>
        <ion-card-subtitle>${place}</ion-card-subtitle>
        <ion-card-title>${temp}°C, ${description}</ion-card-title>
      </ion-card-header>
      <ion-card-content>
        <p>Feels like: ${feelsLike}°C</p>
        <p>Humidity: ${humidity}%</p>
        <p>Pressure: ${pressure} hPa</p>
        <p>Wind speed: ${wind} m/s</p>
        <p>Cloud cover: ${clouds}%</p>
        <p>Sunrise: ${sunrise}</p>
        <p>Sunset: ${sunset}</p>
      </ion-card-content>
    </ion-card>
  `;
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
