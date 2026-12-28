let offset = 0;
let stamp = 0;

/** Milissegundos desde a meia-noite em Viena, com horário de verão resolvido pelo próprio navegador. */
export function viennaMs(now = Date.now()) {
  if (now - stamp > 30000) {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Vienna", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(now);
    const v = (t: string) => Number(p.find((x) => x.type === t)!.value);
    offset = (v("hour") * 3600 + v("minute") * 60 + v("second")) * 1000 - (now - (now % 1000));
    stamp = now;
  }
  const day = 86400000;
  return (((now + offset) % day) + day) % day;
}

/** Fase da lua: 0 nova, 0,5 cheia. */
export function moonPhase(now = Date.now()) {
  const synodic = 29.530588853;
  const days = (now - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  return ((days % synodic) + synodic) % synodic / synodic;
}

export const LAUNCH = Date.UTC(2027, 2, 20, 20, 25);
export const nightsLeft = (now = Date.now()) => Math.max(0, Math.ceil((LAUNCH - now) / 86400000));
