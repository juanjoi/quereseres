import type { Color, Status } from '#shared/schemas'

export const STATUS_NAMES: Record<Status, string> = {
  TODO: 'Por hacer',
  IN_PROGRESS: 'En curso',
  DONE: 'Hecho',
}

export const COLOR_NAMES: Record<Color, string> = {
  red: 'Rojo',
  orange: 'Naranja',
  amber: 'Ámbar',
  green: 'Verde',
  teal: 'Turquesa',
  blue: 'Azul',
  indigo: 'Índigo',
  purple: 'Morado',
  pink: 'Rosa',
  gray: 'Gris',
}

/** Days the Done column shows by default (RF-18). */
export const DONE_DAYS = 14

const dateTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' })
const relative = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })

/** Dates are stored in UTC and shown in local time. */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}

export function formatRelative(iso: string, now = Date.now()): string {
  const seconds = (new Date(iso).getTime() - now) / 1000
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86400], ['hour', 3600], ['minute', 60]]
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
  }
  return 'ahora mismo'
}

export function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString()
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : name.trim().slice(0, 2)
  return letters.toUpperCase()
}

/** Inline style that colours a chip or avatar from the palette. */
export function colorStyle(color: Color): Record<string, string> {
  return { '--chip-bg': `var(--${color}-bg)`, '--chip-fg': `var(--${color}-fg)` }
}

export const STATUS_EMOJI: Record<Status, string> = {
  TODO: '📝',
  IN_PROGRESS: '🧹',
  DONE: '✅',
}

/** Friendly text for an empty column. */
export const EMPTY_COLUMN: Record<Status, string> = {
  TODO: 'Nada pendiente. ¡A disfrutar! 🌿',
  IN_PROGRESS: 'Nadie está con nada ahora mismo.',
  DONE: 'Aún no hay nada terminado. ¡Ánimo! 💪',
}

/** Stable colour for a board, picked from its id. Boards have no colour of their own. */
export function boardColor(id: string): Color {
  const palette: Color[] = ['purple', 'orange', 'teal', 'pink', 'blue', 'green', 'amber', 'indigo', 'red']
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return palette[hash % palette.length]!
}
