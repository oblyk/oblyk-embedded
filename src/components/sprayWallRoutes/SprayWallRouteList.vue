<template>
  <div v-if="loadingRoutes" class="pt-2">
    <v-skeleton-loader type="list-item-avatar-two-line" />
    <v-skeleton-loader type="list-item-avatar-two-line" />
    <v-skeleton-loader type="list-item-avatar-two-line" />
  </div>
  <div v-else>
    <v-list class="py-1">
      <spray-wall-route-list-item
        v-for="sprayWallRoute in sprayWallRoutes"
        :key="`spray-wall-route-${sprayWallRoute.id}`"
        :spray-wall="sprayWall"
        :spray-wall-route="sprayWallRoute"
      />
    </v-list>

    <div
      v-if="!noMorePages"
      v-intersect="onIntersect"
    >
      <v-skeleton-loader type="list-item-avatar-two-line" />
      <v-skeleton-loader type="list-item-avatar-two-line" />
    </div>
    <p
      v-else-if="sprayWallRoutes.length === 0"
      class="text-center text-disabled font-italic py-5"
    >
      {{ filters.length > 0 ? $t('sprayWallRoute.noRoutesForFilters') : $t('sprayWallRoute.noRoutes') }}
    </p>
    <p
      v-else
      class="text-center text-disabled pt-4 pb-12"
    >
      {{ $t('endOfList') }}
    </p>

    <!-- Mobile: Oblyk logo and name at the end of the list (the top logo is icon only) -->
    <!-- iframe: link to Oblyk / kiosk: QR code dialog (same as the top logo) -->
    <div v-if="noMorePages" class="spray-wall-route-list-oblyk">
      <a
        :href="kiosk ? null : oblykUrl(sprayWall.app_path)"
        target="_blank"
        @click="kiosk ? openOblykDialog?.() : null"
      >
        <oblyk-logo-name />
      </a>
    </div>
  </div>
</template>

<script setup>
  import { computed, inject, onMounted, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import SprayWallRouteListItem from '@/components/sprayWallRoutes/SprayWallRouteListItem.vue'
  import OblykLogoName from '@/components/ui/OblykLogoName.vue'
  import { oblykUrl } from '@/composables/useOblykUrl.js'
  import { oblykApi } from '@/services/oblykApi.js'

  const PER_PAGE = 25

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sort: { type: Object, required: true },
    filters: { type: Array, default: () => [] },
  })

  const route = useRoute()
  const openOblykDialog = inject('SprayWall:openOblykDialog', null)
  const kiosk = computed(() => (route.query.mode ?? 'iframe') !== 'iframe')

  const loadingRoutes = ref(true)
  const sprayWallRoutes = ref([])
  const page = ref(1)
  const loadingNextPage = ref(false)
  const noMorePages = ref(false)
  let requestId = 0

  watch(() => [props.sort.column, props.sort.direction, props.filters.map(filter => filter.filterKey).join('|')], reload)

  onMounted(reload)

  function reload () {
    loadingRoutes.value = true
    sprayWallRoutes.value = []
    noMorePages.value = false
    page.value = 1
    fetchRoutes()
  }

  async function fetchRoutes () {
    const currentRequest = ++requestId
    loadingNextPage.value = true

    try {
      const routes = await oblykApi.get(
        `/api/embedded/gyms/${props.sprayWall.gym_id}/spray_walls/${props.sprayWall.id}/spray_wall_routes.json`,
        {
          page: page.value,
          order_by: props.sort.column,
          direction: props.sort.direction,
          filters: props.filters.map(filter => JSON.stringify({ type: filter.type, value: filter.value })),
        },
      )

      // A newer request (sort or filter changed) has been sent in the meantime
      if (currentRequest !== requestId) {
        return
      }

      if (routes.length < PER_PAGE) {
        noMorePages.value = true
      }
      sprayWallRoutes.value = sprayWallRoutes.value.concat(routes)
    } catch {
      if (currentRequest === requestId) {
        noMorePages.value = true
      }
    } finally {
      if (currentRequest === requestId) {
        loadingRoutes.value = false
        loadingNextPage.value = false
      }
    }
  }

  function onIntersect (isIntersecting) {
    if (!isIntersecting || loadingNextPage.value || noMorePages.value) {
      return
    }
    page.value++
    fetchRoutes()
  }

  defineExpose({ reload })
</script>

<style lang="scss">
.spray-wall-route-list-oblyk {
  display: none;
}

// SMARTPHONE
@media (max-width: 800px) {
  .spray-wall-route-list-oblyk {
    display: flex;
    justify-content: center;
    font-size: 15px;
    padding-bottom: 48px;
    margin-top: -24px;
    a {
      cursor: pointer;
    }
  }
}
</style>
