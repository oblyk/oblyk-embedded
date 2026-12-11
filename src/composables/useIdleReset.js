import { onBeforeUnmount, onMounted } from 'vue'

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'scroll', 'touchstart']

/**
 * @desc Call `callback` after `delay` ms without any user interaction
 * @param {Function} callback
 * @param {number} delay
 * @param {{ enabled: () => boolean }} options
 */
export function useIdleReset (callback, delay, { enabled = () => true } = {}) {
  let timeout = null

  function restart () {
    clearTimeout(timeout)
    timeout = setTimeout(callback, delay)
  }

  onMounted(() => {
    if (!enabled()) {
      return
    }
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, restart, { capture: true, passive: true })
    }
    restart()
  })

  onBeforeUnmount(() => {
    clearTimeout(timeout)
    for (const event of ACTIVITY_EVENTS) {
      window.removeEventListener(event, restart, { capture: true })
    }
  })
}
