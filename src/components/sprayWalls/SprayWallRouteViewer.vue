<template>
  <div
    ref="viewport"
    class="spray-wall-route-viewer-viewport"
    @click="onViewportClick"
    @pointerdown="onPointerDown"
  >
    <div
      ref="area"
      class="spray-wall-route-viewer-area"
      :style="{ aspectRatio: `${W} / ${H}`, borderRadius: rounded ? `${ROUNDED_RADIUS / scale}px` : null }"
    >
      <v-img
        alt=""
        draggable="false"
        height="100%"
        :lazy-src="pictureUrl(720)"
        :src="pictureUrl(4000)"
        width="100%"
      />

      <svg :viewBox="`0 0 ${W} ${H}`">
        <defs>
          <mask
            :id="maskId"
            :height="H"
            maskUnits="userSpaceOnUse"
            :width="W"
            x="0"
            y="0"
          >
            <rect fill="white" :height="H" :width="W" />
            <path
              v-for="hold in routeHolds"
              :key="`mask-hold-${hold.id}`"
              :d="holdPath(hold)"
              fill="black"
            />
          </mask>
        </defs>

        <!-- Veil -->
        <rect
          fill="black"
          :fill-opacity="overlayOpacity"
          :height="H"
          :mask="`url(#${maskId})`"
          pointer-events="none"
          style="transition: fill-opacity 0.3s"
          :width="W"
        />

        <!-- Route holds outlines -->
        <path
          v-for="hold in routeHolds"
          :key="`route-hold-${hold.id}`"
          :class="selectedHold?.id === hold.id ? 'selected-hold' : 'unselected-hold'"
          :d="holdPath(hold)"
          pointer-events="none"
          :stroke="holdColor(hold.hold_usage)"
          :stroke-dasharray="hold.hidden_hold && selectedHold?.id !== hold.id ? `${strokeWidth * 4} ${strokeWidth * 8}` : null"
          stroke-linecap="round"
          :stroke-width="strokeWidth * (selectedHold?.id === hold.id ? 6 : 4)"
        />

        <!-- Start (tapes) and top (frame) markers -->
        <g
          class="hold-markers"
          fill="none"
          pointer-events="none"
          stroke-linecap="round"
        >
          <line
            v-for="tape in holdMarkerShapes.tapes"
            :key="tape.key"
            :stroke="tape.color"
            :stroke-width="tape.strokeWidth"
            :x1="tape.x1"
            :x2="tape.x2"
            :y1="tape.y1"
            :y2="tape.y2"
          />
          <rect
            v-for="frame in holdMarkerShapes.frames"
            :key="frame.key"
            :height="frame.height"
            :stroke="frame.color"
            stroke-linejoin="round"
            :stroke-width="frame.strokeWidth"
            :width="frame.width"
            :x="frame.x"
            :y="frame.y"
          />
        </g>

        <!-- Clickable areas: all holds, invisible -->
        <template v-if="clickable">
          <path
            v-for="hold in sprayWall.spray_wall_holds"
            :key="`available-hold-${hold.id}`"
            class="available-hold"
            :d="holdPath(hold)"
            fill="transparent"
            pointer-events="all"
            stroke="transparent"
            :stroke-width="strokeWidth * 3"
            @click.stop="onHoldClick(hold, $event)"
          />
        </template>
      </svg>
    </div>

    <!-- Toolbar -->
    <div class="spray-wall-route-viewer-toolbar">
      <v-btn
        :aria-label="$t('sprayWall.recenter')"
        color="rgba(30, 30, 30, 0.8)"
        icon
        size="small"
        variant="flat"
        @click.stop="recenter"
      >
        <v-icon color="white">mdi-arrow-collapse</v-icon>
      </v-btn>
    </div>

    <!-- Hint: holds are clickable -->
    <div
      v-if="clickable"
      class="spray-wall-route-viewer-hint"
      :class="{ '--selection': selectedHold || sprayWallRoute }"
    >
      <v-chip
        class="text-white"
        color="rgba(30, 30, 30, 0.8)"
        prepend-icon="mdi-gesture-tap"
        size="small"
        variant="flat"
      >
        {{ $t('sprayWall.touchHoldToFilter') }}
      </v-chip>
    </div>
  </div>
</template>

