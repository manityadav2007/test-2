/**
 * Aetheris Meteorological Cockpit - Core Engine
 * Real-Time Weather, Air Quality, MapLibre 3D Globe & RainViewer Radar
 */

// --- State Management ---
const state = {
  lat: 28.6139,
  lon: 77.2090,
  cityName: 'New Delhi',
  country: 'India',
  unitGroup: 'metric', // 'metric' (°C, km/h) or 'imperial' (°F, mph)
  weatherData: null,
  airQualityData: null,
  radarData: null,
  radarFrames: [],
  currentRadarFrameIndex: 0,
  radarInterval: null,
  isRadarPlaying: false,
  activeMapLayer: 'radar', // 'radar', 'wind', 'temp'
  windSpeedKmh: 12,
  windDeg: 180,
  weatherCode: 0,
};

let map = null;
let particleCanvas = null;
let particleCtx = null;
let particleAnimationId = null;
let particles = [];
let searchDebounceTimer = null;

// WMO Weather Interpretation Codes Map
const WMO_CODES = {
  0: { label: 'Clear Sky', icon: 'fa-sun text-amber-400' },
  1: { label: 'Mainly Clear', icon: 'fa-cloud-sun text-amber-300' },
  2: { label: 'Partly Cloudy', icon: 'fa-cloud-sun text-blue-300' },
  3: { label: 'Overcast', icon: 'fa-cloud text-gray-300' },
  45: { label: 'Fog', icon: 'fa-smog text-gray-400' },
  48: { label: 'Depositing Rime Fog', icon: 'fa-smog text-gray-400' },
  51: { label: 'Light Drizzle', icon: 'fa-cloud-rain text-cyan-300' },
  53: { label: 'Moderate Drizzle', icon: 'fa-cloud-rain text-cyan-400' },
  55: { label: 'Dense Drizzle', icon: 'fa-cloud-showers-heavy text-cyan-500' },
  61: { label: 'Slight Rain', icon: 'fa-cloud-sun-rain text-blue-400' },
  63: { label: 'Moderate Rain', icon: 'fa-cloud-rain text-blue-500' },
  65: { label: 'Heavy Rain', icon: 'fa-cloud-showers-heavy text-blue-600' },
  71: { label: 'Slight Snow', icon: 'fa-snowflake text-indigo-200' },
  73: { label: 'Moderate Snow', icon: 'fa-snowflake text-indigo-300' },
  75: { label: 'Heavy Snow', icon: 'fa-snowflake text-white' },
  80: { label: 'Slight Rain Showers', icon: 'fa-cloud-showers-water text-blue-400' },
  81: { label: 'Moderate Rain Showers', icon: 'fa-cloud-showers-water text-blue-500' },
  82: { label: 'Violent Rain Showers', icon: 'fa-cloud-showers-heavy text-blue-700' },
  95: { label: 'Thunderstorm', icon: 'fa-bolt-lightning text-yellow-400' },
  96: { label: 'Thunderstorm & Hail', icon: 'fa-cloud-bolt text-yellow-500' },
  99: { label: 'Heavy Thunderstorm', icon: 'fa-cloud-bolt text-red-500' }
};

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initSearchInput();
  initMap();
  initParticleCanvas();
  fetchWeatherData(state.lat, state.lon, state.cityName, state.country);
});

// --- UTC Clock ---
function initClock() {
  const clockEl = document.getElementById('utcTimeClock');
  const updateTime = () => {
    const now = new Date();
    const utcString = now.toISOString().substring(11, 19) + ' UTC';
    if (clockEl) clockEl.textContent = utcString;
  };
  updateTime();
  setInterval(updateTime, 1000);
}

