import type { ErrorCode } from '#shared/schemas'
import { ApiError } from './api'

const MESSAGES: Record<ErrorCode | 'network_error', string> = {
  validation_failed: 'Hay datos no válidos.',
  not_found: 'No se ha encontrado.',
  method_not_allowed: 'Operación no permitida.',
  board_not_found: 'El panel ya no existe.',
  task_not_found: 'La tarea ya no existe.',
  label_not_found: 'Alguna etiqueta ya no existe.',
  person_not_found: 'Alguna persona ya no existe.',
  board_archived: 'El panel está archivado: desarchívalo para cambiarlo.',
  board_not_archived: 'Solo se pueden borrar los paneles archivados.',
  task_deleted: 'La tarea está en la papelera.',
  task_not_deleted: 'La tarea no está en la papelera.',
  restore_target_required: 'Su panel está archivado: elige otro panel.',
  label_name_taken: 'Ya existe una etiqueta con ese nombre.',
  invalid_neighbor: 'La columna ha cambiado. Se ha recargado el panel.',
  version_mismatch: 'Alguien lo ha cambiado antes. Se ha recargado; repite el cambio si hace falta.',
  if_match_required: 'Falta la versión del cambio.',
  unsupported_media_type: 'Petición no válida.',
  origin_not_allowed: 'Petición rechazada por venir de otro origen.',
  invalid_import: 'El fichero no tiene un formato válido.',
  storage_unavailable: 'El almacenamiento no está disponible.',
  internal_error: 'Error inesperado del servidor.',
  network_error: 'Sin conexión: el cambio no se ha guardado.',
}

/** Spanish text for an error, from its stable code. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? MESSAGES.internal_error
  return MESSAGES.internal_error
}
