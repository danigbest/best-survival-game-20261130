// The clock: day length, dusk, night, and the weather that rides on top.
// Everything visual about light reads from here; nothing here draws.
import { DAY_LENGTH, DAY_START_HOUR, DUSK_START, NIGHT_START } from './config.js';
import { clamp, mulberry32, pick } from './random.js';

export const WEATHER_CLEAR = 'clear';
export const WEATHER_DRIZZLE = 'drizzle';
export const WEATHER_RAIN = 'rain';
export const WEATHER_FOG = 'fog';

export function createClock() {
  return { day: 1, t: 8, weather: WEATHER_CLEAR, weatherSeed: 1 };
}

/** Seconds into the current day, 0 at dawn. */
export function clockSeconds(clock) {
  return clock.t;
}

export function isNight(clock) {
  return clock.t >= NIGHT_START;
}

export function isDusk(clock) {
  return clock.t >= DUSK_START && clock.t < NIGHT_START;
}

/** Hour of day on a 24h dial, for the HUD clock. */
export function clockHour(clock) {
  const hours = DAY_START_HOUR + (clock.t / DAY_LENGTH) * 24;
  return hours >= 24 ? hours - 24 : hours;
}

/**
 * How dark the world is, 0 in bright daylight to 1 in deep night.
 * Dawn and dusk ramp smoothly; night holds near full dark.
 */
export function darkness(clock) {
  const t = clock.t;
  if (t < 10) return 0.28 * (1 - t / 10);
  if (t < DUSK_START) return 0;
  if (t < NIGHT_START) return ((t - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.82;
  return 0.82 + 0.1 * Math.sin((t - NIGHT_START) * 0.11);
}

/** Sky tint over the world: warm at dusk, cold blue at night. */
export function skyTint(clock) {
  if (isNight(clock)) return { r: 8, g: 14, b: 42 };
  if (isDusk(clock)) {
    const k = (clock.t - DUSK_START) / (NIGHT_START - DUSK_START);
    return { r: Math.round(120 + 60 * k), g: Math.round(50 - 20 * k), b: Math.round(20 + 10 * k) };
  }
  if (clock.t < 10) return { r: 255, g: 190, b: 150 };
  return { r: 120, g: 170, b: 255 };
}

/** Roll the day's weather from the day number, so a seed replays the same sky. */
export function rollWeather(clock, seed) {
  const rng = mulberry32(seed * 7919 + clock.day * 131);
  clock.weather = pick(rng, [WEATHER_CLEAR, WEATHER_CLEAR, WEATHER_DRIZZLE, WEATHER_RAIN, WEATHER_FOG]);
  clock.weatherSeed = Math.floor(rng() * 1e9);
}

/** Advance the clock; returns true when a new day dawns. */
export function tickClock(clock, dt, seed) {
  clock.t += dt;
  if (clock.t >= DAY_LENGTH) {
    clock.t -= DAY_LENGTH;
    clock.day += 1;
    rollWeather(clock, seed);
    return true;
  }
  return false;
}

export function weatherLabel(clock) {
  if (clock.weather === WEATHER_RAIN) return 'Rain';
  if (clock.weather === WEATHER_DRIZZLE) return 'Drizzle';
  if (clock.weather === WEATHER_FOG) return 'Fog';
  return 'Clear';
}

export function lightLevel(clock) {
  return clamp(1 - darkness(clock), 0.08, 1);
}
