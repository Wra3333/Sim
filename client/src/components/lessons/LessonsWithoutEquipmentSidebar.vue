<template>
  <section class="missing-card">
    <header class="missing-header">
      <IconLessons class="header-icon" />
      <h3>Занятия без оборудования</h3>
      <span class="count">{{ total ?? missingLessons.length }}</span>
    </header>
    <p v-if="!missingLessons.length" class="empty">Все занятия имеют оборудование</p>
    <div v-else class="missing-list">
      <button v-for="lesson in visibleLessons" :key="lesson.id" type="button"
        class="lesson-row" :title="lesson.title" @click="$emit('edit', lesson)">
        <span class="lesson-title">{{ lesson.title || 'Без названия' }}</span>
        <span class="lesson-meta">{{ formatDate(lesson.date) }}<template v-if="lesson.group"> · {{ lesson.group }}</template></span>
        <span class="lesson-status">{{ lesson.status }}</span>
      </button>
    </div>
    <button v-if="missingLessons.length > limit" type="button" class="toggle" @click="expanded = !expanded">
      {{ expanded ? 'Свернуть' : `Показать все (${missingLessons.length})` }}
    </button>
      <button v-if="expanded && total > missingLessons.length" type="button" class="toggle" @click="$emit('load-more')">Загрузить ещё</button>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { IconLessons } from '../icons';

const props = defineProps({ lessons: { type: Array, default: () => [] }, limit: { type: Number, default: 5 }, total: Number });
defineEmits(['edit', 'load-more']);
const expanded = ref(false);
function hasEquipment(lesson) {
  let list = lesson.equipment_list;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { return true; }
  }
  return Array.isArray(list) && list.some(item => item?.equipment_id != null && String(item.equipment_id).trim() !== '' && Number(item.equipment_id) > 0);
}
const missingLessons = computed(() => props.lessons.filter(lesson => !hasEquipment(lesson))
  .sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.id) - Number(a.id)));
const visibleLessons = computed(() => expanded.value ? missingLessons.value : missingLessons.value.slice(0, props.limit));
function formatDate(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : 'Без даты';
}
</script>

<style scoped>
.missing-card { border: 1px solid #dee2e6; border-radius: 8px; padding: 14px; background: #fff; min-width: 0; }
.missing-header { display: flex; align-items: center; gap: 7px; color: var(--color-primary-dark); margin-bottom: 8px; }
.header-icon { width: 16px; height: 16px; flex: 0 0 16px; stroke: currentColor; }
.missing-header h3 { font-size: 14px; line-height: 1.3; font-weight: 600; margin: 0; flex: 1; }
.count { font-size: 12px; border-radius: 12px; padding: 2px 7px; background: #e5eff8; color: var(--color-primary-dark); }
.missing-list { max-height: 340px; overflow-y: auto; }
.lesson-row { display: flex; flex-direction: column; gap: 4px; text-align: left; width: 100%; border: 0; border-bottom: 1px solid #e9ecef; background: transparent; padding: 9px 3px; cursor: pointer; font: inherit; }
.lesson-row:hover, .lesson-row:focus-visible { background: #edf5fc; }
.lesson-title { color: var(--color-primary-dark); font-size: 13px; font-weight: 500; overflow-wrap: anywhere; }
.lesson-meta, .empty { font-size: 12px; color: #6c757d; margin: 0; overflow-wrap: anywhere; }
.lesson-status { font-size: 11px; color: #6c757d; }
.toggle { display: block; margin: 9px auto 0; border: 0; background: transparent; color: var(--color-primary); cursor: pointer; font-size: 12px; padding: 5px; }
</style>
