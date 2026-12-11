<template>
  <div
    v-if="sprayWall"
    class="embedded-spray-wall"
    :class="{ '--default-background': !route.query.bg_color }"
  >
    <!-- SPRAY WALL VIEWER (right on desktop, background on mobile) -->
    <div class="embedded-spray-wall-right-side">
      <spray-wall-route-viewer
        ref="viewer"
        :align-top="mobile"
        clickable
        :rounded="!mobile"
        :spray-wall="sprayWall"
        :spray-wall-route="displayedRoute"
        @picture-bottom="value => viewerPictureBottom = value"
      />
    </div>

    <!-- ROUTES (left on desktop, sheet over the viewer on mobile) -->
    <div ref="leftSide" class="embedded-spray-wall-left-side">
      <div
        class="embedded-spray-wall-mobile-spacer"
        :style="mobile ? { height: `${mobileSpacerHeight}px` } : null"
      />
      <spray-wall-routes-panel
        ref="panel"
        v-model:sort="sort"
        :filters="filters"
        :spray-wall="sprayWall"
        @collapse="collapsePanel"
        @select-route="route => selectedRoute = route"
        @tab-change="onTabChange"
      />
    </div>
  </div>

  <div
    v-else
    class="loading-embedded-spray-wall d-flex align-center justify-center"
  >
    <div v-if="error" class="text-center px-4">
      <v-icon class="mb-2" color="disabled" size="48">mdi-alert-circle-outline</v-icon>
      <p class="font-weight-medium text-disabled mt-0">
        {{ error === 404 ? $t('sprayWall.notFound') : $t('sprayWall.loadingError') }}
      </p>
    </div>
    <div v-else class="text-center">
      <animate-oblyk-logo color="#6200EA" stroke-linejoin="round" />
      <p class="font-weight-medium text-disabled mt-0">
        {{ $t('sprayWall.loading') }}
      </p>
    </div>
  </div>

  <oblyk-powered-by
    ref="poweredBy"
    :features="oblykDialogFeatures"
    icon-on-mobile
    link-class="embedded-spray-wall-powered-by"
    :message="sprayWall ? $t('sprayWall.getOnPhone', { name: sprayWall.name, gym: sprayWall.gym.name }) : null"
    :title="sprayWall?.name"
    :url="sprayWall?.app_path"
    white
  />

  <div
    v-if="countdownCounter < countdownSeconds"
    class="font-weight-bold text-center embedded-spray-wall-countdown"
  >
    {{ $t('gym.reloadingIn') }}<br>
    <strong style="font-size: 3em;">
      {{ countdownCounter }}
    </strong>
  </div>
</template>

