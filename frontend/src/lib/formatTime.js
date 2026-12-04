function parseTimestamp(value) {
  if (!value) return null
  if (value instanceof Date) return value
  const str = String(value).trim()
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(str)
  const normalized = hasZone ? str : `${str.replace(' ', 'T')}Z`
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateTime(isoString) {
  const date = parseTimestamp(isoString)
  if (!date) return isoString ? String(isoString) : ''
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatTimeOnly(isoString) {
  const date = parseTimestamp(isoString)
  if (!date) return isoString ? String(isoString) : ''
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}