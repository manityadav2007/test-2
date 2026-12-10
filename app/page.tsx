'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import styles from './page.module.css';

interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  country_code?: string;
}

interface CurrentWeatherData {
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  weather_code: number;
  surface_pressure: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  uv_index: number;
  visibility: number;
}

interface HourlyWeatherData {
  time: string[];
  temperature_2m: number[];
  relative_humidity_2m: number[];
  precipitation_probability: number[];
  weather_code: number[];
}

interface DailyWeatherData {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  sunrise: string[];
  sunset: string[];
  uv_index_max: number[];
  precipitation_probability_max: number[];
}

interface AirQualityData {
  us_aqi?: number;
  pm10?: number;
  pm2_5?: number;
  carbon_monoxide?: number;
  nitrogen_dioxide?: number;
  sulphur_dioxide?: number;
  ozone?: number;
}

interface SavedCity {
  name: string;
  country?: string;
  admin1?: string;
  lat: number;
  lon: number;
}

const DEFAULT_CITY: SavedCity = {
  name: 'New Delhi',
  country: 'India',
  admin1: 'Delhi',
  lat: 28.6139,
  lon: 77.2090,
};

function getWeatherMeta(code: number, isDay: number = 1) {
  if (code === 0) {
    return { label: isDay ? 'Clear Sky' : 'Clear Night', type: 'clear', icon: isDay ? '☀️' : '🌙' };
  }
  if (code >= 1 && code <= 3) {
    return { label: code === 1 ? 'Mainly Clear' : code === 2 ? 'Partly Cloudy' : 'Overcast', type: 'cloudy', icon: isDay ? (code === 1 ? '🌤️' : '⛅') : '☁️' };
  }
  if (code === 45 || code === 48) {
    return { label: 'Foggy Mist', type: 'fog', icon: '🌫️' };
  }
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Rain', type: 'rain', icon: '🌧️' };
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return { label: 'Snowfall', type: 'snow', icon: '❄️' };
  }
  if (code >= 95) {
    return { label: 'Thunderstorm', type: 'thunder', icon: '⛈️' };
  }
  return { label: 'Clear', type: 'clear', icon: isDay ? '☀️' : '🌙' };
}

function getAqiCategory(usAqi: number = 0) {
  if (usAqi <= 50) return { text: 'Good', color: '#10b981', desc: 'Air quality is satisfactory and poses little or no health risk.' };
  if (usAqi <= 100) return { text: 'Moderate', color: '#f59e0b', desc: 'Air quality is acceptable; sensitive individuals may experience slight irritation.' };
  if (usAqi <= 150) return { text: 'Unhealthy for Sensitive Groups', color: '#f97316', desc: 'Members of sensitive groups may experience health effects.' };
  if (usAqi <= 200) return { text: 'Unhealthy', color: '#ef4444', desc: 'Everyone may begin to experience health effects.' };
  if (usAqi <= 300) return { text: 'Very Unhealthy', color: '#8b5cf6', desc: 'Health warnings of emergency conditions for the entire population.' };
  return { text: 'Hazardous', color: '#881337', desc: 'Serious health alert: avoid outdoor exertion.' };
}

