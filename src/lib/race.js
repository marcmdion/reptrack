/** Change this when the next race is booked. dateId is a local calendar day. */
export const RACE = {
  name: 'Canterbury Half Marathon',
  dateId: '2026-12-13',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function daysUntilDate(todayId, dateId) {
  const utc = (id) => {
    const [y, m, d] = id.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(dateId) - utc(todayId)) / 86400000);
}

export function formatRaceDate(dateId) {
  const [y, m, d] = dateId.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS[dt.getDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/**
 * Null after race day. Race week is the 7 days ending on race day (days 0 through 6).
 */
export function raceCard(todayId, race = RACE) {
  const days = daysUntilDate(todayId, race.dateId);
  if (days < 0) return null;
  const raceWeek = days <= 6;
  return {
    days,
    raceWeek,
    tip: raceWeek ? 'Keep legs fresh' : '',
    text: `${race.name} · ${formatRaceDate(race.dateId)} · ${days} ${days === 1 ? 'day' : 'days'} to go`,
  };
}
