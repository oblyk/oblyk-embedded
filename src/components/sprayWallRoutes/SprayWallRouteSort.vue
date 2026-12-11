<template>
  <v-menu>
    <template #activator="{ props: activatorProps }">
      <v-btn
        v-bind="activatorProps"
        class="pl-1 text-none"
        elevation="0"
        variant="text"
      >
        <v-icon class="mr-2">{{ sortIcons[modelValue.column] }}</v-icon>
        {{ $t(`sprayWallRoute.sorts.${modelValue.column}`) }}
        <v-icon class="ml-1" size="small">
          {{ modelValue.direction === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down' }}
        </v-icon>
        <v-icon class="ml-1">mdi-menu-down</v-icon>
      </v-btn>
    </template>
    <v-sheet class="rounded">
      <div class="px-2 pt-2">
        <v-chip size="small" @click="switchDirection">
          <v-icon size="small" start>
            {{ modelValue.direction === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down' }}
          </v-icon>
          {{ modelValue.direction === 'asc' ? $t('sprayWallRoute.ascSort') : $t('sprayWallRoute.descSort') }}
        </v-chip>
      </div>
      <v-list density="compact">
        <v-list-item
          v-for="column in Object.keys(sortIcons)"
          :key="`sort-${column}`"
          :active="modelValue.column === column"
          color="deep-purple-accent-4"
          :prepend-icon="sortIcons[column]"
          :title="$t(`sprayWallRoute.sorts.${column}`)"
          @click="sorting(column)"
        />
      </v-list>
    </v-sheet>
  </v-menu>
</template>

<script setup>
  const props = defineProps({ modelValue: { type: Object, required: true } })
  const emit = defineEmits(['update:modelValue'])

  const sortIcons = {
    opened_at: 'mdi-calendar',
    difficulty: 'mdi-sort-numeric-ascending',
    ascents_count: 'mdi-check-all',
    likes_count: 'mdi-heart',
    comments_count: 'mdi-comment',
  }

  // Click on active column: reverse direction; on another column: descending first
  function sorting (column) {
    const direction = props.modelValue.column === column
      ? (props.modelValue.direction === 'asc' ? 'desc' : 'asc')
      : 'desc'
    emit('update:modelValue', { column, direction })
  }

  function switchDirection () {
    emit('update:modelValue', { ...props.modelValue, direction: props.modelValue.direction === 'asc' ? 'desc' : 'asc' })
  }
</script>
