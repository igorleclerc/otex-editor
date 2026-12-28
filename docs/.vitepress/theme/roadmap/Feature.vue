<script setup lang="ts">
import Drawing from './Drawing.vue'

defineProps<{ drawing: string }>()
</script>

<template>
  <div class="roadmap-feature">
    <Drawing :name="drawing" />
    <slot />
  </div>
</template>
