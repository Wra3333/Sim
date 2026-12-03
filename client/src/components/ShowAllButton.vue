<template>
  <button type="button" class="btn show-all-btn" :class="{ active: expanded }"
    :aria-pressed="expanded" @click="$emit('toggle')">
    {{ expanded ? 'Свернуть' : 'Показать все (' + count + ')' }}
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
  color: #007bba;
  border: 1px solid #007bba;
  background: white;
  white-space: nowrap;
}
.show-all-btn:hover, .show-all-btn:focus-visible, .show-all-btn.active {
  background: #007bba;
  color: white;
}
</style>
