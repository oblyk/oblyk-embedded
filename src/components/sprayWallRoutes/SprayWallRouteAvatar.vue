<template>
  <svg
    :aria-label="sprayWallRoute.name"
    class="spray-wall-route-avatar"
    :class="dark ? 'dark-theme-holds' : 'light-theme-holds'"
    preserveAspectRatio="xMidYMid meet"
    role="img"
    :viewBox="viewBox"
  >
    <polygon
      v-for="hold in holds"
      :key="`hold-${hold.id}`"
      :class="`spray-wall-hold-${hold.hold_usage}`"
      fill-opacity="0.55"
      :points="hold.svgPoints"
      stroke-linejoin="round"
      stroke-width="2"
      vector-effect="non-scaling-stroke"
    />
    <g fill="none" stroke-linecap="round">
      <line
        v-for="tape in markerShapes.tapes"
        :key="tape.key"
        class="spray-wall-marker"
        stroke-width="3.5"
        vector-effect="non-scaling-stroke"
        :x1="tape.x1"
        :x2="tape.x2"
        :y1="tape.y1"
        :y2="tape.y2"
      />
      <rect
        v-for="frame in markerShapes.frames"
        :key="frame.key"
        class="spray-wall-marker"
        :height="frame.height"
        stroke-linejoin="round"
        stroke-width="3.5"
        vector-effect="non-scaling-stroke"
        :width="frame.width"
        :x="frame.x"
        :y="frame.y"
      />
    </g>
  </svg>
</template>

<script setup>
  import { computed } from 'vue'
  import { useTheme } from 'vuetify'
  import { computeHoldMarkers } from '@/composables/useSprayWallHoldMarkers.js'

  const PRIORITY = { middle: 0, start: 1, top: 2 }
  const TAPE_LENGTH = 0.08
  const TAPE_GAP = 0.012
  const FRAME_MARGIN = 0.025

  const props = defineProps({
    sprayWall: { type: Object, required: true },
    sprayWallRoute: { type: Object, required: true },
  })

  const theme = useTheme()
  const dark = computed(() => theme.current.value.dark)
  const width = computed(() => props.sprayWall.picture_width)
  const height = computed(() => props.sprayWall.picture_height)

  const holdsById = computed(() => {
    const holds = new Map()
    for (const hold of props.sprayWall.spray_wall_holds ?? []) {
      holds.set(String(hold.id), hold)
    }
    return holds
  })

  const holds = computed(() => {
    return (props.sprayWallRoute.spray_wall_route_holds ?? [])
      .map(routeHold => ({ routeHold, hold: holdsById.value.get(String(routeHold.spray_wall_hold_id ?? routeHold.spray_wall_hold?.id)) }))
      .filter(({ hold }) => hold?.points)
      .map(({ routeHold, hold }) => {
        const raw = hold.points.map(([x, y]) => [x * width.value, y * height.value])
        return {
          ...hold,
          id: routeHold.id,
          hold_type: routeHold.hold_type || 'middle',
          hold_usage: routeHold.hold_usage || 'hand_or_foot',
          raw,
          svgPoints: raw.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
        }
      })
      .toSorted((a, b) => (PRIORITY[a.hold_type] || 0) - (PRIORITY[b.hold_type] || 0))
  })

  // Square frame around the route holds
  const holdsFrame = computed(() => {
    if (holds.value.length === 0) {
      return { cx: width.value / 2, cy: height.value / 2, size: Math.max(width.value, height.value) }
    }
    const points = holds.value.flatMap(hold => hold.raw)
    const xs = points.map(point => point[0])
    const ys = points.map(point => point[1])
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    return {
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      size: Math.max(maxX - minX, maxY - minY, width.value * 0.15) * 1.2,
    }
  })

  const markerShapes = computed(() => {
    const size = holdsFrame.value.size
    const markers = computeHoldMarkers(holds.value, {
      width: width.value,
      height: height.value,
      tapeLength: TAPE_LENGTH * size,
      tapeGap: TAPE_GAP * size,
      frameMargin: FRAME_MARGIN * size,
    })
    const tapes = []
    const frames = []
    for (const hold of holds.value) {
      const marker = markers[hold.id]
      if (!marker) {
        continue
      }
      for (const [tapeIndex, [start, end]] of (marker.tapes || []).entries()) {
        tapes.push({ key: `tape-${hold.id}-${tapeIndex}`, x1: start[0], y1: start[1], x2: end[0], y2: end[1] })
      }
      if (marker.frame) {
        frames.push({ key: `frame-${hold.id}`, ...marker.frame })
      }
    }
    return { tapes, frames }
  })

  const viewBox = computed(() => {
    if (holds.value.length === 0) {
      return `0 0 ${width.value} ${height.value}`
    }
    const { cx, cy } = holdsFrame.value
    let half = holdsFrame.value.size / 2
    const { tapes, frames } = markerShapes.value
    const markerPoints = [
      ...tapes.flatMap(tape => [[tape.x1, tape.y1], [tape.x2, tape.y2]]),
      ...frames.flatMap(frame => [[frame.x, frame.y], [frame.x + frame.width, frame.y + frame.height]]),
    ]
    for (const [x, y] of markerPoints) {
      half = Math.max(half, Math.abs(x - cx) * 1.05, Math.abs(y - cy) * 1.05)
    }
    return `${(cx - half).toFixed(1)} ${(cy - half).toFixed(1)} ${(half * 2).toFixed(1)} ${(half * 2).toFixed(1)}`
  })
</script>

<style lang="scss">
$hand-dark: #82B1FF;
$hand-light: #448AFF;
$foot: #00E676;
$top: #FF1744;
$hand-or-foot-dark: #FFFFFF;
$hand-or-foot-light: rgb(50, 50, 50);

.spray-wall-route-avatar {
  display: block;
  width: 100%;
  height: 100%;
  .spray-wall-hold-foot {
    fill: $foot;
    stroke: $foot;
  }
  .spray-wall-marker {
    stroke: $top;
  }
  &.dark-theme-holds {
    .spray-wall-hold-hand {
      fill: $hand-dark;
      stroke: $hand-dark;
    }
    .spray-wall-hold-hand_or_foot {
      fill: $hand-or-foot-dark;
      stroke: $hand-or-foot-dark;
    }
  }
  &.light-theme-holds {
    .spray-wall-hold-hand {
      fill: $hand-light;
      stroke: $hand-light;
    }
    .spray-wall-hold-hand_or_foot {
      fill: $hand-or-foot-light;
      stroke: $hand-or-foot-light;
    }
  }
}
</style>
