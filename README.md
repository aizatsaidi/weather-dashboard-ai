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
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#install-the-apk">Install APK</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#build-the-android-apk">Build APK</a> ·
  <a href="#assignment-checklist">Checklist</a>
</p>

---

## Screenshots

Taken on a real Android phone (and the Pixel 6 emulator for the welcome screen).

<table>
  <tr>
    <td align="center"><img src="screenshots/1-welcome.png" width="180" alt="Welcome screen" /><br/><sub><b>Welcome</b></sub></td>
    <td align="center"><img src="screenshots/2-current-weather.jpg" width="180" alt="Current weather" /><br/><sub><b>Current weather</b></sub></td>
    <td align="center"><img src="screenshots/3-forecast-overview.jpg" width="180" alt="Forecast overview" /><br/><sub><b>Forecast overview</b></sub></td>
    <td align="center"><img src="screenshots/4-forecast-charts.jpg" width="180" alt="Linked forecast charts" /><br/><sub><b>Forecast charts</b></sub></td>
    <td align="center"><img src="screenshots/5-ai-assistant.jpg" width="180" alt="AI assistant" /><br/><sub><b>AI assistant</b></sub></td>
  </tr>
</table>

## Features

| | Feature | What it does |
|---|---|---|
| 🔍 | **Weather search** | Search any town or city, or tap a quick-city chip. The app fetches live data from the OpenWeatherMap Current Weather and 5 Day / 3 Hour Forecast APIs. It shows the location the API actually returns, skeleton placeholders while loading, and clear errors when a place isn't found or the connection fails. |
| 🌤️ | **Current weather** | A large temperature hero, a weather insight card, a tappable *Next 24 hours* strip with a details panel, and glass tiles with gauges for humidity, wind, pressure, visibility, clouds and more. A sun-path arc shows sunrise and sunset in the searched city's local time. |
| 📈 | **5-day forecast** | Highlight cards (warmest, coolest, rainiest, windiest), a day selector, and linked Chart.js charts for temperature, rain and wind that cover every 3-hour record (up to 40). Tap a point on one chart and the other charts and a selection card follow it. |
| 🤖 | **AI assistant** | Ask questions in plain language, like *"When will it be hottest tomorrow?"*. Gemini answers using only the latest raw weather data, with units and the local time zone, and keeps current weather separate from the forecast. Available as a full page or a pop-up chat, with a Stop button and Clear chat. |
| 🏞️ | **Living sky** | The background changes with the weather (clear, cloudy, rain, storm, mist, night): a landscape with a river, wind turbines that spin with the real wind speed, birds, a hot-air balloon, and a plane towing a banner with a weather-matched message. |
| 📱 | **Mobile-first UI** | Ionic components, a floating glass tab bar, large touch targets, readable charts, a layout that adapts from phones to desktop, and support for reduced motion. |

## Tech stack

