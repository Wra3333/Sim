<template>
  <div class="problem-sidebar">
    <!-- Статистика проблем - показываем ТОЛЬКО если есть проблемы -->
    <div v-if="hasProblems" class="sidebar-card stats-card">
      <div class="stats-list">
        <div class="stat-item" @click="goToLessons">
          <div class="stat-icon">
            <IconAlert class="stat-icon-svg" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ problemLessons.length }}</span>
            <span class="stat-label">Некорректных занятия</span>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>
        <div class="stat-item" @click="goToTemplates">
          <div class="stat-icon">
            <IconTemplates class="stat-icon-svg" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ problemTemplates.length }}</span>
            <span class="stat-label">Некорректных шаблонов</span>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>
      </div>
    </div>

    <!-- Проблемное оборудование - показываем ТОЛЬКО если есть -->
    <div v-if="problemEquipment.length > 0" class="sidebar-card">
      <div class="card-header">
        <h4>
          <IconRepairs class="h-icon" />
          Неисправное оборудование
        </h4>
        <span class="badge-count">{{ problemEquipment.length }}</span>
        <button 
          v-if="problemEquipment.length > limit"
          class="btn btn-sm toggle-btn"
          @click="toggleExpand('equipment')"
        >
          <IconPlus v-if="!expanded.equipment" class="toggle-icon" />
          <IconClose v-else class="toggle-icon" />
        </button>
      </div>
      <div class="problem-list" :class="{ expanded: expanded.equipment }">
        <div 
          v-for="eq in displayItems('equipment')" 
          :key="eq.id"
          class="problem-item"
        >
          <span class="problem-name">{{ eq.name }}</span>
          <span class="problem-status" :class="getProblemStatusClass(eq)">
            <IconAlert class="status-icon" />
            {{ getProblemStatusText(eq) }}
          </span>
        </div>
        <button type="button" v-if="problemEquipment.length > limit" class="btn btn-sm show-more" @click="toggleExpand('equipment')">
          {{ expanded.equipment ? 'Свернуть' : `Показать все (${problemEquipment.length})` }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  IconAlert,
  IconTemplates,
  IconRepairs,
  IconPlus,
  IconClose,
  IconChevronRight
} from './icons';

const router = useRouter();

const props = defineProps({
  lessons: {
    type: Array,
    default: () => []
  },
  templates: {
    type: Array,
    default: () => []
  },
  equipmentList: {
    type: Array,
    default: () => []
  },
  limit: {
    type: Number,
    default: 3
  }
});

// Состояние развёрнутости
const expanded = ref({
  equipment: false
});

const toggleExpand = (key) => {
  expanded.value[key] = !expanded.value[key];
};

const displayItems = (type) => {
  const items = {
    equipment: problemEquipment.value
  };
  
  const list = items[type] || [];
  return expanded.value[type] ? list : list.slice(0, props.limit);
};

// Навигация
const goToLessons = () => {
  router.push('/lessons');
};

const goToTemplates = () => {
  router.push('/templates');
};

// ============================================
//  ПРОВЕРКА: ПРОБЛЕМНОЕ ЛИ ОБОРУДОВАНИЕ
// ============================================
// Проблемное — «Требует ремонта», «В ремонте», «Списан»,
// а также write_off «На списание» / «Списан».
// «Исправен» и «Частично неисправен» — допустимы.
const isEquipmentProblematic = (eq) => {
  if (!eq) return false;
  return (
    eq.working_status === 'Требует ремонта' ||
    eq.working_status === 'В ремонте' ||
    eq.working_status === 'Списан' ||
    eq.write_off_status === 'На списание' ||
    eq.write_off_status === 'Списан'
  );
};

const getEquipmentById = (id) => {
  return props.equipmentList.find(e => e.id === id) || null;
};

// ============================================
//  ПРОБЛЕМНЫЕ ЗАНЯТИЯ
// ============================================
const isLessonProblem = (lesson) => {
  if (!lesson.equipment_list || lesson.equipment_list.length === 0) return false;
  if (lesson.status !== 'Запланировано') return false;

  for (const item of lesson.equipment_list) {
    const eq = getEquipmentById(item.equipment_id);
    if (isEquipmentProblematic(eq)) return true;
  }
  return false;
};

const problemLessons = computed(() => {
  return props.lessons.filter(lesson => isLessonProblem(lesson));
});

// ============================================
//  ПРОБЛЕМНОЕ ОБОРУДОВАНИЕ
// ============================================
const problemEquipment = computed(() => {
  return props.equipmentList.filter(eq => isEquipmentProblematic(eq));
});

