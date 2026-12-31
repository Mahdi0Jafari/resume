const format = new Intl.RelativeTimeFormat('fa', { numeric: 'auto' })
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60],
]

export function ago(iso: string) {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  for (const [unit, size] of STEPS) {
    if (seconds >= size) return format.format(-Math.floor(seconds / size), unit)
  }
  return 'همین الان'
}
