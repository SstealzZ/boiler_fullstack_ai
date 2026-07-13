import { useEffect } from 'react'
import type { RefObject } from 'react'

/**
 * Close a transient surface (menu, popover) on Escape or on a pointer press outside its container.
 *
 * @param isOpen - Whether the surface is currently open.
 * @param onClose - Invoked when Escape is pressed or a pointer press lands outside the container.
 * @param containerRef - Ref to the surface container; presses inside it are ignored.
 */
export function useDismiss<T extends HTMLElement>(
  isOpen: boolean,
  onClose: () => void,
  containerRef: RefObject<T | null>,
): void {
  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const onPointerDown = (event: MouseEvent) => {
      const el = containerRef.current
      if (el && event.target instanceof Node && !el.contains(event.target)) onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [isOpen, onClose, containerRef])
}
