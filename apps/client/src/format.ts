// How times and rates are worded. A quick game counts in seconds and a slow
// one in hours, so nothing here assumes a unit.

/** Time left as m:ss, or h:mm:ss from an hour up, for countdowns. */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const tail = `${String(minutes % 60).padStart(minutes >= 60 ? 2 : 1, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return minutes >= 60 ? `${Math.floor(minutes / 60)}:${tail}` : tail;
}

const count = (value: number, unit: string) => {
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${unit}${rounded === 1 ? '' : 's'}`;
};

/** A length of time in words, such as "8 seconds" or "1.5 hours". */
export function formatSpan(ms: number): string {
  const seconds = ms / 1000;
  if (seconds < 90) return count(seconds, 'second');
  if (seconds < 90 * 60) return count(seconds / 60, 'minute');
  if (seconds < 36 * 3600) return count(seconds / 3600, 'hour');
  return count(seconds / 86_400, 'day');
}

/** What comes in or goes out, per minute, or per hour in a slow game. */
export function formatRate(perSecond: number): string {
  const tidy = (value: number) => String(value >= 100 ? Math.round(value) : Math.round(value * 10) / 10);
  const [sign, size] = [perSecond < 0 ? '−' : '+', Math.abs(perSecond)];
  if (size < 1e-9 || size * 60 >= 0.5) return `${size < 1e-9 ? '+' : sign}${tidy(size * 60)}/min`;
  return `${sign}${tidy(size * 3600)}/h`;
}

/** What a system pays at a server's pace, in words. The unit goes by the pace alone, so that any two systems can be compared. */
export function formatPay(perSecond: number, pace: number): string {
  const [seconds, unit] = pace < 120 ? [60, 'a minute'] : [3600, 'an hour'];
  const pay = Math.round(((perSecond * seconds) / pace) * 10) / 10;
  return `${pay} ${pay === 1 ? 'credit' : 'credits'} ${unit}`;
}

/** How long ago something happened, in a few words. */
export function formatAgo(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
