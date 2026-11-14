import type { TaskEvent } from '#shared/schemas'

/** Spanish description of a history event. */
export function describeEvent(event: TaskEvent): string {
  switch (event.type) {
    case 'created': return 'Creada'
    case 'moved': return `Movida de ${STATUS_NAMES[event.from!]} a ${STATUS_NAMES[event.to!]}`
    case 'deleted': return 'Enviada a la papelera'
    case 'restored': return 'Restaurada'
    case 'edited': {
      const parts: string[] = []
      const changes = event.changes ?? {}
      if (changes.title) parts.push(`título «${changes.title.from}» → «${changes.title.to}»`)
      if (changes.labels) parts.push(`etiquetas: ${list(changes.labels.from)} → ${list(changes.labels.to)}`)
      if (changes.people) parts.push(`personas: ${list(changes.people.from)} → ${list(changes.people.to)}`)
      return `Editada: ${parts.join('; ')}`
    }
  }
  return event.type
}

function list(names: string[]) {
  return names.length ? names.join(', ') : 'ninguna'
}
