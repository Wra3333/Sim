<template>
  <div class="filter-tabs" role="group" :aria-label="label">
    <button v-for="option in options" :key="option.value" type="button"
      :aria-pressed="modelValue === option.value" @click="$emit('update:modelValue', option.value)">
      {{ option.label }} <span v-if="option.count != null">{{ option.count }}</span>
    </button>
  </div>
</template>

<script setup>
defineProps({ modelValue: null, options: { type: Array, required: true }, label: { type: String, required: true } });
defineEmits(['update:modelValue']);
</script>

<style scoped>
.filter-tabs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-bottom: 12px; }
.filter-tabs button { border: 1px solid transparent; background: transparent; color: var(--color-text);
  min-height: 36px; border-radius: 6px; padding: 6px 10px; font-weight: 500; }
.filter-tabs button:hover { background: var(--color-bg); }
.filter-tabs button[aria-pressed='true'] {
  background: var(--color-primary-light); color: var(--color-primary-dark); border-color: var(--color-primary-light);
}
.filter-tabs span { color: var(--color-text-secondary); font-size: 12px; margin-inline-start: 3px; }
</style>