<script setup>
  import { computed, nextTick, onMounted, provide, ref, useTemplateRef, watch } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { useRoute } from 'vue-router'
  import { useDisplay } from 'vuetify'
  import SprayWallRoutesPanel from '@/components/sprayWalls/SprayWallRoutesPanel.vue'
  import SprayWallRouteViewer from '@/components/sprayWalls/SprayWallRouteViewer.vue'
  import AnimateOblykLogo from '@/components/ui/AnimateOblykLogo.vue'
  import OblykPoweredBy from '@/components/ui/OblykPoweredBy.vue'
  import { useAutoReload } from '@/composables/useAutoReload.js'
  import { useEmbeddedStyle } from '@/composables/useEmbeddedStyle.js'
  import { useIdleReset } from '@/composables/useIdleReset.js'
  import { oblykApi } from '@/services/oblykApi.js'

  const DEFAULT_SORT = Object.freeze({ column: 'opened_at', direction: 'desc' })
  const SORT_STORAGE_KEY = 'embedded_spray_wall_route_sort'
  const KIOSK_IDLE_DELAY = 60_000
  // Mobile: part of the screen height above the panel when the page is loaded
  const MOBILE_INITIAL_VIEWER_RATIO = 0.5
  // Mobile: the panel never goes lower than this part of the screen (to keep it visible)
  const MOBILE_MAX_PANEL_TOP_RATIO = 0.9
  // Mobile: the route list stops at this distance from the top of the screen (keep in sync with $mobile-top-gap)
  const MOBILE_TOP_GAP = 60

  const route = useRoute()
  const { t } = useI18n()
  const { applyStyle } = useEmbeddedStyle()
  const { countdownCounter, countdownSeconds } = useAutoReload()
  const { width: displayWidth, height: displayHeight } = useDisplay()

  const viewer = useTemplateRef('viewer')
  const panel = useTemplateRef('panel')
  const leftSide = useTemplateRef('leftSide')
  const poweredBy = useTemplateRef('poweredBy')

  const kiosk = computed(() => route.query.mode === 'kiosk')
  const mobile = computed(() => displayWidth.value <= 800)

  // Bottom of the picture on screen, sent by the viewer (zoom and pan included)
  const viewerPictureBottom = ref(null)

  // Mobile: the panel can't be scrolled lower than the bottom of the picture.
  // Before the viewer has sent its value: the picture is fitted and top-aligned in a full screen viewer,
  // so its bottom is at min(screen width × picture ratio, screen height).
  const mobileSpacerHeight = computed(() => {
    if (!sprayWall.value) {
      return 0
    }
    const pictureBottom = Math.min(
      viewerPictureBottom.value ?? displayWidth.value * sprayWall.value.picture_height / sprayWall.value.picture_width,
      displayHeight.value,
    )
    const maxPanelTop = Math.min(pictureBottom, displayHeight.value * MOBILE_MAX_PANEL_TOP_RATIO)
    return Math.max(0, Math.round(maxPanelTop - MOBILE_TOP_GAP))
  })
  const sprayWall = ref(null)
  const error = ref(null)
  const sort = ref(initialSort())
  const filters = ref([])
  const selectedRoute = ref(null)
  const hoveredRoute = ref(null)
  let listScrollTop = 0

  const oblykDialogFeatures = computed(() => [
    { icon: 'mdi-plus-circle', text: t('sprayWall.suggestYourProblems') },
    { icon: 'mdi-check-all', text: t('trackYourProgress') },
    { icon: 'mdi-heart', text: t('shareOpinion') },
  ])
  const displayedRoute = computed(() => selectedRoute.value ?? hoveredRoute.value)
  const canHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches

  provide('SprayWall:hoverRoute', canHover ? hoverRoute : null)
  provide('SprayWall:selectHold', selectHold)
  provide('SprayWall:pushFilter', pushFilter)
  provide('SprayWall:removeFilter', removeFilter)
  provide('SprayWall:openOblykDialog', () => poweredBy.value?.openDialog())

  watch(() => [route.params.id, route.params.sprayWallId], fetchSprayWall, { immediate: true })
  // When the spacer height changes (zoom), keep the panel at the same place on screen
  watch(mobileSpacerHeight, (newHeight, oldHeight) => {
    if (mobile.value && leftSide.value && oldHeight !== undefined) {
      leftSide.value.scrollTop += newHeight - oldHeight
    }
  }, { flush: 'post' })

  watch(sort, value => {
    if (!kiosk.value) {
      localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(value))
    }
  })

  onMounted(applyStyle)

  useIdleReset(resetToDefault, KIOSK_IDLE_DELAY, { enabled: () => kiosk.value })

  async function fetchSprayWall () {
    error.value = null
    sprayWall.value = null
    try {
      sprayWall.value = await oblykApi.get(`/api/embedded/gyms/${route.params.id}/spray_walls/${route.params.sprayWallId}.json`)
      document.title = `${sprayWall.value.name} - ${sprayWall.value.gym.name}`
      await nextTick()
      scrollPanelTo(initialPanelScroll(), 'instant')
    } catch (error_) {
      error.value = error_.status ?? true
    }
  }

  function initialSort () {
    if (route.query.mode !== 'kiosk') {
      try {
        const storedSort = JSON.parse(localStorage.getItem(SORT_STORAGE_KEY))
        if (storedSort?.column && storedSort?.direction) {
          return storedSort
        }
      } catch {
        // invalid stored value: default sort
      }
    }
    return { ...DEFAULT_SORT }
  }

  function hoverRoute (sprayWallRoute) {
    hoveredRoute.value = sprayWallRoute
  }

  // FILTERS
  function pushFilter (filter) {
    const filterKey = `${filter.type}.${filter.value}`
    if (filters.value.some(currentFilter => currentFilter.filterKey === filterKey)) {
      return
    }
    // Only one filter by type
    filters.value = [
      ...filters.value.filter(currentFilter => currentFilter.type !== filter.type),
      { ...filter, filterKey },
    ]
    scrollToListTop()
  }

  function removeFilter (filterKey) {
    const filter = filters.value.find(currentFilter => currentFilter.filterKey === filterKey)
    if (!filter) {
      return
    }
    filters.value = filters.value.filter(currentFilter => currentFilter.filterKey !== filterKey)
    if (filter.type === 'spray_wall_hold') {
      viewer.value?.unselectHold()
    }
    scrollToListTop()
  }

  // Click on a hold in the viewer (null: hold unselected)
  function selectHold (hold) {
    if (hold === null) {
      const holdFilter = filters.value.find(filter => filter.type === 'spray_wall_hold')
      if (holdFilter) {
        removeFilter(holdFilter.filterKey)
      }
      return
    }
    if (panel.value?.tab !== 'route-list') {
      panel.value.reset()
    }
    pushFilter({ type: 'spray_wall_hold', value: hold.id, text: t('sprayWallRoute.filters.hold'), hold })
  }

  // SCROLL
  // Desktop: the panel scrolls inside its card (rounded corners and margins always visible)
  // Mobile: the left side scrolls (the panel slides over the viewer)
  function scrollContainer () {
    return mobile.value ? leftSide.value : panel.value?.$el
  }

  function initialPanelScroll () {
    if (!mobile.value || !leftSide.value) {
      return 0
    }
    // Panel top at MOBILE_INITIAL_VIEWER_RATIO of the screen, or at the bottom of the picture if it is higher
    // (the left side starts MOBILE_TOP_GAP px below the top of the screen)
    const panelTop = displayHeight.value * MOBILE_INITIAL_VIEWER_RATIO
    return Math.max(0, Math.round(mobileSpacerHeight.value + MOBILE_TOP_GAP - panelTop))
  }

  function scrollPanelTo (top, behavior = 'smooth') {
    scrollContainer()?.scrollTo({ top, behavior })
  }

  function scrollToListTop () {
    const container = scrollContainer()
    if (container && container.scrollTop > initialPanelScroll()) {
      scrollPanelTo(initialPanelScroll())
    }
  }

  function collapsePanel () {
    scrollPanelTo(0)
  }

  function onTabChange (tab) {
    const container = scrollContainer()
    if (!container) {
      return
    }
    if (tab === 'route-info') {
      // Keep the list position, and show the route info with the spray wall visible above (mobile)
      listScrollTop = container.scrollTop
      scrollPanelTo(initialPanelScroll(), 'instant')
    } else {
      nextTick(() => scrollPanelTo(listScrollTop, 'instant'))
    }
  }

  // KIOSK: back to the initial state after inactivity
  function resetToDefault () {
    if (!sprayWall.value) {
      return
    }
    panel.value?.reset()
    poweredBy.value?.closeDialog()
    viewer.value?.unselectHold()
    viewer.value?.recenter()
    hoveredRoute.value = null
    selectedRoute.value = null

    // Only replace filters and sort if needed (avoid useless list reload)
    if (filters.value.length > 0) {
      filters.value = []
    }
    if (sort.value.column !== DEFAULT_SORT.column || sort.value.direction !== DEFAULT_SORT.direction) {
      sort.value = { ...DEFAULT_SORT }
    }

    listScrollTop = 0
    nextTick(() => scrollPanelTo(initialPanelScroll()))
  }
