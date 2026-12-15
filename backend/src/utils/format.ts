export function formatPages(start: number | null, end: number | null) {
  if (start === null) {
    return null;
  }

  return end !== null && end !== start ? `pp. ${start}–${end}` : `p. ${start}`;
}
