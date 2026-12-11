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

Assignment 2 requires an installable Android APK built with *the mobile development approach taught in the course*. The course teaches Ionic with Capacitor (Topic 1), so this project uses Capacitor 8.6 and Android Studio.

```bash
npm install              # first time only
npx cap add android      # first time only: creates the android/ project
npx cap sync android     # copy www/ into the Android project (run after every code change)
npx cap open android     # opens the project in Android Studio
```

In Android Studio, go to **Build → Generate App Bundles or APKs → Generate APKs**. The APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Assignment checklist

Based on the Assignment 2 brief (sections 1 to 8).

**1. Weather search**
- [ ] Place-name input and Search button
- [ ] `fetch()` calls to the OpenWeatherMap Current Weather and 5 Day / 3 Hour Forecast APIs for the same location
- [ ] Shows the actual location returned by the API
- [ ] Loading feedback, plus handling for a location not found or a failed request

**2. Current weather**
- [ ] At least 5 weather values from the live response (the location name doesn't count)
- [ ] Mobile-style presentation (cards, icons, tiles), with labels and units
- [ ] Sunrise and sunset in the searched location's local time

**3. Five-day forecast**
- [ ] Uses every 3-hour record across the full 5 days (normally 40)
- [ ] Chart.js visualisation of at least one measurement over time
- [ ] Intervals in date order, with readable dates, times, labels and units
- [ ] Current weather and forecast both refresh on a new search

**4. AI weather assistant**
- [ ] Question input, submit button and a clearly organised answer area
- [ ] `fetch()` to the AI API with the question, latest location, raw weather data, units and time zone
- [ ] Answers based on the supplied data, using the newest location after each search
- [ ] Keeps current weather and forecast separate
- [ ] Asks the user to search first when there's no weather data yet

**5. Mobile UI and UX**
- [ ] Ionic components with a consistent theme (colours, spacing, typography, icons, hierarchy)
- [ ] Clear navigation between current weather, forecast and the AI assistant
- [ ] Comfortable touch targets, good contrast, readable chart labels, adapts to phone sizes
- [ ] Feedback while loading and on success or failure, and still usable after a failed request

**6. Development requirements**
- [ ] HTML, CSS, JavaScript and Ionic only, with live API data and no hard-coded values or chart images (no PHP)
- [ ] Installable Android APK tested on a handset or emulator

**7. Submission**
- [ ] Android APK
- [ ] Full source code, enough for the lecturer to run and rebuild the app (including `www/js/config.js` with keys in the submitted copy)
- [ ] Full AI conversations (all prompts and responses)
- [ ] At least 3 screenshots: current weather, forecast visualisation, AI question and answer

**8. Before you submit**
- [ ] Install the APK and test at least two different towns or cities
- [ ] Check there are at least 5 current values, correct units and the actual searched location
- [ ] Check the forecast uses the full 3-hour sequence and refreshes on a new search
- [ ] Ask the AI about the current weather, local sunrise or sunset, and a forecast period, using the latest location
- [ ] Review the UI on a phone-sized screen

## Screenshots

> Coming soon: current weather · 5-day forecast · AI assistant

## Author

**Muhammad Aizat bin Saidi** · Universiti Utara Malaysia, School of Computing
[![GitHub](https://img.shields.io/badge/GitHub-aizatsaidi-181717?style=flat-square&logo=github)](https://github.com/aizatsaidi)

<sub>Built for STTGK3013 Mobile Web Programming (A261). Weather data © OpenWeatherMap.</sub>
