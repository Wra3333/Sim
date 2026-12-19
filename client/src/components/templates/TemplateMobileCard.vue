<template>
  <div class="template-mobile-card" v-swipe="{left:equipmentNames.length > 3 && [expanded ? 'Свернуть' : 'Оборудование', () => expanded = !expanded], right:canEdit && ['Изменить', () => $emit('edit',template)]}" @click="canEdit && $emit('edit', template)">
    <div class="card-header">
      <span class="template-title">{{ template.title || 'Без названия' }}</span>
      <span class="status-badge" :class="template.is_active ? 'status-active' : 'status-inactive'">
        {{ template.is_active ? 'Активен' : 'Неактивен' }}
      </span>
    </div>

    <div v-if="template.category" class="card-row">
      <span class="label">Категория</span><span class="value">{{ template.category }}</span>
    </div>
    <div class="card-row">
      <span class="label">Дисциплина</span>
      <span class="value">{{ template.discipline || '—' }}</span>
    </div>
    <div class="card-row">
      <span class="label">Оборудование:</span>
      <span class="value">{{ equipmentCount }} поз.</span>
    </div>

    <div class="equipment-list" v-if="equipmentNames.length">
      <span v-for="(name, i) in (expanded ? equipmentNames : equipmentNames.slice(0, 3))" :key="i" class="equipment-chip">
        {{ name }}
      </span>
      <button type="button" v-if="equipmentNames.length > 3" class="equipment-chip more" :aria-expanded="expanded" :aria-label="expanded ? 'Свернуть список оборудования' : 'Показать всё оборудование'" :title="expanded ? 'Свернуть' : 'Показать всё оборудование'" @click.stop="expanded = !expanded">{{ expanded ? '−' : '+' }}</button>
    </div>

    <div v-if="Array.isArray(template.tags) && template.tags.length" class="template-meta-tags">
      <span v-for="tag in template.tags" :key="tag" class="template-meta-tag">#{{ tag }}</span>
    </div>
    <div v-if="canEdit" class="card-actions" @click.stop>
      <button class="btn btn-outline-secondary btn-sm" @click="$emit('edit', template)">
        <IconEdit class="btn-icon" /> Изменить
      </button>
      <button class="btn btn-outline-danger btn-sm" @click="$emit('delete', template.id)">
        <IconTrash class="btn-icon" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { vSwipe } from '../../composables/swipe'
import { useAuthStore } from '../../stores/auth.store';
const authStore = useAuthStore();
const canEdit = authStore.hasRole('admin','methodist','lab_assistant');
import { computed, ref } from 'vue';
import { IconEdit, IconTrash } from '../icons';

const expanded = ref(false);
const props = defineProps({
  template: { type: Object, required: true },
  allEquipment: { type: Array, default: () => [] }
});

defineEmits(['edit', 'delete', 'row-click']);

const equipmentCount = computed(() => (props.template.equipment_list || []).length);

const equipmentNames = computed(() => {
  const list = props.template.equipment_list || [];
  return list.map((item) => {
    const eq = props.allEquipment.find((e) => e.id === item.equipment_id);
    return eq?.name || item.name || `ID ${item.equipment_id}`;
  });
});
</script>

<style scoped>
.template-mobile-card {
  background: #fff; border: 1px solid #e9ecef; border-radius: 12px;
  padding: 14px; margin-bottom: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05); cursor: pointer;
}
.card-header {
  display: flex; justify-content: space-between; align-items: flex-start;
  gap: 8px; margin-bottom: 10px;
}
.template-title {
  font-weight: 600; font-size: 15px; color: #212529;
  flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.status-badge {
  font-size: 11px; padding: 2px 8px; border-radius: 10px; white-space: nowrap;
}
.status-active { background: #d1e7dd; color: #0f5132; }
.status-inactive { background: #f8d7da; color: #842029; }
.card-row {
  display: flex; justify-content: space-between; font-size: 13px;
  padding: 4px 0; gap: 8px;
}
.card-row .label { color: #6c757d; flex-shrink: 0; }
.card-row .value { color: #212529; text-align: right; }

.equipment-list {
  display: flex; flex-wrap: wrap; gap: 4px;
  margin-top: 8px; padding-top: 8px;
  border-top: 1px solid #f1f3f5;
}
.equipment-chip {
  font-size: 11px; padding: 2px 8px; border-radius: 10px;
  background: #f1f3f5; color: #495057;
  max-width: 100%; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap;
}
.equipment-chip.more { background: var(--color-primary-light); color: var(--color-primary); }

.card-actions {
  display: flex; gap: 6px; margin-top: 10px;
  padding-top: 10px; border-top: 1px solid #f1f3f5;
}
.card-actions .btn { height: 34px; padding: 4px 10px; }

.template-meta-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; min-width: 0; }
.template-meta-tag { background: var(--color-primary-light); color: var(--color-primary-dark); border-radius: 4px; padding: 2px 6px; font-size: 11px; line-height: 1.4; overflow-wrap: anywhere; max-width: 100%; }
.equipment-chip.more {
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  padding: 0 4px;
  border: 1px solid var(--color-border);
  font-size: 15px;
  line-height: 1.2;
  cursor: pointer;
}
.card-actions .btn {min-width:40px;min-height:40px}
.card-row .value {overflow-wrap:anywhere;min-width:0}
</style>