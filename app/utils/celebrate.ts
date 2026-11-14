const COLORS = ['#f97316', '#8b5cf6', '#22c55e', '#eab308', '#ec4899', '#06b6d4']

/**
 * Small confetti burst from an element, for finished tasks. Decorative only:
 * skipped when the user prefers reduced motion.
 */
export function celebrate(target: Element | null) {
  if (typeof window === 'undefined' || !target) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const box = target.getBoundingClientRect()
  const originX = box.left + box.width / 2
  const originY = box.top + box.height / 2

  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('span')
    piece.setAttribute('aria-hidden', 'true')
    const size = 6 + Math.random() * 6
    Object.assign(piece.style, {
      position: 'fixed',
      left: `${originX}px`,
      top: `${originY}px`,
      width: `${size}px`,
      height: `${size * (Math.random() > 0.5 ? 1 : 0.4)}px`,
      background: COLORS[i % COLORS.length],
      borderRadius: Math.random() > 0.6 ? '50%' : '2px',
      pointerEvents: 'none',
      zIndex: '100',
    })
    document.body.appendChild(piece)

    const angle = Math.random() * Math.PI * 2
    const distance = 60 + Math.random() * 90
    const dx = Math.cos(angle) * distance
    const dy = Math.sin(angle) * distance - 40
    piece.animate(
      [
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 80}px)) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).onfinish = () => piece.remove()
  }
}