// ============================================
//  ПРОБЛЕМНЫЕ ШАБЛОНЫ
// ============================================
const problemTemplates = computed(() => {
  const problemIds = problemEquipment.value.map(e => e.id);
  return props.templates.filter(t => {
    if (!t.equipment_list) return false;
    const eqIds = t.equipment_list.map(item => item.equipment_id);
    return eqIds.some(id => problemIds.includes(id));
  });
});

// ============================================
//  ЕСТЬ ЛИ КАКИЕ-ЛИБО ПРОБЛЕМЫ
// ============================================
const hasProblems = computed(() => {
  return problemLessons.value.length > 0 || problemTemplates.value.length > 0;
});

// ============================================
//  ОТОБРАЖЕНИЕ СТАТУСА ОБОРУДОВАНИЯ
// ============================================
const getProblemStatusText = (eq) => {
  if (!eq) return 'Неизвестно';
  if (eq.write_off_status === 'Списан') return 'Списан';
  return eq.working_status;
};

const getProblemStatusClass = (eq) => {
  if (!eq) return 'status-warn';
  if (
    eq.working_status === 'Требует ремонта' ||
    eq.working_status === 'Списан' ||
    eq.write_off_status === 'На списание' ||
    eq.write_off_status === 'Списан'
  ) {
    return 'status-bad';
  }
  return 'status-warn';
};
</script>

<style scoped>
.problem-sidebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 100%;
  overflow: hidden;
}

.sidebar-card {
  background: white;
  border-radius: 8px;
  padding: 16px;
  border: 1px solid #e9ecef;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
}

.sidebar-card.stats-card {
  background: white;
  border-color: #e9ecef;
  padding: 12px 16px;
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #f1f3f5;
  cursor: pointer;
  transition: all 0.15s;
  width: 100%;
  box-sizing: border-box;
}

.stat-item:hover {
  background: #f8f9fa;
  border-color: #dee2e6;
}

.stat-item .stat-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #6c757d;
}

.stat-item .stat-icon .stat-icon-svg {
  width: 20px;
  height: 20px;
  stroke: currentColor;
}

.stat-item .stat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.stat-item .stat-value {
  font-size: 16px;
  font-weight: 700;
  color: #212529;
  line-height: 1.2;
}

.stat-item .stat-label {
  font-size: 13px;
  color: #6c757d;
}

.stat-item .stat-arrow {
  width: 16px;
  height: 16px;
  stroke: #ced4da;
  flex-shrink: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  gap: 8px;
  flex-wrap: wrap;
}

.card-header h4 {
  margin: 0;
  font-size: 13px;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #495057;
  font-weight: 600;
}

.card-header h4 .h-icon {
  width: 16px;
  height: 16px;
  stroke: #495057;
}

.badge-count {
  background: #f1f3f5;
  color: #495057;
  font-size: 11px;
  padding: 1px 10px;
  border-radius: 10px;
  font-weight: 600;
  flex-shrink: 0;
}

.toggle-btn {
  padding: 0 6px !important;
  font-size: 12px !important;
  line-height: 1.5 !important;
  background: transparent;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  color: #6c757d;
  cursor: pointer;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
}

.toggle-btn:hover {
  background: #f8f9fa;
}

.toggle-btn .toggle-icon {
  width: 12px;
  height: 12px;
  stroke: #6c757d;
}

.problem-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 200px;
  transition: max-height 0.3s ease;
  overflow-y: auto;
  width: 100%;
}

.problem-list.expanded {
  max-height: 600px;
}

.problem-list::-webkit-scrollbar {
  width: 3px;
}

.problem-list::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 4px;
}

.problem-list::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 4px;
}

.problem-list::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

.problem-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  border-bottom: 1px solid #f0f0f0;
  font-size: 13px;
  min-width: 0;
  overflow: hidden;
}

.problem-item:last-child {
  border-bottom: none;
}

.problem-name {
  flex: 1;
  font-weight: 500;
  color: #212529;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.problem-status {
  font-size: 10px;
  padding: 1px 10px;
  border-radius: 10px;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 500;
}

.problem-status .status-icon {
  width: 10px;
  height: 10px;
  stroke: currentColor;
}

.problem-status.status-warn {
  background: #f1f3f5;
  color: #6c757d;
}

.problem-status.status-bad {
  background: #f1f3f5;
  color: #dc3545;
}

.show-more {
  font-size: 12px;
  color: var(--color-primary);
  padding: 4px 0;
  text-align: center;
  cursor: pointer;
  user-select: none;
  transition: color 0.15s;
  font-weight: 500;
}

.show-more:hover {
  color: var(--color-primary-dark);
  text-decoration: underline;
}

.btn {
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-sm {
  padding: 2px 8px;
  font-size: 12px;
}
</style>