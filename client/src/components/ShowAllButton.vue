<template>
  <button type="button" class="btn quiet-control show-all-btn" :class="{ active: expanded }"
    :aria-pressed="expanded" @click="$emit('toggle')">
    {{ expanded ? 'По страницам' : 'Показать все (' + count + ')' }}
  </button>
</template>

<script setup>
defineProps({
  count: { type: Number, required: true },
  expanded: { type: Boolean, required: true }
});
defineEmits(['toggle']);
</script>

<style scoped>
.show-all-btn {
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
  background: white;
  white-space: nowrap;
}
.show-all-btn:hover, .show-all-btn:focus-visible, .show-all-btn.active {
  background: var(--color-primary);
  color: white;
}
</style>
