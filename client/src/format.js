export function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function excerpt(body) {
  const flat = String(body || '').replace(/\s+/g, ' ').trim();
  if (!flat) return 'Empty note';
  if (flat.length <= 88) return flat;
  return `${flat.slice(0, 85).trimEnd()}…`;
}
