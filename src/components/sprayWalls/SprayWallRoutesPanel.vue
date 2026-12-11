<template>
  <v-sheet class="spray-wall-routes-panel" elevation="1">
    <!-- Mobile handle: reminds that the panel can be scrolled down to see the spray wall -->
    <div class="spray-wall-routes-panel-handle" @click="emit('collapse')">
      <span />
    </div>

    <!-- ROUTE LIST -->
    <div v-show="tab === 'route-list'">
      <div class="spray-wall-routes-panel-header">
        <div class="d-flex align-center px-1 pt-1">
          <v-avatar class="flex-shrink-0" size="48">
            <v-img
              height="48"
              :src="imageVariant(sprayWall.gym.attachments.logo, { fit: 'scale-down', height: 100, width: 100 })"
              width="48"
            />
          </v-avatar>
          <div class="ml-3 overflow-hidden">
            <h1 class="text-truncate my-0">{{ sprayWall.name }}</h1>
            <p class="my-0 text-truncate text-medium-emphasis">
              <svg-icon
                class="vertical-align-text-bottom"
                color="currentColor"
                :path="oblykSprayWall"
                :size="16"
              />
              {{ sprayWall.gym.name }}
            </p>
          </div>
          <v-btn
            :aria-label="$t('sprayWall.showSprayWall')"
            class="ml-auto spray-wall-routes-panel-collapse"
            elevation="0"
            icon="mdi-chevron-down"
            variant="text"
            @click="emit('collapse')"
          />
        </div>

        <div class="d-flex align-center border-b mt-1">
          <spray-wall-route-sort
            :model-value="sort"
            @update:model-value="value => emit('update:sort', value)"
          />
          <div class="ml-auto pr-1">
            <spray-wall-route-filter-btn
              ref="filterBtn"
              :active="filters.length > 0"
              :hide-variants="filters.some(filter => filter.type === 'hide_spray_wall_route_variants')"
              :spray-wall="sprayWall"
            />
          </div>
        </div>
        <spray-wall-route-filter-chips :filters="filters" :spray-wall="sprayWall" />
      </div>

      <!-- Suggest a problem (kiosk only, not on an archived spray wall): QR code to the problem creation page on Oblyk -->
      <div v-if="kiosk && !sprayWall.archived_at" class="px-1 pt-2">
        <v-btn
          block
          color="deep-purple-accent-3"
          variant="outlined"
          @click="suggestDialog?.openDialog()"
        >
          <template #prepend>
            <svg-icon color="currentColor" :path="oblykAddHold" :size="20" />
          </template>
          {{ $t('sprayWall.suggestAProblem') }}
        </v-btn>
        <oblyk-qr-code-dialog
          ref="suggestDialog"
          :message="$t('sprayWall.suggestAProblemOnPhone')"
          :url="oblykUrl(`${sprayWall.app_path}/spray-wall-routes/new`)"
        />
      </div>

      <!-- Archived spray wall (drafts are not returned by the API) -->
      <v-alert
        v-if="statusAlert"
        class="mx-1 mt-2"
        :color="statusAlert.color"
        density="compact"
        :icon="statusAlert.icon"
        :text="statusAlert.text"
        variant="tonal"
      />

      <spray-wall-route-list
        ref="routeList"
        :filters="filters"
        :sort="sort"
        :spray-wall="sprayWall"
      />
    </div>

    <!-- ROUTE INFO -->
    <div v-if="tab === 'route-info'" class="spray-wall-routes-panel-info">
      <spray-wall-route-info
        :loading="loadingRoute"
        :spray-wall="sprayWall"
        :spray-wall-route="sprayWallRoute"
      />
    </div>
  </v-sheet>
</template>

