import panzoom from 'panzoom'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { computeHoldMarkers } from '@/composables/useSprayWallHoldMarkers.js'

const MARKER_WIDTH = 6
const TAPE_LENGTH = 24
const TAPE_GAP = 2 + MARKER_WIDTH / 2
const FRAME_MARGIN = 10
const MARKER_COLOR = '#FF1744'

export const HOLD_USAGE_COLORS = {
  hand: '#00E5FF',
  foot: '#00E676',
  hand_or_foot: '#FFFFFF',
}

export function holdColor (usage) {
  return HOLD_USAGE_COLORS[usage] ?? HOLD_USAGE_COLORS.hand_or_foot
}

function roundedPolygonPath (points, radius = 8) {
  const n = points.length
  let d = ''

  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n]
    const p1 = points[i]
    const p2 = points[(i + 1) % n]

    const v1 = { x: p0.x - p1.x, y: p0.y - p1.y }
    const v2 = { x: p2.x - p1.x, y: p2.y - p1.y }
    const l1 = Math.hypot(v1.x, v1.y) || 1
    const l2 = Math.hypot(v2.x, v2.y) || 1

    const r = Math.min(radius, l1 / 2, l2 / 2)

    const start = { x: p1.x + (v1.x / l1) * r, y: p1.y + (v1.y / l1) * r }
    const end = { x: p1.x + (v2.x / l2) * r, y: p1.y + (v2.y / l2) * r }

    d += (i === 0 ? 'M' : 'L') + `${start.x},${start.y} `
    d += `Q${p1.x},${p1.y} ${end.x},${end.y} `
  }
  return d + 'Z'
}

/**
 * @desc Pan & zoom on a spray wall picture (port of oblyk-app SprayWallPanzoomMixin)
 * @param {{ viewport: Ref<HTMLElement>, area: Ref<HTMLElement>, width: ComputedRef<number>, height: ComputedRef<number>, markedHolds: ComputedRef<Array>, alignTop: ComputedRef<boolean> }} options
 * alignTop: when the picture is smaller than the viewport height, stick it to the top instead of centering it
 */
export function useSprayWallPanzoom ({ viewport, area, width, height, markedHolds, alignTop = computed(() => false) }) {
  const scale = ref(1)
  const px = ref(1)
  // Bottom of the picture in the viewport (px), with the current zoom and pan
  const pictureBottom = ref(0)
  let instance = null
  let resizeObserver = null
  let gesture = null

  const strokeWidth = computed(() => 1 / (px.value * scale.value))

  const holdMarkerShapes = computed(() => {
    const holds = markedHolds.value || []
    const markers = computeHoldMarkers(holds, {
      width: width.value,
      height: height.value,
      tapeLength: TAPE_LENGTH * strokeWidth.value,
      tapeGap: TAPE_GAP * strokeWidth.value,
      frameMargin: FRAME_MARGIN * strokeWidth.value,
    })
    const tapes = []
    const frames = []
    const markerStrokeWidth = MARKER_WIDTH * strokeWidth.value
    for (const hold of holds) {
      const marker = markers[hold.id]
      if (!marker) {
        continue
      }
      for (const [tapeIndex, [start, end]] of (marker.tapes || []).entries()) {
        tapes.push({
          key: `tape-${hold.id}-${tapeIndex}`,
          x1: start[0],
          y1: start[1],
          x2: end[0],
          y2: end[1],
          color: MARKER_COLOR,
          strokeWidth: markerStrokeWidth,
        })
      }
      if (marker.frame) {
        frames.push({ key: `frame-${hold.id}`, ...marker.frame, color: MARKER_COLOR, strokeWidth: markerStrokeWidth })
      }
    }
    return { tapes, frames }
  })

  function fitScale () {
    return Math.min(
      viewport.value.clientWidth / area.value.offsetWidth,
      viewport.value.clientHeight / area.value.offsetHeight,
    )
  }

  function updatePx () {
    px.value = area.value.clientWidth / width.value
  }

  function updateMinZoom () {
    instance?.setMinZoom(fitScale())
  }

  function clampTransform () {
    const transform = instance.getTransform()
    const clampAxis = (position, size, boxSize, top = false) => {
      if (size <= boxSize) {
        return top ? 0 : (boxSize - size) / 2
      }
      return Math.min(0, Math.max(boxSize - size, position))
    }
    transform.x = clampAxis(transform.x, area.value.offsetWidth * transform.scale, viewport.value.clientWidth)
    transform.y = clampAxis(transform.y, area.value.offsetHeight * transform.scale, viewport.value.clientHeight, alignTop.value)
  }

  function recenter () {
    if (!instance || !viewport.value || !area.value) {
      return
    }
    const target = fitScale()
    const { scale: currentScale } = instance.getTransform()
    instance.zoomTo(0, 0, target / currentScale)
    instance.moveTo(
      (viewport.value.clientWidth - area.value.offsetWidth * target) / 2,
      alignTop.value ? 0 : (viewport.value.clientHeight - area.value.offsetHeight * target) / 2,
    )
  }

  function onPointerDown (event) {
    if (event.isPrimary) {
      gesture = { x: event.clientX, y: event.clientY, multi: false }
    } else if (gesture) {
      gesture.multi = true
    }
  }

  // A tap is a click without (significant) move and with only one finger
  function isTap (event) {
    if (!gesture || gesture.multi) {
      return false
    }
    return Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6
  }

  function holdPath (hold) {
    const points = hold.points.map(([x, y]) => ({ x: x * width.value, y: y * height.value }))
    return roundedPolygonPath(points, 10)
  }

  onMounted(() => {
    updatePx()
    instance = panzoom(area.value, {
      zoomDoubleClickSpeed: 1,
      // Let the browser handle touch events outside of the panzoom area (page scroll)
      onTouch: () => false,
    })
    instance.on('pan', clampTransform)
    instance.on('zoom', clampTransform)
    instance.on('transform', () => {
      const transform = instance.getTransform()
      scale.value = transform.scale
      pictureBottom.value = transform.y + area.value.offsetHeight * transform.scale
    })
    updateMinZoom()

    let lastWidth = viewport.value.clientWidth
    let lastHeight = viewport.value.clientHeight
    resizeObserver = new ResizeObserver(() => {
      if (!viewport.value) {
        return
      }
      updatePx()
      updateMinZoom()
      const { clientWidth, clientHeight } = viewport.value
      if (clientWidth !== lastWidth || clientHeight !== lastHeight) {
        lastWidth = clientWidth
        lastHeight = clientHeight
        recenter()
      }
    })
    resizeObserver.observe(viewport.value)
    recenter()
  })

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    instance?.dispose()
    instance = null
  })

  return { scale, pictureBottom, strokeWidth, holdMarkerShapes, recenter, onPointerDown, isTap, holdPath }
}