// --- Search & Autocomplete ---
function initSearchInput() {
  const input = document.getElementById('citySearchInput');
  const dropdown = document.getElementById('searchDropdown');

  if (!input || !dropdown) return;

  input.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    clearTimeout(searchDebounceTimer);

    if (query.length < 2) {
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }

    searchDebounceTimer = setTimeout(() => {
      fetchGeocoding(query);
    }, 300);
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

async function fetchGeocoding(query) {
  const dropdown = document.getElementById('searchDropdown');
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      dropdown.innerHTML = `<div class="p-3 text-xs text-gray-400 font-mono">No matching locations found</div>`;
      dropdown.classList.remove('hidden');
      return;
    }

    dropdown.innerHTML = data.results.map(item => `
      <div class="search-item flex items-center justify-between text-xs text-gray-200 hover:text-white" onclick="selectLocation(${item.latitude}, ${item.longitude}, '${escapeString(item.name)}', '${escapeString(item.country || '')}')">
        <div>
          <span class="font-medium text-white">${item.name}</span>
          <span class="text-gray-400 ml-1 text-[11px]">${item.admin1 ? item.admin1 + ', ' : ''}${item.country || ''}</span>
        </div>
        <span class="text-[10px] font-mono text-gray-400">${item.latitude.toFixed(2)}°, ${item.longitude.toFixed(2)}°</span>
      </div>
    `).join('');
    dropdown.classList.remove('hidden');
  } catch (err) {
    console.error('Geocoding error:', err);
  }
}

function escapeString(str) {
  return str.replace(/'/g, "\\'");
}

function selectLocation(lat, lon, name, country) {
  state.lat = lat;
  state.lon = lon;
  state.cityName = name;
  state.country = country;

  const input = document.getElementById('citySearchInput');
  const dropdown = document.getElementById('searchDropdown');
  if (input) input.value = `${name}${country ? ', ' + country : ''}`;
  if (dropdown) dropdown.classList.add('hidden');

  // Fly Map Camera
  if (map) {
    map.flyTo({
      center: [lon, lat],
      zoom: 9,
      pitch: 45,
      speed: 1.2,
      curve: 1.4
    });
  }

  fetchWeatherData(lat, lon, name, country);
}

function useCurrentLocation() {
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by your browser.');
    return;
  }

  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${lat},${lon}&count=1&language=en&format=json`);
      const data = await res.json();
      const place = data.results && data.results[0] ? data.results[0] : { name: 'Current Location', country: '' };
      selectLocation(lat, lon, place.name, place.country);
    } catch (e) {
      selectLocation(lat, lon, 'Current Location', '');
    }
  }, (err) => {
    alert('Unable to retrieve location: ' + err.message);
  });
}

// --- Fetch Open-Meteo Weather Data ---
async function fetchWeatherData(lat, lon, cityName, country) {
  try {
    // Weather Forecast API
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum&timezone=auto`;
    
    // Air Quality API
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,ozone`;

    const [weatherRes, aqRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(aqUrl)
    ]);

    state.weatherData = await weatherRes.json();
    state.airQualityData = await aqRes.json();

    // Update Wind and Weather variables for Particles
    if (state.weatherData && state.weatherData.current) {
      state.windSpeedKmh = state.weatherData.current.wind_speed_10m || 10;
      state.windDeg = state.weatherData.current.wind_direction_10m || 180;
      state.weatherCode = state.weatherData.current.weather_code || 0;
    }

    renderUI();
  } catch (err) {
    console.error('Error fetching weather data:', err);
  }
}

// --- MapLibre GL 3D Map Setup ---
function initMap() {
  map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {
        'carto-dark': {
          type: 'raster',
          tiles: [
            'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
            'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
            'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
            'https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
          ],
          tileSize: 256,
          attribution: '&copy; OpenStreetMap &copy; CARTO'
        }
      },
      layers: [
        {
          id: 'carto-dark-layer',
          type: 'raster',
          source: 'carto-dark',
          minzoom: 0,
          maxzoom: 19
        }
      ]
    },
    center: [state.lon, state.lat],
    zoom: 7,
    pitch: 40,
    bearing: -10
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

  map.on('load', () => {
    initRainViewerRadar();
  });
}

// --- RainViewer Radar Layer Integration ---
async function initRainViewerRadar() {
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    state.radarData = await res.json();

    if (!state.radarData || !state.radarData.radar || !state.radarData.radar.past) return;

    state.radarFrames = [
      ...(state.radarData.radar.past || []),
      ...(state.radarData.radar.nowcast || [])
    ];

    if (state.radarFrames.length === 0) return;

    // Add Radar Raster Sources & Layers to MapLibre
    const host = state.radarData.host || 'https://tilecache.rainviewer.com';
    
    // Create a source/layer for each frame
    state.radarFrames.forEach((frame, idx) => {
      const sourceId = `rainviewer-src-${idx}`;
      const layerId = `rainviewer-layer-${idx}`;
      const tilePath = `${host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;

      if (!map.getSource(sourceId)) {
        map.addSource(sourceId, {
          type: 'raster',
          tiles: [tilePath],
          tileSize: 256
        });

        map.addLayer({
          id: layerId,
          type: 'raster',
          source: sourceId,
          paint: {
            'raster-opacity': idx === state.radarFrames.length - 1 ? 0.75 : 0,
            'raster-opacity-transition': { duration: 150 }
          }
        });
      }
    });

    state.currentRadarFrameIndex = state.radarFrames.length - 1;
    updateRadarSliderUI();
  } catch (err) {
    console.error('RainViewer Radar API Error:', err);
  }
}

