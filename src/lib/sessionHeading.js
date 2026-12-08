/** Title for a history day. The date is not repeated when it is already the title. */
export function sessionHeading({ name, programLabel, dateLabel }) {
  const title = (name || '').trim() || programLabel || dateLabel;
  return { title, dateLabel: title === dateLabel ? '' : dateLabel };
}