<script setup>
  import { computed, inject, ref, useId, useTemplateRef, watch } from 'vue'
  import { imageVariant } from '@/composables/useImageVariant.js'
  import { holdColor, useSprayWallPanzoom } from '@/composables/useSprayWallPanzoom.js'

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sprayWallRoute: { type: Object, default: null },
    clickable: { type: Boolean, default: false },
    alignTop: { type: Boolean, default: false },
    // Round the picture corners (radius compensated with the zoom, to stay constant on screen)
    rounded: { type: Boolean, default: false },
  })

  const emit = defineEmits(['picture-bottom'])

  const selectHoldCallback = inject('SprayWall:selectHold', null)

  const viewport = useTemplateRef('viewport')
  const area = useTemplateRef('area')
  const maskId = `veil-mask-${useId()}`
  const selectedHold = ref(null)

  const W = computed(() => props.sprayWall.picture_width)
  const H = computed(() => props.sprayWall.picture_height)

  const holdsById = computed(() => {
    const holds = new Map()
    for (const hold of props.sprayWall.spray_wall_holds ?? []) {
      holds.set(String(hold.id), hold)
    }
    return holds
  })

  // Holds of the displayed route (+ the selected hold), with route usage and type
  const routeHolds = computed(() => {
    const holds = []
    for (const routeHold of props.sprayWallRoute?.spray_wall_route_holds ?? []) {
      const hold = holdsById.value.get(String(routeHold.spray_wall_hold_id ?? routeHold.spray_wall_hold?.id))
      if (!hold?.points) {
        continue
      }
      holds.push({
        ...hold,
        hold_type: routeHold.hold_type || 'middle',
        hold_usage: routeHold.hold_usage || 'hand_or_foot',
      })
    }
    if (selectedHold.value && !holds.some(hold => hold.id === selectedHold.value.id)) {
      holds.push(selectedHold.value)
    }
    return holds
  })

  const overlayOpacity = computed(() => (props.sprayWallRoute || selectedHold.value) ? 0.5 : 0)

  const ROUNDED_RADIUS = 15

  const { scale, pictureBottom, strokeWidth, holdMarkerShapes, recenter, onPointerDown, isTap, holdPath } = useSprayWallPanzoom({
    viewport,
    area,
    width: W,
    height: H,
    markedHolds: routeHolds,
    alignTop: computed(() => props.alignTop),
  })

  // Bottom of the picture on screen (zoom and pan included), used by the page to limit the panel scroll on mobile
  watch(pictureBottom, value => emit('picture-bottom', value))

  function pictureUrl (size) {
    return imageVariant(props.sprayWall.attachments.picture, { fit: 'scale-down', height: size, width: size })
  }

  function onHoldClick (hold, event) {
    if (!isTap(event)) {
      return
    }
    // Tap on the selected hold again: unselect it (and remove its filter)
    if (selectedHold.value?.id === hold.id) {
      unselectHold()
      selectHoldCallback?.(null)
      return
    }
    selectedHold.value = hold
    selectHoldCallback?.(hold)
  }

  // Tap outside a hold: unselect the hold (and its filter)
  function onViewportClick (event) {
    if (props.clickable && selectedHold.value && isTap(event)) {
      unselectHold()
      selectHoldCallback?.(null)
    }
  }

  // Called by the page when the hold filter is removed (no callback, to avoid a loop)
  function unselectHold () {
    selectedHold.value = null
  }

  defineExpose({ unselectHold, recenter })
</script>

<style lang="scss">
.spray-wall-route-viewer-viewport {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: none;
  .spray-wall-route-viewer-area {
    position: relative;
    overflow: hidden;
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      .available-hold {
        cursor: pointer;
        transition: fill 0.2s, stroke 0.2s;
        &:hover {
          fill: rgba(255, 255, 255, 0.1);
          stroke: rgba(255, 255, 255, 0.3);
        }
      }
      .unselected-hold {
        fill: none;
      }
      .selected-hold {
        stroke-dasharray: 15 35;
        fill: rgba(101, 31, 255, 0.1);
        stroke: #B388FF;
        animation: spray-wall-selected-hold 1.5s linear infinite;
      }
    }
  }
  .spray-wall-route-viewer-toolbar {
    position: absolute;
    top: 8px;
    right: 8px;
  }
  .spray-wall-route-viewer-hint {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 12px;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
}

// SMARTPHONE: hint on top (the bottom is under the route list)
@media (max-width: 800px) {
  .spray-wall-route-viewer-viewport .spray-wall-route-viewer-hint {
    bottom: auto;
    top: 14px;
    // A hold or a route is selected: the hint is useless and hides the top of the wall
    &.--selection {
      display: none;
    }
  }
}
@keyframes spray-wall-selected-hold {
  to { stroke-dashoffset: -50; }
}
</style>
