const { setWeather } = require('./state');

async function fetchWeatherRisk() {
  const key = process.env.WEATHER_API_KEY;
  if (!key || key === 'your_weather_key_here') {
    // No key configured — return a safe default so startup doesn't fail
    const fallback = { condition: 'Unknown', risk_signal: 'normal' };
    setWeather(fallback);
    return fallback;
  }

  const response = await fetch(
    `https://api.openweathermap.org/data/2.5/weather?q=Chennai&appid=${key}&units=metric`
  );

  if (!response.ok) throw new Error(`Weather API ${response.status}`);

  const data = await response.json();
  const risk = data.weather[0].main === 'Thunderstorm' || data.wind.speed > 15
    ? 'elevated'
    : 'normal';

  const result = { condition: data.weather[0].main, risk_signal: risk };
  setWeather(result);
  return result;
}

// Refresh every 5 minutes in the background
function startWeatherRefresh(intervalMs = 5 * 60 * 1000) {
  setInterval(async () => {
    try { await fetchWeatherRisk(); }
    catch (err) { console.warn('[weather] refresh failed:', err.message); }
  }, intervalMs);
}

module.exports = { fetchWeatherRisk, startWeatherRefresh };
