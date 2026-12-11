<template>
  <v-list-item
    class="px-1 spray-wall-route-list-item"
    :class="bordered ? 'border' : null"
    rounded="lg"
    @click="clickable ? getRoute(sprayWallRoute) : null"
    @mouseenter="hoverRoute?.(sprayWallRoute)"
    @mouseleave="hoverRoute?.(null)"
  >
    <template #prepend>
      <v-avatar
        class="mr-2 spray-wall-route-list-item-avatar"
        rounded="pill"
        size="60"
        :style="`border-color: ${routeColor}`"
      >
        <spray-wall-route-avatar
          v-if="(sprayWallRoute.spray_wall_route_holds ?? []).length > 0"
          :spray-wall="sprayWall"
          :spray-wall-route="sprayWallRoute"
        />
        <svg-icon
          v-else
          color="currentColor"
          :path="oblykSprayWall"
          size="34"
          style="opacity: 0.3"
        />
      </v-avatar>
    </template>

    <v-list-item-title class="d-flex align-center">
      <div class="mr-auto text-truncate">
        <v-icon
          v-if="sprayWallRoute.inactive_holds_count > 0"
          color="red"
          size="small"
          :title="$t('sprayWallRoute.inactiveHolds')"
        >
          mdi-cancel
        </v-icon>
        {{ sprayWallRoute.name }}
      </div>
      <div class="pt-1 text-no-wrap">
        <gym-route-grade-and-point :gym-route="sprayWallRoute" />
        <gym-route-sub-level
          v-if="sprayWallRoute.sub_level"
          class="ml-1"
          :gym-route="sprayWallRoute"
        />
      </div>
    </v-list-item-title>

    <v-list-item-subtitle class="d-flex align-center">
      <div class="mr-auto d-flex align-center">
        <v-chip
          v-if="sprayWallRoute.spray_wall_route_variants_count > 0"
          class="px-1 mr-1"
          size="x-small"
          :title="$t('sprayWallRoute.variants')"
        >
          <strong class="mr-1">{{ sprayWallRoute.spray_wall_route_variants_count }}</strong>
          <v-icon size="x-small">mdi-arrow-right-top-bold</v-icon>
        </v-chip>
        <v-chip
          v-if="sprayWallRoute.spray_wall_route_parent_id"
          class="px-1 mr-1"
          size="x-small"
          :title="$t('sprayWallRoute.variantOf')"
        >
          <v-icon size="x-small">mdi-source-commit-end</v-icon>
        </v-chip>
        <svg-icon
          v-for="style in sprayWallRoute.styles ?? []"
          :key="`style-${style}`"
          class="mr-1"
          color="currentColor"
          :path="ClimbingStyleIcons[style]"
          :size="18"
          :title="$t(`climbingStyle.${style}`)"
        />
      </div>

      <strong v-if="sprayWallRoute.likes_count > 0" class="ml-2">
        <v-icon class="vertical-align-text-bottom" color="red" size="small">mdi-heart</v-icon>
        {{ sprayWallRoute.likes_count }}
      </strong>
      <strong v-if="sprayWallRoute.videos_count > 0" class="ml-2 text-disabled">
        <v-icon class="vertical-align-text-bottom" size="small">mdi-play-box</v-icon>
        {{ sprayWallRoute.videos_count }}
      </strong>
      <strong v-if="sprayWallRoute.all_comments_count > 0" class="ml-2 text-disabled">
        <v-icon class="vertical-align-text-bottom" size="small">mdi-comment</v-icon>
        {{ sprayWallRoute.all_comments_count }}
      </strong>
      <strong v-if="sprayWallRoute.ascents_count > 0" class="ml-2 text-disabled">
        <v-icon class="vertical-align-text-bottom" size="small">mdi-check-all</v-icon>
        {{ sprayWallRoute.ascents_count }}
      </strong>
    </v-list-item-subtitle>
  </v-list-item>
</template>

<script setup>
  import { computed, inject } from 'vue'
  import { oblykSprayWall } from '@/assets/oblyk-icons/index.js'
  import GymRouteGradeAndPoint from '@/components/gymRoutes/GymRouteGradeAndPoint.vue'
  import GymRouteSubLevel from '@/components/gymRoutes/GymRouteSubLevel.vue'
  import SprayWallRouteAvatar from '@/components/sprayWallRoutes/SprayWallRouteAvatar.vue'
  import SvgIcon from '@/components/ui/SvgIcon.vue'
  import { ClimbingStyleIcons } from '@/composables/useClimbingStyleIcons.js'

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sprayWallRoute: { type: Object, required: true },
    clickable: { type: Boolean, default: true },
    bordered: { type: Boolean, default: false },
  })

  const getRoute = inject('SprayWallRoutes:getRoute')
  const hoverRoute = inject('SprayWall:hoverRoute', null)

  const routeColor = computed(() => props.sprayWallRoute.level_index ? props.sprayWallRoute.level_color : props.sprayWallRoute.grade_color)
</script>

<style lang="scss">
.spray-wall-route-list-item {
  .spray-wall-route-list-item-avatar {
    border-style: solid;
    border-width: 4px;
  }
}
</style>
