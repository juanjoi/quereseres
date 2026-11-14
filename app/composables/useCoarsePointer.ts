const coarse = ref(false)
let watching = false

/**
 * Whether the main pointer is a finger (phones and tablets). Touch screens
 * drag cards by a handle that blocks scrolling, so the browser never mistakes
 * the drag for a scroll or a text selection.
 */
export function useCoarsePointer() {
  if (!watching && typeof window !== 'undefined') {
    watching = true
    const query = window.matchMedia('(pointer: coarse)')
    coarse.value = query.matches
    query.addEventListener('change', (event) => {
      coarse.value = event.matches
    })
  }
  return readonly(coarse)
}