function showRadarFrame(index) {
  if (!state.radarFrames || state.radarFrames.length === 0) return;
  index = Math.max(0, Math.min(index, state.radarFrames.length - 1));
  state.currentRadarFrameIndex = index;

  state.radarFrames.forEach((_, idx) => {
    const layerId = `rainviewer-layer-${idx}`;
    if (map && map.getLayer(layerId)) {
      map.setPaintProperty(layerId, 'raster-opacity', idx === index ? 0.75 : 0);
    }
  });

  updateRadarSliderUI();
}

function updateRadarSliderUI() {
  const slider = document.getElementById('radarSlider');
  const timestampLabel = document.getElementById('radarTimestampLabel');
  
  if (!state.radarFrames || state.radarFrames.length === 0) return;
  const frame = state.radarFrames[state.currentRadarFrameIndex];
  
  if (slider) {
    slider.max = state.radarFrames.length - 1;
    slider.value = state.currentRadarFrameIndex;
  }

  if (timestampLabel && frame) {
    const date = new Date(frame.time * 1000);
    timestampLabel.textContent = `${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${date.toLocaleDateString()})`;
  }
}

// Radar Slider Scrubber Event
document.addEventListener('DOMContentLoaded', () => {
  const slider = document.getElementById('radarSlider');
  if (slider) {
    slider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      showRadarFrame(val);
    });
  }
});

function toggleRadarPlay() {
  const playBtnIcon = document.getElementById('radarPlayIcon');
  if (state.isRadarPlaying) {
    clearInterval(state.radarInterval);
    state.isRadarPlaying = false;
    if (playBtnIcon) playBtnIcon.className = 'fa-solid fa-play text-xs';
  } else {
    state.isRadarPlaying = true;
    if (playBtnIcon) playBtnIcon.className = 'fa-solid fa-pause text-xs';
    state.radarInterval = setInterval(() => {
      let nextIndex = state.currentRadarFrameIndex + 1;
      if (nextIndex >= state.radarFrames.length) nextIndex = 0;
      showRadarFrame(nextIndex);
    }, 600);
  }
}

