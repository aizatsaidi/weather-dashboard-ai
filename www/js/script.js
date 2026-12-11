// Weather Dashboard AI — main app logic
// Sections: 1 Weather Search, 2 Current Weather, 3 Forecast Chart, 4 AI Assistant

if (typeof CONFIG === 'undefined') {
  console.error('Missing www/js/config.js — copy config.example.js to config.js and add your API keys.');
}

// ---------- Step 2: make the Search button respond ----------

// 1. Find the elements on the page using their ids
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const result = document.getElementById('result');

// 2. Run handleSearch() when the Search button is tapped
searchBtn.addEventListener('click', handleSearch);

// 3. Read what the user typed and show it in the result area
function handleSearch() {
  const city = (cityInput.value || '').trim(); // .trim() removes extra spaces

  if (city === '') {
    result.textContent = 'Please type a town or city first.';
    return; // stop here, nothing to search
  }

  result.textContent = 'You searched for: ' + city;
}
