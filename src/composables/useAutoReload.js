import { onBeforeUnmount, onMounted, ref } from 'vue'

const RELOAD_DELAY = 900_000 // 15 min
const COUNTDOWN_SECONDS = 6

/**
 * @desc Reload the page every 15 minutes (kiosk tablets stay on all day), with a countdown shown before
 * Same behavior as pages/gym.vue
 */
export function useAutoReload () {
  const countdownCounter = ref(COUNTDOWN_SECONDS)
  let reloadTimeout = null
  let countdownTimeout = null
  let countdownInterval = null

  onMounted(() => {
    reloadTimeout = setTimeout(() => location.reload(), RELOAD_DELAY)
    countdownTimeout = setTimeout(() => {
      countdownInterval = setInterval(() => countdownCounter.value -= 1, 1000)
    }, RELOAD_DELAY - COUNTDOWN_SECONDS * 1000)
  })

  onBeforeUnmount(() => {
    clearTimeout(reloadTimeout)
    clearTimeout(countdownTimeout)
    clearInterval(countdownInterval)
  })

  return { countdownCounter, countdownSeconds: COUNTDOWN_SECONDS }
}