// --- Map Layer Switcher Pills ---
function setMapLayer(layerType, btnEl) {
  document.querySelectorAll('.map-layer-btn').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');
  state.activeMapLayer = layerType;

  if (layerType === 'radar') {
    state.radarFrames.forEach((_, idx) => {
      const layerId = `rainviewer-layer-${idx}`;
      if (map && map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', 'visible');
      }
    });
  } else {
    // Hide radar for non-radar modes
    state.radarFrames.forEach((_, idx) => {
      const layerId = `rainviewer-layer-${idx}`;
      if (map && map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', 'none');
      }
    });
  }
}

// --- HTML5 Canvas Dynamic Wind/Particle Overlay ---
function initParticleCanvas() {
  particleCanvas = document.getElementById('weatherParticleCanvas');
  if (!particleCanvas) return;
  particleCtx = particleCanvas.getContext('2d');

  const resizeCanvas = () => {
    particleCanvas.width = particleCanvas.clientWidth;
    particleCanvas.height = particleCanvas.clientHeight;
    createParticles();
  };

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  animateParticles();
}

function createParticles() {
  particles = [];
  const count = Math.min(120, Math.floor((particleCanvas.width * particleCanvas.height) / 10000));
  
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * particleCanvas.width,
      y: Math.random() * particleCanvas.height,
      length: Math.random() * 20 + 10,
      speed: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.2
    });
  }
}

function animateParticles() {
  if (!particleCtx || !particleCanvas) return;
  particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);

  const rad = (state.windDeg - 90) * (Math.PI / 180);
  const speedMultiplier = Math.max(0.5, state.windSpeedKmh / 15);
  const vx = Math.cos(rad) * speedMultiplier;
  const vy = Math.sin(rad) * speedMultiplier;

  // Determine particle style based on weather code
  const isRain = [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(state.weatherCode);
  const isSnow = [71, 73, 75, 85, 86].includes(state.weatherCode);

  particleCtx.lineWidth = isRain ? 1.5 : 1;

  particles.forEach(p => {
    p.x += vx * p.speed;
    p.y += vy * p.speed;

    if (p.x < 0) p.x = particleCanvas.width;
    if (p.x > particleCanvas.width) p.x = 0;
    if (p.y < 0) p.y = particleCanvas.height;
    if (p.y > particleCanvas.height) p.y = 0;

    particleCtx.beginPath();
    if (isSnow) {
      particleCtx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
      particleCtx.arc(p.x, p.y, Math.random() * 2 + 1, 0, Math.PI * 2);
      particleCtx.fill();
    } else {
      particleCtx.strokeStyle = isRain ? `rgba(56, 189, 248, ${p.opacity})` : `rgba(148, 163, 184, ${p.opacity * 0.5})`;
      particleCtx.moveTo(p.x, p.y);
      particleCtx.lineTo(p.x - vx * p.length * 0.5, p.y - vy * p.length * 0.5);
      particleCtx.stroke();
    }
  });

  particleAnimationId = requestAnimationFrame(animateParticles);
}

