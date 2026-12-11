<template>
  <v-btn
    class="rounded-pill text-none"
    :color="active ? 'deep-purple-accent-4' : null"
    size="small"
    :variant="active ? 'tonal' : 'text'"
    @click="openDialog"
  >
    {{ $t('sprayWallRoute.filters.title') }}
    <v-icon end size="small">mdi-filter</v-icon>
  </v-btn>

  <v-dialog v-model="dialog" max-width="500">
    <v-card>
      <v-card-title class="d-flex align-center">
        <v-icon class="mr-2">mdi-filter</v-icon>
        {{ $t('sprayWallRoute.filters.title') }}
      </v-card-title>
      <v-card-text>
        <v-skeleton-loader v-if="loading" type="chip, chip, chip" />
        <p v-else-if="error" class="text-error">
          {{ $t('sprayWallRoute.filters.loadingError') }}
        </p>
        <div v-else>
          <!-- Styles -->
          <template v-if="Object.keys(styles).length > 0">
            <p class="mb-2 font-weight-medium">
              {{ $t('sprayWallRoute.filters.styles') }}
            </p>
            <div class="mx-n1">
              <v-chip
                v-for="(count, style) in styles"
                :key="`style-${style}`"
                style="margin: 2px"
                variant="tonal"
                @click="pushStyleFilter(style)"
              >
                <svg-icon
                  class="mr-1"
                  color="currentColor"
                  :path="ClimbingStyleIcons[style]"
                  :size="18"
                />
                {{ $t(`climbingStyle.${style}`) }}
                <v-avatar class="ml-1" end variant="tonal">{{ count }}</v-avatar>
              </v-chip>
            </div>
          </template>

          <!-- Climbers -->
          <template v-if="climbers.length > 0">
            <p class="mb-2 mt-4 font-weight-medium">
              {{ $t('sprayWallRoute.filters.climbers') }}
            </p>
            <div class="mx-n1">
              <v-chip
                v-for="climber in climbers"
                :key="`climber-${climber.id}`"
                style="margin: 2px"
                variant="tonal"
                @click="pushClimberFilter(climber)"
              >
                <v-avatar v-if="climberAvatar(climber)" start>
                  <v-img cover :src="climberAvatar(climber)" />
                </v-avatar>
                <v-icon v-else start>mdi-account-circle</v-icon>
                {{ climber.full_name }}
                <v-avatar class="ml-1" end variant="tonal">{{ climber.spray_wall_routes_count }}</v-avatar>
              </v-chip>
            </div>
          </template>

          <!-- Options -->
          <p class="mb-0 mt-4 font-weight-medium">
            {{ $t('sprayWallRoute.filters.options') }}
          </p>
          <v-switch
            color="deep-purple-accent-4"
            hide-details
            :label="$t('sprayWallRoute.filters.hideVariants')"
            :model-value="hideVariants"
            @update:model-value="toggleHideVariants"
          />
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          class="font-weight-medium"
          :text="$t('actions.close')"
          variant="text"
          @click="dialog = false"
        />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
  import { inject, ref } from 'vue'
  import { useI18n } from 'vue-i18n'
  import SvgIcon from '@/components/ui/SvgIcon.vue'
  import { ClimbingStyleIcons } from '@/composables/useClimbingStyleIcons.js'
  import { imageVariant } from '@/composables/useImageVariant.js'
  import { oblykApi } from '@/services/oblykApi.js'

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    active: { type: Boolean, default: false },
    hideVariants: { type: Boolean, default: false },
  })

  const { t } = useI18n()
  const pushFilter = inject('SprayWall:pushFilter')
  const removeFilter = inject('SprayWall:removeFilter')

  const dialog = ref(false)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(false)
  const styles = ref({})
  const climbers = ref([])

  async function openDialog () {
    dialog.value = true
    if (loaded.value) {
      return
    }

    loading.value = true
    error.value = false
    try {
      const availableFilters = await oblykApi.get(
        `/api/embedded/gyms/${props.sprayWall.gym_id}/spray_walls/${props.sprayWall.id}/spray_wall_routes/available_filters.json`,
        {},
        { raw: true },
      )
      styles.value = availableFilters.styles ?? {}
      climbers.value = availableFilters.climbers ?? []
      loaded.value = true
    } catch {
      error.value = true
    } finally {
      loading.value = false
    }
  }

  // null when the climber has no avatar (the default user avatar is not served by this app)
  function climberAvatar (climber) {
    const avatar = climber.attachments?.avatar
    return avatar?.attached ? imageVariant(avatar, { fit: 'crop', height: 100, width: 100 }) : null
  }

  function pushStyleFilter (style) {
    pushFilter({ type: 'style', value: style, text: t(`climbingStyle.${style}`), svgPath: ClimbingStyleIcons[style] })
    dialog.value = false
  }

  function pushClimberFilter (climber) {
    pushFilter({ type: 'user', value: climber.id, text: climber.full_name, avatar: climberAvatar(climber), icon: 'mdi-account-circle' })
    dialog.value = false
  }

  function toggleHideVariants (hide) {
    if (hide) {
      pushFilter({ type: 'hide_spray_wall_route_variants', value: true, text: t('sprayWallRoute.filters.hiddenVariants'), icon: 'mdi-eye-off' })
    } else {
      removeFilter('hide_spray_wall_route_variants.true')
    }
    dialog.value = false
  }

  function close () {
    dialog.value = false
  }

  defineExpose({ close })
</script>
