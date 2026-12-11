<template>
  <v-skeleton-loader v-if="loading || !sprayWallRoute" type="actions, list-item-avatar-two-line, paragraph" />
  <div v-else class="spray-wall-route-info">
    <v-tabs
      v-model="tab"
      class="mb-2 font-weight-medium oblyk-tabs"
      :color="theme.current.value.dark ? '#ffffff' : '#6200ea'"
      inset
    >
      <v-tab
        :aria-label="$t('sprayWallRoute.backToList')"
        class="px-0"
        style="min-width: 48px; max-width: 48px"
        @click.stop="back"
      >
        <v-icon>mdi-arrow-left</v-icon>
      </v-tab>
      <v-tab prepend-icon="mdi-information" value="info">
        {{ $t('sprayWallRoute.info') }}
      </v-tab>
      <v-tab
        v-if="videos.length > 0"
        prepend-icon="mdi-play-circle"
        value="videos"
      >
        {{ $t('sprayWallRoute.videos') }}
        <v-chip class="ml-2 font-weight-bold" :color="theme.current.value.dark ? '#ffffff' : '#6200ea'">
          {{ videos.length }}
        </v-chip>
      </v-tab>
    </v-tabs>

    <v-tabs-window v-model="tab">
      <!-- INFORMATION -->
      <v-tabs-window-item class="pb-16" value="info">
        <spray-wall-route-list-item
          :clickable="false"
          :spray-wall="sprayWall"
          :spray-wall-route="sprayWallRoute"
        />

        <div class="px-1 text-medium-emphasis d-flex align-center flex-wrap">
          {{ $t('sprayWallRoute.suggestedBy') }}
          <v-chip
            class="ml-1"
            size="small"
            @click="pushUserFilter"
          >
            <v-avatar v-if="userAvatar" start>
              <v-img cover :src="userAvatar" />
            </v-avatar>
            <v-icon v-else start>mdi-account-circle</v-icon>
            {{ sprayWallRoute.user_name }}
          </v-chip>
        </div>

        <v-alert
          v-if="sprayWallRoute.inactive_holds_count > 0"
          class="mt-2"
          color="red"
          density="compact"
          icon="mdi-cancel"
          variant="tonal"
        >
          {{ $t('sprayWallRoute.inactiveHolds') }}
        </v-alert>

        <v-card
          v-if="sprayWallRoute.comment"
          class="pa-2 mt-2 font-italic spray-wall-route-comment"
          variant="tonal"
        >
          {{ sprayWallRoute.comment }}
        </v-card>

        <div class="border rounded px-2 py-1 mt-2 d-flex align-center">
          <div class="font-weight-medium" :title="$t('sprayWallRoute.ascents')">
            <v-icon class="mr-1">mdi-check-all</v-icon>
            {{ sprayWallRoute.ascents_count ?? 0 }}
          </div>
          <div class="font-weight-medium ml-4" :title="$t('sprayWallRoute.likes')">
            <v-icon class="mr-1" color="red">mdi-heart</v-icon>
            {{ sprayWallRoute.likes_count ?? 0 }}
          </div>
        </div>

        <v-row class="mt-2" no-gutters>
          <v-col class="my-1" cols="6">
            <description-line
              icon="mdi-calendar"
              :item-title="$t('sprayWallRoute.createdAt')"
              :item-value="formatDate(sprayWallRoute.created_at)"
            />
          </v-col>
          <v-col
            v-if="sprayWallRoute.sub_level > 0"
            class="my-1"
            cols="6"
          >
            <description-line icon="mdi-chili-mild" :item-title="$t('sprayWallRoute.intensity')">
              <template #content>
                <gym-route-sub-level :gym-route="sprayWallRoute" />
              </template>
            </description-line>
          </v-col>
          <v-col
            v-if="sprayWallRoute.authorize_little_foot_holds || sprayWallRoute.authorize_volume_foot_holds"
            class="my-1"
            cols="12"
          >
            <description-line icon="mdi-foot-print" :item-title="$t('sprayWallRoute.footRules.title')">
              <template #content>
                <p v-if="sprayWallRoute.authorize_little_foot_holds" class="my-0">
                  <v-icon color="green" start>mdi-check</v-icon>
                  {{ $t('sprayWallRoute.footRules.littleFootHolds') }}
                </p>
                <p v-if="sprayWallRoute.authorize_volume_foot_holds" class="my-0">
                  <v-icon color="green" start>mdi-check</v-icon>
                  {{ $t('sprayWallRoute.footRules.volumeFootHolds') }}
                </p>
              </template>
            </description-line>
          </v-col>
          <v-col
            v-if="(sprayWallRoute.styles ?? []).length > 0"
            class="my-1"
            cols="12"
          >
            <description-line icon="mdi-pound" :item-title="$t('sprayWallRoute.styles')">
              <template #content>
                <v-chip
                  v-for="style in sprayWallRoute.styles"
                  :key="`info-style-${style}`"
                  class="mr-1 mt-1"
                  size="small"
                  @click="pushStyleFilter(style)"
                >
                  <svg-icon
                    class="mr-1"
                    color="currentColor"
                    :path="ClimbingStyleIcons[style]"
                    :size="16"
                  />
                  {{ $t(`climbingStyle.${style}`) }}
                </v-chip>
              </template>
            </description-line>
          </v-col>
          <v-col
            v-if="sprayWallRoute.spray_wall_route_variants_count > 0"
            class="my-1"
            cols="12"
          >
            <description-line icon="mdi-arrow-right-top-bold" :item-title="$t('sprayWallRoute.variants')">
              <template #content>
                <v-chip class="mt-1" size="small" @click="pushVariantsFilter">
                  <strong class="mr-1">{{ sprayWallRoute.spray_wall_route_variants_count }}</strong>
                  {{ $t('sprayWallRoute.seeVariants') }}
                </v-chip>
              </template>
            </description-line>
          </v-col>
          <v-col
            v-if="sprayWallRoute.spray_wall_route_parent_id"
            class="my-1"
            cols="12"
          >
            <description-line icon="mdi-source-commit-end" :item-title="$t('sprayWallRoute.variantOf')">
              <template #content>
                <v-skeleton-loader v-if="loadingParent" type="list-item-avatar" />
                <spray-wall-route-list-item
                  v-else-if="parentRoute"
                  bordered
                  class="mt-1"
                  :spray-wall="sprayWall"
                  :spray-wall-route="parentRoute"
                />
              </template>
            </description-line>
          </v-col>
          <v-col class="my-1" cols="12">
            <description-line icon="mdi-map-legend" :item-title="$t('sprayWallRoute.legend.title')">
              <template #content>
                <div class="d-flex flex-wrap">
                  <v-chip
                    v-for="legendItem in legendItems"
                    :key="`legend-${legendItem.key}`"
                    class="mr-2 mt-1"
                    size="small"
                  >
                    <svg-icon
                      class="mr-1"
                      :color="legendItem.color"
                      :path="legendItem.icon"
                      :size="16"
                    />
                    {{ $t(`sprayWallRoute.legend.${legendItem.key}`) }}
                  </v-chip>
                </div>
              </template>
            </description-line>
          </v-col>
        </v-row>

        <div class="text-center mt-4">
          <see-on-oblyk-btn :url="oblykUrl(sprayWallRoute.app_path)" />
        </div>
      </v-tabs-window-item>

      <!-- VIDEOS -->
      <v-tabs-window-item class="pb-16" value="videos">
        <gym-route-video-list
          :key="`spray-wall-route-videos-${sprayWallRoute.id}`"
          :videos="videos"
        />
      </v-tabs-window-item>
    </v-tabs-window>
  </div>