// --- UI Rendering Engine ---
function renderUI() {
  if (!state.weatherData || !state.weatherData.current) return;

  const cur = state.weatherData.current;
  const daily = state.weatherData.daily || {};
  const isMetric = state.unitGroup === 'metric';

  // Temperature Unit conversion
  const formatTemp = (val) => {
    if (val === undefined || val === null) return '--°';
    const res = isMetric ? val : (val * 9/5) + 32;
    return `${Math.round(res)}°`;
  };

  const formatSpeed = (valKmh) => {
    if (valKmh === undefined) return '--';
    return isMetric ? `${Math.round(valKmh)} km/h` : `${Math.round(valKmh * 0.621371)} mph`;
  };

  // Header & City Data
  document.getElementById('currentCountry').textContent = state.country || 'LOCATION';
  document.getElementById('cityName').textContent = state.cityName;
  document.getElementById('currentCoords').textContent = `Lat: ${state.lat.toFixed(2)}°, Lon: ${state.lon.toFixed(2)}°`;
  document.getElementById('currentTemp').textContent = formatTemp(cur.temperature_2m);
  document.getElementById('feelsLikeTemp').textContent = formatTemp(cur.apparent_temperature);

  // Weather Condition Label & Icon
  const codeInfo = WMO_CODES[cur.weather_code] || { label: 'Clear', icon: 'fa-sun text-amber-400' };
  document.getElementById('currentCondition').innerHTML = `<i class="fa-solid ${codeInfo.icon} mr-1.5"></i> ${codeInfo.label}`;

  // Air Quality HUD
  if (state.airQualityData && state.airQualityData.current) {
    const aqi = state.airQualityData.current.us_aqi || 35;
    document.getElementById('aqiValue').textContent = aqi;
    
    let aqiText = 'Good';
    let aqiBg = 'bg-emerald-500/20 text-emerald-300';
    if (aqi > 50 && aqi <= 100) { aqiText = 'Moderate'; aqiBg = 'bg-yellow-500/20 text-yellow-300'; }
    else if (aqi > 100 && aqi <= 150) { aqiText = 'Unhealthy (SG)'; aqiBg = 'bg-orange-500/20 text-orange-300'; }
    else if (aqi > 150) { aqiText = 'Unhealthy'; aqiBg = 'bg-red-500/20 text-red-300'; }
    
    const aqiLabelEl = document.getElementById('aqiLabel');
    aqiLabelEl.textContent = aqiText;
    aqiLabelEl.className = `text-xs px-2 py-0.5 rounded font-sans ${aqiBg}`;
  }

  // Environmental Metrics
  document.getElementById('windSpeed').textContent = formatSpeed(cur.wind_speed_10m);
  document.getElementById('windDirection').textContent = `Direction: ${getWindCardinal(cur.wind_direction_10m)} (${cur.wind_direction_10m}°)`;
  document.getElementById('humidityVal').textContent = `${cur.relative_humidity_2m}%`;
  document.getElementById('dewPoint').textContent = `Dew point: ${formatTemp(cur.temperature_2m - ((100 - cur.relative_humidity_2m) / 5))}`;
  document.getElementById('pressureVal').textContent = `${Math.round(cur.surface_pressure || 1013)} hPa`;

  // UV Index
  const uvMax = daily.uv_index_max ? daily.uv_index_max[0] : 4.5;
  document.getElementById('uvVal').textContent = uvMax.toFixed(1);
  let uvStatus = 'Low';
  if (uvMax >= 3 && uvMax < 6) uvStatus = 'Moderate';
  else if (uvMax >= 6 && uvMax < 8) uvStatus = 'High';
  else if (uvMax >= 8) uvStatus = 'Very High';
  document.getElementById('uvLabel').textContent = uvStatus;

  // Sunrise & Sunset
  if (daily.sunrise && daily.sunset) {
    document.getElementById('sunriseTime').textContent = daily.sunrise[0].substring(11, 16);
    document.getElementById('sunsetTime').textContent = daily.sunset[0].substring(11, 16);
  }

  // Render 24-Hour Temperature Curve Canvas Chart
  renderHourlyChart();

  // Render 7-Day Forecast Matrix
  renderDailyForecast();
}

// Cardinal Direction Helper
function getWindCardinal(deg) {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return directions[Math.round(deg / 22.5) % 16];
}

