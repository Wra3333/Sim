<template>
  <div class="page-load-error">
    <p role="status">{{ partial ? 'Не удалось загрузить следующую порцию' : 'Не удалось загрузить список' }}</p>
    <button type="button" class="btn btn-outline-primary" @click="$emit('retry')">
      Повторить загрузку
    </button>
  </div>
</template>

<script setup>
defineProps({ partial: Boolean });
defineEmits(['retry']);
</script>

<style scoped>
.page-load-error {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 32px 16px;
  text-align: center;
}

.page-load-error p {
  margin: 0;
  color: var(--color-text-secondary);
}
</style>