</template>

<script setup>
  import { computed, inject, ref, watch } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { useTheme } from 'vuetify'
  import { oblykHold, oblykStartHold, oblykTopHold } from '@/assets/oblyk-icons/index.js'
  import GymRouteSubLevel from '@/components/gymRoutes/GymRouteSubLevel.vue'
  import GymRouteVideoList from '@/components/gymRoutes/GymRouteVideoList.vue'
  import SprayWallRouteListItem from '@/components/sprayWallRoutes/SprayWallRouteListItem.vue'
  import DescriptionLine from '@/components/ui/DescriptionLine.vue'
  import SeeOnOblykBtn from '@/components/ui/SeeOnOblykBtn.vue'
  import SvgIcon from '@/components/ui/SvgIcon.vue'
  import { ClimbingStyleIcons } from '@/composables/useClimbingStyleIcons.js'
  import { imageVariant } from '@/composables/useImageVariant.js'
  import { oblykUrl } from '@/composables/useOblykUrl.js'
  import { oblykApi } from '@/services/oblykApi.js'

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sprayWallRoute: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  })

  const { t, locale } = useI18n()
  const theme = useTheme()
  const switchTab = inject('SprayWallRoutes:switchTab')
  const pushFilter = inject('SprayWall:pushFilter')

  const tab = ref('info')
  const parentRoute = ref(null)
  const loadingParent = ref(false)

  // Author avatar (only in the full route, not in the list data)
  const userAvatar = computed(() => {
    const avatar = props.sprayWallRoute?.user?.attachments?.avatar
    return avatar?.attached ? imageVariant(avatar, { fit: 'crop', height: 100, width: 100 }) : null
  })

  const videos = computed(() => props.sprayWallRoute?.videos ?? [])

  const legendItems = [
    { key: 'hand', color: '#00E5FF', icon: oblykHold },
    { key: 'foot', color: '#00E676', icon: oblykHold },
    { key: 'handOrFoot', color: '#9E9E9E', icon: oblykHold },
    { key: 'start', color: '#FF1744', icon: oblykStartHold },
    { key: 'top', color: '#FF1744', icon: oblykTopHold },
  ]

  watch(() => props.sprayWallRoute?.id, () => {
    tab.value = 'info'
    fetchParentRoute()
  }, { immediate: true })

  async function fetchParentRoute () {
    parentRoute.value = null
    const parentId = props.sprayWallRoute?.spray_wall_route_parent_id
    if (!parentId) {
      return
    }

    loadingParent.value = true
    try {
      parentRoute.value = await oblykApi.get(`/api/embedded/gyms/${props.sprayWall.gym_id}/spray_walls/${props.sprayWall.id}/spray_wall_routes/${parentId}.json`)
    } catch {
      parentRoute.value = null
    } finally {
      loadingParent.value = false
    }
  }

  function formatDate (date) {
    return date ? new Date(date).toLocaleDateString(locale.value, { year: 'numeric', month: 'long', day: 'numeric' }) : null
  }

  function back (event) {
    event.stopPropagation()
    switchTab('route-list')
  }

  function pushAndBack (filter) {
    pushFilter(filter)
    switchTab('route-list')
  }

  function pushUserFilter () {
    pushAndBack({ type: 'user', value: props.sprayWallRoute.user_id, text: props.sprayWallRoute.user_name, avatar: userAvatar.value, icon: 'mdi-account-circle' })
  }

  function pushStyleFilter (style) {
    pushAndBack({ type: 'style', value: style, text: t(`climbingStyle.${style}`), svgPath: ClimbingStyleIcons[style] })
  }

  function pushVariantsFilter () {
    pushAndBack({
      type: 'spray_wall_route_variants',
      value: props.sprayWallRoute.id,
      text: t('sprayWallRoute.filters.variantsOf', { name: props.sprayWallRoute.name }),
      icon: 'mdi-arrow-right-top-bold',
    })
  }
</script>

<style lang="scss">
.spray-wall-route-info {
  .spray-wall-route-comment {
    white-space: pre-line;
  }
}
</style>
