<template>
  <div v-if="filters.length > 0" class="d-flex flex-wrap align-center px-1 pt-2">
    <v-chip
      v-for="filter in filters"
      :key="`filter-${filter.filterKey}`"
      class="mr-1 mb-1"
      closable
      size="small"
      @click:close="removeFilter(filter.filterKey)"
    >
      <v-avatar v-if="filter.avatar" start>
        <v-img cover :src="filter.avatar" />
      </v-avatar>
      <v-avatar v-else-if="filter.hold" start>
        <svg
          class="spray-wall-hold-chip-svg"
          preserveAspectRatio="xMidYMid meet"
          :viewBox="holdShape(filter.hold).viewBox"
        >
          <path
            :d="holdShape(filter.hold).d"
            fill="rgba(179, 136, 255, 0.4)"
            stroke="#B388FF"
            stroke-linejoin="round"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      </v-avatar>
      <svg-icon
        v-else-if="filter.svgPath"
        class="mr-1"
        color="currentColor"
        :path="filter.svgPath"
        :size="16"
      />
      <v-icon v-else-if="filter.icon" start>{{ filter.icon }}</v-icon>
      {{ filter.text }}
    </v-chip>
  </div>
</template>

<script setup>
  import { inject } from 'vue'
  import SvgIcon from '@/components/ui/SvgIcon.vue'

  const props = defineProps({
    filters: { type: Array, required: true },
    sprayWall: { type: Object, required: true },
  })

  const removeFilter = inject('SprayWall:removeFilter')

  // Hold outline framed on itself (hold points are normalized between 0 and 1)
  function holdShape (hold) {
    const ratio = props.sprayWall.picture_width / props.sprayWall.picture_height
    const points = hold.points.map(([x, y]) => [x * ratio, y])
    const xs = points.map(point => point[0])
    const ys = points.map(point => point[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    const w = Math.max(...xs) - minX
    const h = Math.max(...ys) - minY
    const pad = Math.max(w, h) * 0.15
    return {
      viewBox: [minX - pad, minY - pad, w + pad * 2, h + pad * 2].join(' '),
      d: points.map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ') + 'Z',
    }
  }
</script>

<style lang="scss">
.spray-wall-hold-chip-svg {
  width: 100%;
  height: 100%;
}
</style>