<script setup>
  import { computed, provide, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { useRoute } from 'vue-router'
  import { oblykAddHold, oblykSprayWall } from '@/assets/oblyk-icons/index.js'
  import SprayWallRouteFilterBtn from '@/components/sprayWallRoutes/SprayWallRouteFilterBtn.vue'
  import SprayWallRouteFilterChips from '@/components/sprayWallRoutes/SprayWallRouteFilterChips.vue'
  import SprayWallRouteInfo from '@/components/sprayWallRoutes/SprayWallRouteInfo.vue'
  import SprayWallRouteList from '@/components/sprayWallRoutes/SprayWallRouteList.vue'
  import SprayWallRouteSort from '@/components/sprayWallRoutes/SprayWallRouteSort.vue'
  import OblykQrCodeDialog from '@/components/ui/OblykQrCodeDialog.vue'
  import SvgIcon from '@/components/ui/SvgIcon.vue'
  import { imageVariant } from '@/composables/useImageVariant.js'
  import { oblykUrl } from '@/composables/useOblykUrl.js'
  import { oblykApi } from '@/services/oblykApi.js'

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sort: { type: Object, required: true },
    filters: { type: Array, required: true },
  })

  const { t, locale } = useI18n()
  const vueRoute = useRoute()
  const kiosk = computed(() => (vueRoute.query.mode ?? 'iframe') !== 'iframe')
  const emit = defineEmits(['update:sort', 'select-route', 'tab-change', 'collapse'])

  const filterBtn = useTemplateRef('filterBtn')
  const suggestDialog = useTemplateRef('suggestDialog')
  const tab = ref('route-list')
  const sprayWallRoute = ref(null)
  const loadingRoute = ref(false)

  const statusAlert = computed(() => {
    if (!props.sprayWall.archived_at) {
      return null
    }
    const date = new Date(props.sprayWall.archived_at).toLocaleDateString(locale.value, { year: 'numeric', month: 'long', day: 'numeric' })
    return { color: 'warning', icon: 'mdi-archive', text: t('sprayWall.archived', { date }) }
  })
  let routeRequestId = 0

  provide('SprayWallRoutes:getRoute', getRoute)
  provide('SprayWallRoutes:switchTab', switchTab)

  async function getRoute (route) {
    const currentRequest = ++routeRequestId
    loadingRoute.value = true
    sprayWallRoute.value = null
    switchTab('route-info')

    // Show the route on the viewer immediately with list data (holds are already there)
    emit('select-route', route)

    try {
      const fullRoute = await oblykApi.get(`/api/embedded/gyms/${props.sprayWall.gym_id}/spray_walls/${props.sprayWall.id}/spray_wall_routes/${route.id}.json`)
      if (currentRequest !== routeRequestId) {
        return
      }
      sprayWallRoute.value = fullRoute
      emit('select-route', fullRoute)
    } catch {
      if (currentRequest === routeRequestId) {
        switchTab('route-list')
      }
    } finally {
      if (currentRequest === routeRequestId) {
        loadingRoute.value = false
      }
    }
  }

  function switchTab (tabName) {
    if (tabName === 'route-list') {
      routeRequestId++
      sprayWallRoute.value = null
      emit('select-route', null)
    }
    tab.value = tabName
    emit('tab-change', tabName)
  }

  // Back to the initial state (kiosk idle)
  function reset () {
    filterBtn.value?.close()
    suggestDialog.value?.closeDialog()
    if (tab.value !== 'route-list') {
      switchTab('route-list')
    }
  }

  defineExpose({ reset, tab })
</script>

<style lang="scss">
.spray-wall-routes-panel {
  min-height: 100%;
  // No top padding: the sticky header carries it, so it stays at the same place when the panel scrolls inside itself
  padding: 0 8px 8px;
  border-radius: 15px;
  h1 {
    font-size: 1.2rem;
    line-height: 1.4;
  }
  .spray-wall-routes-panel-header {
    position: sticky;
    top: 0;
    padding-top: 8px;
    z-index: 2;
    background: rgb(var(--v-theme-surface));
  }
  .spray-wall-routes-panel-info {
    padding-top: 12px;
  }
  .spray-wall-routes-panel-handle,
  .spray-wall-routes-panel-collapse {
    display: none;
  }
}

// SMARTPHONE
@media (max-width: 800px) {
  .spray-wall-routes-panel {
    // At least the height of the scroll container (fixed, from $mobile-top-gap to the bottom of the screen)
    min-height: 100%;
    padding-top: 8px;
    border-radius: 15px 15px 0 0;
    .spray-wall-routes-panel-header {
      padding-top: 0;
    }
    .spray-wall-routes-panel-info {
      padding-top: 4px;
    }
    .spray-wall-routes-panel-handle {
      display: flex;
      justify-content: center;
      padding: 2px 0 6px;
      cursor: pointer;
      span {
        width: 40px;
        height: 5px;
        border-radius: 3px;
        background: rgba(150, 150, 150, 0.6);
      }
    }
    .spray-wall-routes-panel-collapse {
      display: inline-flex;
    }
  }
}
</style>
