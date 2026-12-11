import { useRoute } from 'vue-router'
import { useTheme } from 'vuetify'

/**
 * @desc Apply embedded URL options: theme (light|dark), bg_color (color1|color2…) and bg_linear_deg
 * Same behavior as setStyle() in pages/gym.vue
 */
export function useEmbeddedStyle () {
  const route = useRoute()
  const theme = useTheme()

  function applyStyle () {
    // Theme (dark or light)
    theme.change(route.query.theme ?? 'light')

    // Background color
    const bgColor = route.query.bg_color?.split('|') ?? []
    const linearDeg = route.query.bg_linear_deg ?? 90
    const application = document.querySelector('.v-application')
    if (!application || bgColor.length === 0) {
      return
    }
    if (bgColor.length === 1) {
      application.style.backgroundColor = bgColor[0]
    } else {
      application.style.background = `linear-gradient(${linearDeg}deg, ${bgColor.join(', ')})`
    }
  }

  return { applyStyle }
}