</script>

<style lang="scss">
$viewer-background: rgb(40, 40, 40);
$mobile-top-gap: 60px;

.embedded-spray-wall {
  height: 100vh;
  display: flex;
  // Same background on the whole page as behind the spray wall picture (unless bg_color is given)
  &.--default-background {
    background-color: $viewer-background;
  }
  .embedded-spray-wall-left-side {
    order: 1;
    flex-shrink: 0;
    width: 400px;
    max-width: 100%;
    height: 100vh;
    padding: 8px;
    overflow: hidden;
    // Desktop: the panel is a card of the page height, its content scrolls inside
    > .spray-wall-routes-panel {
      height: 100%;
      overflow-y: auto;
      scrollbar-width: none;
    }
  }
  .embedded-spray-wall-mobile-spacer {
    display: none;
  }
  .embedded-spray-wall-right-side {
    order: 2;
    flex-grow: 1;
    min-width: 0;
    height: 100vh;
    // Same padding as the left side
    padding: 8px 8px 8px 0;
    overflow: hidden;
    .spray-wall-route-viewer-viewport {
      border-radius: 15px;
    }
  }
}
// Oblyk logo inside the picture frame: viewer padding (8px) + 8px
.oblyk-powered-by-link.embedded-spray-wall-powered-by {
  bottom: 16px;
  right: 16px;
}
.loading-embedded-spray-wall {
  height: 100vh;
}
.embedded-spray-wall-countdown {
  position: fixed;
  top: 50%;
  width: 100%;
  z-index: 700;
}

// SMARTPHONE
@media (max-width: 800px) {
  .embedded-spray-wall {
    .embedded-spray-wall-right-side {
      position: fixed;
      inset: 0;
      z-index: 0;
      height: auto;
      padding: 0;
      .spray-wall-route-viewer-viewport {
        border-radius: 0;
      }
    }
    .embedded-spray-wall-left-side {
      // Height given by inset (not 100svh/100vh): mobile browsers disagree on viewport units
      // with their toolbars (Firefox Android stopped the list above the bottom of the screen)
      position: fixed;
      inset: $mobile-top-gap 0 0 0;
      z-index: 2;
      width: 100%;
      height: auto;
      padding: 0;
      overflow-y: auto;
      scrollbar-width: none;
      overscroll-behavior: contain;
      // Transparent area above the panel lets gestures go to the viewer
      pointer-events: none;
      > .spray-wall-routes-panel {
        height: auto;
        overflow: visible;
        pointer-events: auto;
      }
    }
    .embedded-spray-wall-mobile-spacer {
      // Height computed in JS (bottom of the picture)
      display: block;
    }
  }
  // Oblyk logo: top left, over the spray wall but under the route list
  .oblyk-powered-by-link.embedded-spray-wall-powered-by {
    z-index: 1;
    top: 14px;
    bottom: auto;
    left: 12px;
    right: auto;
  }
}
</style>