| Layer | Technology |
|---|---|
| UI | HTML, CSS, JavaScript, [Ionic 8](https://ionicframework.com/) (bundled in `www/lib/ionic`, so the app works without a CDN) |
| Weather data | [OpenWeatherMap](https://openweathermap.org/api): Current Weather and 5 Day / 3 Hour Forecast |
| Charts | [Chart.js 4.5.1](https://www.chartjs.org/) (bundled in `www/lib/chartjs`) |
| AI | [Google Gemini API](https://ai.google.dev/) (`gemini-flash-lite-latest`, with a fallback model when busy) |
| Android build | [Capacitor 8](https://capacitorjs.com/) and Android Studio |

## Project structure

```
weather-dashboard-ai/
├── www/                      # Web app (Capacitor webDir)
│   ├── index.html
│   ├── css/style.css
│   ├── js/script.js
│   ├── js/config.example.js  # API key template (copy to config.js)
│   ├── lib/                  # Ionic and Chart.js, bundled locally
│   └── assets/               # Logo and favicon
├── assets/                   # Source images for the Android icon and splash screen
├── docs/                     # README images
├── screenshots/              # App screenshots for submission
├── ai-conversations/         # AI chat logs used during development
├── capacitor.config.json
└── package.json
```

## Install the APK

1. Copy `WeatherDashboardAI.apk` to an Android phone (for example by sending it to yourself on Telegram or uploading it to Google Drive).
2. Tap the file to open it. If Android says it can't install apps from this source, tap **Settings**, turn on **Allow from this source**, then go back and tap **Install**.
3. If Google Play Protect warns about an unknown app, tap **More details → Install anyway**. This is normal for apps that aren't from the Play Store.
4. Open **Weather Dashboard AI** from the home screen. The phone needs internet for the weather and AI.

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

Then open http://localhost:8100. Switch your browser's dev tools to a phone view for the best preview. VS Code's Live Server works too.

## Build the Android APK

Assignment 2 requires an installable Android APK built with *the mobile development approach taught in the course*. The course teaches Ionic with Capacitor (Topic 1), so this project uses Capacitor 8 and Android Studio.

```bash
npm install                                # first time only
npx cap add android                        # first time only: creates the android/ project
npx cap sync android                       # copy www/ into the Android project (run after every code change)
npx @capacitor/assets generate --android   # app icon and splash screen from assets/
npx cap open android                       # opens the project in Android Studio
```

In Android Studio, go to **Build → Generate App Bundles or APKs → Generate APKs**.

Or build from the command line, as in the course's *Android APK Command Line Guide*:

```bash
cd android
gradlew --stop          # optional: stops old Gradle processes if a build fails with "Access is denied"
gradlew assembleDebug
```

Either way, the APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Assignment checklist

Based on the Assignment 2 brief (sections 1 to 8).

**1. Weather search**
- [x] Place-name input and Search button
- [x] `fetch()` calls to the OpenWeatherMap Current Weather and 5 Day / 3 Hour Forecast APIs for the same location
- [x] Shows the actual location returned by the API
- [x] Loading feedback, plus handling for a location not found or a failed request

**2. Current weather**
- [x] At least 5 weather values from the live response (the location name doesn't count)
- [x] Mobile-style presentation (cards, icons, tiles), with labels and units
- [x] Sunrise and sunset in the searched location's local time

**3. Five-day forecast**
- [x] Uses every 3-hour record across the full 5 days (normally 40)
- [x] Chart.js visualisation of at least one measurement over time
- [x] Intervals in date order, with readable dates, times, labels and units
- [x] Current weather and forecast both refresh on a new search

**4. AI weather assistant**
- [x] Question input, submit button and a clearly organised answer area
- [x] `fetch()` to the AI API with the question, latest location, raw weather data, units and time zone
- [x] Answers based on the supplied data, using the newest location after each search
- [x] Keeps current weather and forecast separate
- [x] Asks the user to search first when there's no weather data yet

**5. Mobile UI and UX**
- [x] Ionic components with a consistent theme (colours, spacing, typography, icons, hierarchy)
- [x] Clear navigation between current weather, forecast and the AI assistant
- [x] Comfortable touch targets, good contrast, readable chart labels, adapts to phone sizes
- [x] Feedback while loading and on success or failure, and still usable after a failed request

**6. Development requirements**
- [x] HTML, CSS, JavaScript and Ionic only, with live API data and no hard-coded values or chart images (no PHP)
- [x] Installable Android APK tested on a handset or emulator

**7. Submission**
- [x] Android APK
- [x] Full source code, enough for the lecturer to run and rebuild the app (including `www/js/config.js` with keys in the submitted copy)
- [ ] Full AI conversations (all prompts and responses)
- [x] At least 3 screenshots: current weather, forecast visualisation, AI question and answer

**8. Before you submit**
- [x] Install the APK and test at least two different towns or cities
- [x] Check there are at least 5 current values, correct units and the actual searched location
- [x] Check the forecast uses the full 3-hour sequence and refreshes on a new search
- [x] Ask the AI about the current weather, local sunrise or sunset, and a forecast period, using the latest location
- [x] Review the UI on a phone-sized screen

## Author

**Muhammad Aizat bin Saidi** · Universiti Utara Malaysia, School of Computing
[![GitHub](https://img.shields.io/badge/GitHub-aizatsaidi-181717?style=flat-square&logo=github)](https://github.com/aizatsaidi)

<sub>Built for STTGK3013 Mobile Web Programming (A261). Weather data © OpenWeatherMap.</sub>