export default function WeatherApp() {
  const [city, setCity] = useState<SavedCity>(DEFAULT_CITY);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [current, setCurrent] = useState<CurrentWeatherData | null>(null);
  const [hourly, setHourly] = useState<HourlyWeatherData | null>(null);
  const [daily, setDaily] = useState<DailyWeatherData | null>(null);
  const [airQuality, setAirQuality] = useState<AirQualityData | null>(null);

  const [savedCities, setSavedCities] = useState<SavedCity[]>([]);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load Saved Cities from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('weather_saved_cities');
      if (stored) {
        setSavedCities(JSON.parse(stored));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Geolocation on initial load
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${lat},${lon}&count=1`)
            .then((r) => r.json())
            .then((data) => {
              if (data.results && data.results.length > 0) {
                const r = data.results[0];
                setCity({ name: r.name, country: r.country, admin1: r.admin1, lat, lon });
              } else {
                setCity({ name: 'Current Location', lat, lon });
              }
            })
            .catch(() => {
              setCity({ name: 'Current Location', lat, lon });
            });
        },
        () => {
          setCity(DEFAULT_CITY);
        },
        { timeout: 5000 }
      );
    } else {
      setCity(DEFAULT_CITY);
    }
  }, []);

  // Fetch weather and air quality whenever city coordinates change
  const fetchWeatherData = useCallback(async (lat: number, lon: number) => {
    setLoading(true);
    setError(null);
    try {
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,uv_index,visibility&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto`;
      const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone`;

      const [resW, resA] = await Promise.all([
        fetch(weatherUrl).then((r) => r.json()),
        fetch(aqiUrl).then((r) => r.json()),
      ]);

      if (resW.current) setCurrent(resW.current);
      if (resW.hourly) setHourly(resW.hourly);
      if (resW.daily) setDaily(resW.daily);
      if (resA.current) setAirQuality(resA.current);
    } catch (err: any) {
      setError('Failed to fetch weather data. Please check connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeatherData(city.lat, city.lon);
  }, [city, fetchWeatherData]);

  // Geocoding Autocomplete Search
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setIsSearching(true);
      fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchQuery.trim())}&count=6&language=en&format=json`)
        .then((r) => r.json())
        .then((data) => {
          setSearchResults(data.results || []);
        })
        .catch(() => setSearchResults([]))
        .finally(() => setIsSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Dynamic Canvas Visual Effect (Rain / Snow / Starfield / Rays)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const weatherCode = current?.weather_code ?? 0;
    const isDay = current?.is_day ?? 1;
    const weatherMeta = getWeatherMeta(weatherCode, isDay);

    // Create Particles
    const particleCount = weatherMeta.type === 'rain' ? 120 : weatherMeta.type === 'snow' ? 70 : isDay ? 0 : 60;
    const particles: Array<{ x: number; y: number; speed: number; length?: number; radius?: number; alpha?: number }> = [];

    for (let i = 0; i < particleCount; i++) {
      if (weatherMeta.type === 'rain') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          length: 12 + Math.random() * 15,
          speed: 15 + Math.random() * 10,
        });
      } else if (weatherMeta.type === 'snow') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 1.5 + Math.random() * 3.5,
          speed: 1 + Math.random() * 2,
        });
      } else if (!isDay) {
        // Stars
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height * 0.7,
          radius: 0.8 + Math.random() * 1.8,
          alpha: Math.random(),
          speed: 0.02 + Math.random() * 0.02,
        });
      }
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      if (weatherMeta.type === 'rain') {
        ctx.strokeStyle = 'rgba(180, 220, 255, 0.4)';
        ctx.lineWidth = 1.2;
        particles.forEach((p) => {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + (p.length || 15));
          ctx.stroke();
          p.y += p.speed;
          p.x -= 1.5;
          if (p.y > height) {
            p.y = -20;
            p.x = Math.random() * width;
          }
        });
      } else if (weatherMeta.type === 'snow') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        particles.forEach((p) => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius || 2, 0, Math.PI * 2);
          ctx.fill();
          p.y += p.speed;
          p.x += Math.sin(p.y * 0.02) * 0.8;
          if (p.y > height) {
            p.y = -10;
            p.x = Math.random() * width;
          }
        });
      } else if (!isDay) {
        // Starfield twinkling
        particles.forEach((p) => {
          p.alpha = (p.alpha || 0) + (p.speed || 0.02);
          if (p.alpha! > 1 || p.alpha! < 0.2) p.speed = -(p.speed || 0.02);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.abs(p.alpha! || 0.5)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius || 1, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [current]);

  const convertTemp = (celsius: number) => {
    if (unit === 'F') return Math.round((celsius * 9) / 5 + 32);
    return Math.round(celsius);
  };

  const toggleSaveCity = () => {
    const exists = savedCities.some((c) => c.lat === city.lat && c.lon === city.lon);
    let updated: SavedCity[];
    if (exists) {
      updated = savedCities.filter((c) => !(c.lat === city.lat && c.lon === city.lon));
    } else {
      updated = [...savedCities, city];
    }
    setSavedCities(updated);
    localStorage.setItem('weather_saved_cities', JSON.stringify(updated));
  };

  const weatherMeta = getWeatherMeta(current?.weather_code ?? 0, current?.is_day ?? 1);
  const aqiMeta = getAqiCategory(airQuality?.us_aqi);
  const isSaved = savedCities.some((c) => c.lat === city.lat && c.lon === city.lon);

  // Calculate 24h temp min and max for chart scaling
  const hourly24Temp = hourly?.temperature_2m?.slice(0, 24) || [];
  const hourly24Time = hourly?.time?.slice(0, 24) || [];
  const hourly24Precip = hourly?.precipitation_probability?.slice(0, 24) || [];
  const minTemp = hourly24Temp.length > 0 ? Math.min(...hourly24Temp) : 0;
  const maxTemp = hourly24Temp.length > 0 ? Math.max(...hourly24Temp) : 30;
  const tempRange = Math.max(maxTemp - minTemp, 1);

  // Generate SVG Points for Hourly Chart
  const chartWidth = 700;
  const chartHeight = 120;
  const points = hourly24Temp.map((t, idx) => {
    const x = (idx / (hourly24Temp.length - 1)) * chartWidth;
    const y = chartHeight - 15 - ((t - minTemp) / tempRange) * (chartHeight - 35);
    return { x, y, temp: t, time: hourly24Time[idx], precip: hourly24Precip[idx] };
  });

  const pointsString = points.map((p) => `${p.x},${p.y}`).join(' ');
  const fillPath = points.length > 0 ? `M 0,${chartHeight} L ${pointsString} L ${chartWidth},${chartHeight} Z` : '';

  return (
    <div className={`${styles.root} ${current?.is_day === 0 ? styles.nightTheme : styles.dayTheme}`}>
      {/* Canvas backdrop for atmospheric particles */}
      <canvas ref={canvasRef} className={styles.canvasBackdrop} />

      <div className={styles.contentShell}>
        {/* Header Bar */}
        <header className={styles.header}>
          <div className={styles.brandTitle}>
            <span className={styles.brandBadge}>LIVE</span>
            <h1>ATMOS<span className={styles.accentText}>WEATHER</span></h1>
          </div>

          {/* Search Box */}
          <div className={styles.searchWrapper}>
            <div className={styles.searchInputGroup}>
              <svg className={styles.searchIcon} viewBox=