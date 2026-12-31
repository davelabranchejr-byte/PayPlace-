import { isNeighborhoodNight } from './neighborhood-time.mjs';

export function neighborhoodFireworksWindow(date, dark = isNeighborhoodNight(date)) {
  if (!dark) return null;
  if (date.getMonth() === 11 && date.getDate() === 31) return 'midnight';
  if (date.getMonth() === 0 && date.getDate() === 1 && date.getHours() < 12) return 'replay';
  return null;
}

export function neighborhoodMidnight(date) {
  if (neighborhoodFireworksWindow(date) !== 'midnight') return null;
  return new Date(date.getFullYear() + 1, 0, 1, 0, 0, 0, 0).getTime();
}

export function scheduleNeighborhoodMidnight(target, run, clock = { now: Date.now, schedule: setTimeout, cancel: clearTimeout }) {
  if (!Number.isFinite(target)) return () => {};
  const delay = target - clock.now();
  if (delay < 0) return () => {};
  const task = clock.schedule(() => {
    const lateness = clock.now() - target;
    if (lateness >= 0 && lateness <= 15000) run(target);
  }, delay);
  return () => clock.cancel(task);
}

// Start the basket during the final ten seconds, not after midnight. A user
// who opens the map during the countdown joins at the correct remaining time.
export const TATE_COUNTDOWN_MS = 10000;
export function scheduleNeighborhoodCountdown(target, run, clock = {now:Date.now,schedule:setTimeout,cancel:clearTimeout}) {
  if(!Number.isFinite(target)) return ()=>{};
  const now=clock.now();
  if(now>target) return ()=>{};
  const task=clock.schedule(()=>{
    const current=clock.now();
    if(current>=target-TATE_COUNTDOWN_MS && current<=target+15000)run(target);
  },Math.max(0,target-TATE_COUNTDOWN_MS-now));
  return ()=>clock.cancel(task);
}


// The approved vertical film includes the complete five-second prelude and
// ten-second sock drop. Start it at :45 so the first burst lands at midnight.
export const JUBILEE_FILM_LEAD_MS = 15000;
export function jubileeFilmOffsetSeconds(deadline, now = Date.now()) {
  if (!Number.isFinite(deadline)) return 0;
  return Math.max(0, (now - (deadline - JUBILEE_FILM_LEAD_MS)) / 1000);
}
export function scheduleNeighborhoodFilm(target, run, clock = {now:Date.now,schedule:setTimeout,cancel:clearTimeout}) {
  if (!Number.isFinite(target) || clock.now() > target) return () => {};
  const task = clock.schedule(() => {
    if (clock.now() >= target - JUBILEE_FILM_LEAD_MS && clock.now() <= target + 15000) run(target);
  }, Math.max(0, target - JUBILEE_FILM_LEAD_MS - clock.now()));
  return () => clock.cancel(task);
}