// --- Canvas 24-Hour Temperature Curve Chart ---
function renderHourlyChart() {
  const canvas = document.getElementById('hourlyTempChart');
  if (!canvas || !state.weatherData || !state.weatherData.hourly) return;

  const ctx = canvas.getContext('2d');
  const hourly = state.weatherData.hourly;
  const temps = hourly.temperature_2m.slice(0, 24);
  const times = hourly.time.slice(0, 24);
  const isMetric = state.unitGroup === 'metric';

  // Convert temps if imperial
  const convertedTemps = temps.map(t => isMetric ? t : (t * 9/5) + 32);

  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;

  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const minTemp = Math.min(...convertedTemps) - 2;
  const maxTemp = Math.max(...convertedTemps) + 2;
  const tempRange = maxTemp - minTemp || 1;

  const padding = 20;
  const stepX = (width - padding * 2) / (convertedTemps.length - 1);

  // Draw Grid Lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, height - padding);
  ctx.lineTo(width - padding, height - padding);
  ctx.stroke();

  // Draw Gradient Path under temperature curve
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
  gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

  ctx.beginPath();
  convertedTemps.forEach((t, i) => {
    const x = padding + i * stepX;
    const y = height - padding - ((t - minTemp) / tempRange) * (height - padding * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  // Smooth Bezier Curve
  ctx.lineTo(width - padding, height - padding);
  ctx.lineTo(padding, height - padding);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Draw Smooth Line
  ctx.beginPath();
  convertedTemps.forEach((t, i) => {
    const x = padding + i * stepX;
    const y = height - padding - ((t - minTemp) / tempRange) * (height - padding * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Draw Selected Temperature Points
  convertedTemps.forEach((t, i) => {
    if (i % 4 === 0) {
      const x = padding + i * stepX;
      const y = height - padding - ((t - minTemp) / tempRange) * (height - padding * 2);
      
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#60a5fa';
      ctx.fill();
      ctx.strokeStyle = '#0b0f17';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Label
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px JetBrains Mono';
      ctx.textAlign = 'center';
      const hourStr = times[i].substring(11, 16);
      ctx.fillText(`${Math.round(t)}°`, x, y - 8);
      ctx.fillText(hourStr, x, height - 4);
    }
  });
}

// --- 7-Day Forecast Rendering ---
function renderDailyForecast() {
  const container = document.getElementById('dailyForecastList');
  if (!container || !state.weatherData || !state.weatherData.daily) return;

  const daily = state.weatherData.daily;
  const dates = daily.time;
  const isMetric = state.unitGroup === 'metric';

  const formatTemp = (val) => {
    const res = isMetric ? val : (val * 9/5) + 32;
    return `${Math.round(res)}°`;
  };

  container.innerHTML = dates.slice(0, 7).map((dateStr, idx) => {
    const date = new Date(dateStr);
    const dayName = idx === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' });
    const code = daily.weather_code[idx];
    const codeInfo = WMO_CODES[code] || { label: 'Clear', icon: 'fa-sun text-amber-400' };
    const min = daily.temperature_2m_min[idx];
    const max = daily.temperature_2m_max[idx];
    const precip = daily.precipitation_sum[idx] || 0;

    return `
      <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-obsidian-800/80 transition text-xs border border-transparent hover:border-white/[0.05]">
        <div class="w-20 font-medium text-white font-mono">${dayName}</div>
        <div class="flex items-center space-x-2 text-gray-300 w-32">
          <i class="fa-solid ${codeInfo.icon} text-sm w-5 text-center"></i>
          <span class="text-[11px] truncate">${codeInfo.label}</span>
        </div>
        <div class="flex items-center space-x-2 font-mono">
          <span class="text-gray-400">${formatTemp(min)}</span>
          <div class="w-16 h-1.5 bg-obsidian-700 rounded-full overflow-hidden relative">
            <div class="absolute top-0 bottom-0 bg-gradient-to-r from-blue-500 to-amber-500 rounded-full" style="left: 10%; right: 10%;"></div>
          </div>
          <span class="text-white font-semibold">${formatTemp(max)}</span>
        </div>
      </div>
    `;
  }).join('');
}

// --- Unit Toggle (°C / km/h <-> °F / mph) ---
function toggleUnits() {
  state.unitGroup = state.unitGroup === 'metric' ? 'imperial' : 'metric';
  const btn = document.getElementById('unitToggleBtn');
  if (btn) {
    btn.textContent = state.unitGroup === 'metric' ? '°C / km/h' : '°F / mph';
  }
  renderUI();
}
