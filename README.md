<p align="center">
  <img src="docs/banner.svg" alt="Weather Dashboard AI banner" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Ionic-3880FF?style=for-the-badge&logo=ionic&logoColor=white" alt="Ionic" />
  <img src="https://img.shields.io/badge/Capacitor-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Chart.js-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/OpenWeatherMap-EB6E4B?style=for-the-badge&logo=openweathermap&logoColor=white" alt="OpenWeatherMap" />
  <img src="https://img.shields.io/badge/Gemini_API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini API" />
  <img src="https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android" />
</p>

<p align="center">
  <b>A mobile weather app that shows the live weather, a five-day forecast and an AI assistant that answers questions about the data.</b><br/>
  STTGK3013 Mobile Web Programming · Semester A261 · Assignment 2
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#tech-stack">Tech stack</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#build-the-android-apk">Build APK</a> ·
  <a href="#assignment-checklist">Checklist</a>
</p>

---

## Features

| | Feature | What it does |
|---|---|---|
| 🔍 | **Weather search** | Search any town or city. The app fetches live data from the OpenWeatherMap Current Weather and 5 Day / 3 Hour Forecast APIs. It shows the location the API actually returns, a loading state, and clear errors when a place isn't found. |
| 🌤️ | **Current weather** | Shows at least five live values (temperature, feels-like, humidity, wind, pressure, cloud cover, sunrise and sunset) on Ionic cards with icons and units. Sunrise and sunset times use the searched city's local time. |
| 📈 | **5-day forecast** | A Chart.js dashboard covering every 3-hour forecast record (up to 40) in date order, with readable dates, times and units. |
| 🤖 | **AI assistant** | Ask questions in plain language, like *"When will it be hottest tomorrow?"*. Gemini answers using only the latest weather data, with the units and time zone, and keeps current weather separate from the forecast. |
| 📱 | **Mobile-first UI** | Ionic components, a consistent theme, large touch targets, readable charts and a layout that fits different phone sizes. |

## Tech stack

| Layer | Technology |
|---|---|
| UI | HTML, CSS, JavaScript, [Ionic](https://ionicframework.com/) (CDN) |
| Weather data | [OpenWeatherMap](https://openweathermap.org/api): Current Weather and 5 Day / 3 Hour Forecast |
| Charts | [Chart.js](https://www.chartjs.org/) |
| AI | [Google Gemini API](https://ai.google.dev/) |
| Android build | [Capacitor](https://capacitorjs.com/) |

## Project structure

```
weather-dashboard-ai/
├── www/                      # Web app (Capacitor webDir)
│   ├── index.html
│   ├── css/style.css
│   ├── js/script.js
│   ├── js/config.example.js  # API key template (copy to config.js)
│   └── assets/
├── docs/                     # README images
├── screenshots/              # App screenshots for submission
├── ai-conversations/         # AI chat logs used during development
├── capacitor.config.json
└── package.json
```

## Getting started

**1. Clone the repo and install the dependencies**

```bash
git clone https://github.com/aizatsaidi/weather-dashboard-ai.git
cd weather-dashboard-ai
npm install
```

**2. Add your API keys**

Copy `www/js/config.example.js` to `www/js/config.js` and paste in your keys. `config.js` is gitignored, so the keys are never committed.

- OpenWeatherMap key: [home.openweathermap.org/api_keys](https://home.openweathermap.org/api_keys) (a new key can take up to an hour to start working)
- Gemini key: [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

**3. Run it in the browser**

```bash
npm run serve
```

Then open http://localhost:8100. Switch your browser's dev tools to a phone view for the best preview.

## Build the Android APK

This uses the same Capacitor process as Assignment 1 (Capacitor 8.6, Android Studio).

```bash
npm install              # first time only
npx cap add android      # first time only: creates the android/ project
npx cap sync android     # copy www/ into the Android project (run after every code change)
npx cap open android     # opens the project in Android Studio
```

In Android Studio, go to **Build → Generate App Bundles or APKs → Generate APKs**. The APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Assignment checklist

- [ ] Search with loading feedback and error handling
- [ ] At least 5 current weather values with labels and units
- [ ] Sunrise and sunset in the searched location's local time
- [ ] Forecast chart using all 3-hour records across 5 days
- [ ] Chart and current weather refresh on each new search
- [ ] AI assistant grounded in the latest weather data
- [ ] AI asks the user to search first when there's no data yet
- [ ] Polished mobile UI with clear navigation
- [ ] Installable Android APK tested on a device or emulator
- [ ] Screenshots: current weather, forecast, AI Q&A
- [ ] Full AI conversation logs

## Screenshots

> Coming soon: current weather · 5-day forecast · AI assistant

## Author

**Muhammad Aizat bin Saidi** · Universiti Utara Malaysia, School of Computing
[![GitHub](https://img.shields.io/badge/GitHub-aizatsaidi-181717?style=flat-square&logo=github)](https://github.com/aizatsaidi)

<sub>Built for STTGK3013 Mobile Web Programming (A261). Weather data © OpenWeatherMap.</sub>
