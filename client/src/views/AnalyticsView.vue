<template>
  <div class="analytics-view">
    <div class="analytics-layout">
      <div class="analytics-main">
        <div class="toolbar">
          <div class="toolbar-left">
            <h2>
              <IconAnalytics class="title-icon" />
              <span class="title-text">Аналитика оборудования</span>
            </h2>
          </div>

          <div class="toolbar-right">
        <ReportButton kind="analytics" :filters="pageQuery" :items="paginatedEquipment" :total="usedEquipmentCount" />
            <button
              v-if="isNarrow || isMobile"
              class="btn btn-outline-secondary btn-sm"
              :class="{ 'btn-active': mobileFiltersOpen }"
              @click="mobileFiltersOpen = true"
            >
              <IconFilter class="btn-icon" />
              <span class="btn-text">Фильтры</span>
              <span v-if="activeFiltersCount > 0" class="badge">{{ activeFiltersCount }}</span>
            </button>

            <button class="btn btn-outline-secondary btn-sm" @click="loadAllData">
              <IconRefresh class="btn-icon" />
              <span class="btn-text">Обновить</span>
            </button>
          </div>
        </div>

        <!-- DESKTOP: фильтры — только > 1600px -->
        <div v-if="!isNarrow && !isMobile" class="filters">
          <div class="filters-row">
            <div class="filter-group">
              <label>Группа</label>
              <select v-model="analyticsFilters.group" class="form-control">
                <option value="">Все группы</option>
                <option v-for="group in uniqueGroups" :key="group" :value="group">{{ group }}</option>
              </select>
            </div>

            <div class="filter-group">
              <label>Уровни образования</label>
              <select v-model="analyticsFilters.participantType" class="form-control">
                <option value="">Все категории</option>
                <option v-for="level in EDUCATION_LEVELS" :key="level.value" :value="level.value">
                  {{ level.label }}
                </option>
              </select>
            </div>

            <div class="filter-group date-filters">
              <label>От</label>
              <input v-model="analyticsFilters.dateFrom" type="date" class="form-control" />
              <label>До</label>
              <input v-model="analyticsFilters.dateTo" type="date" class="form-control" />
            </div>

            <div class="filter-group actions">
              <button class="btn btn-outline-secondary" @click="resetFilters">
                <IconReset class="btn-icon" />
                Сбросить
              </button>
            </div>
          </div>

          <div class="filters-row equipment-row">
            <div class="filter-group equipment-filter">
              <label>Оборудование</label>
              <PagedEquipmentSelect tag-filter
                :model-value="analyticsFilters.equipmentIds"
                @update:model-value="(v) => (analyticsFilters.equipmentIds = v)"
                placeholder="Поиск по названию, инв. номеру..."
                :onlyWorking="false"
              />
            </div>
          </div>
        </div>

        <div v-if="!loading" class="stats-grid summary-grid">
          <div class="stat-card summary-card">
            <div class="stat-icon"><IconEquipment /></div>
            <div class="stat-info">
              <div class="stat-label">Используемое оборудование</div>
              <div class="stat-value">{{ usedEquipmentCount }} из {{ equipmentScopeCount }}</div>
              <div class="usage-track"><div :style="{ width: usagePercent + '%' }"></div></div>
              <div class="stat-label">{{ usagePercent.toLocaleString('ru-RU') }}% {{ selectedEquipmentIds.size ? 'выбранного оборудования' : 'оборудования' }} задействовано</div>
            </div>
          </div>
          <div class="stat-card summary-card">
            <div class="stat-icon"><IconLessons /></div>
            <div class="stat-info">
              <div class="stat-label">Проведено занятий</div>
              <div class="stat-value">{{ uniqueLessonCount }}</div>
              <div class="stat-label">{{ selectedEquipmentIds.size ? 'С выбранным оборудованием' : 'Все проведённые занятия' }}</div>
            </div>
          </div>
          <div class="stat-card summary-card">
            <div class="stat-icon"><IconLessons /></div>
            <div class="stat-info">
              <div class="stat-label">Человеко-часы</div>
              <div class="stat-value">{{ formatPersonHours(totalPersonHours) }}</div>
              <div class="stat-label">{{ selectedEquipmentIds.size ? 'По занятиям с выбранным оборудованием' : 'По всем проведённым занятиям' }}</div>
            </div>
          </div>
        </div>

        <section v-if="!loading && selectedMetrics.length > 1" class="detail-panel">
          <h3>Сравнение оборудования</h3>
          <div class="comparison-scroll">
            <table class="comparison-table">
              <thead><tr><th>Оборудование</th><th>Занятий</th><th>Время эксплуатации</th><th>Человеко-часы</th><th>Количество участников занятий</th><th>Последнее использование</th><th>Учебных групп</th><th>Преподавателей</th></tr></thead>
              <tbody><tr v-for="m in selectedMetrics" :key="m.id"><td>{{ m.name }}</td><td>{{ m.lessons }}</td><td>{{ formatHours(m.hours) }}</td><td>{{ formatPersonHours(m.personHours) }}</td><td>{{ m.people }}</td><td>{{ m.last || '—' }}</td><td>{{ m.groups }}</td><td>{{ m.teachers }}</td></tr></tbody>
            </table>
          </div>
          <p class="metric-note">Количество участников занятий (без исключения повторных участников).</p>
          <AnalyticsColumnChart title="Востребованность по числу занятий" :items="comparisonSeries" />
        </section>

        <div v-if="!loading && selectedMetrics.length > 1" class="detail-toolbar">
          <label v-if="selectedMetrics.length > 1">Подробная аналитика
            <select v-model="detailId" class="form-control">
              <option v-for="eq in selectedMetrics" :key="eq.id" :value="eq.id">{{ eq.name }}</option>
            </select>
          </label>

        </div>
        <section v-if="!loading && detailMetrics && selectedMetrics.length > 0" class="detail-panel">
          <h3>{{ detailMetrics.name }}</h3>
          <p v-if="!detailMetrics.lessons" class="empty-hint">За выбранный период использование оборудования на занятиях не зарегистрировано.</p>
          <template v-else>
          <div class="metric-grid">
            <div><strong>{{ formatHours(detailMetrics.hours) }}</strong><span>Время эксплуатации</span></div>
            <div><strong>{{ formatPersonHours(detailMetrics.personHours) }}</strong><span>Человеко-часы</span></div>
            <div><strong>{{ detailMetrics.lessons }}</strong><span>Проведено занятий</span></div>
            <div><strong>{{ detailMetrics.people }}</strong><span>Количество участников занятий</span><span>(без исключения повторных участников)</span></div>
            <div><strong>{{ detailMetrics.last || '—' }}</strong><span>Последнее использование в периоде</span></div>
            <div><strong>{{ detailMetrics.groups }}</strong><span>Учебных групп</span></div>
            <div><strong>{{ detailMetrics.teachers }}</strong><span>Преподавателей</span></div>
          </div>
          <div class="detail-charts">
            <AnalyticsColumnChart title="Динамика занятий по месяцам" :items="detailMetrics.months" compact />
            <AnalyticsColumnChart title="Занятия по уровням образования" :items="detailMetrics.levels" />
          </div>
          <p class="metric-note">Количество участников суммируется по уникальным занятиям с данным оборудованием; повторные посещения учитываются.</p>
          </template>
        </section>
        <h3 v-if="!loading && usedEquipmentCount" class="history-heading">Оборудование и история занятий</h3>

        <AnalyticsSkeleton v-if="loading" />

        <div v-else-if="usedEquipmentCount === 0" v-show="!pageFailed" class="empty-state">
          <IconInbox class="empty-icon" />
          <span>Нет данных</span>
          <p class="empty-hint">Нет оборудования с проведёнными занятиями по выбранным фильтрам</p>
        </div>

        <div v-else class="analytics-table-wrap">
          <table class="table analytics-table">
            <thead><tr>
              <th v-for="column in analyticsColumns" :key="column.key" scope="col"
                :aria-sort="metricSort.field === column.key ? (metricSort.direction === 'asc' ? 'ascending' : 'descending') : null">
                <button type="button" @click="sortMetrics(column.key)">
                  {{ column.label }}<span aria-hidden="true">{{ metricSort.field === column.key ? (metricSort.direction === 'asc' ? '↑' : '↓') : '↕' }}</span>
                </button>

              </th>
            </tr></thead>
            <tbody>
              <template v-for="equipment in paginatedEquipment" :key="equipment.id">
                <tr>
                  <td><button type="button" class="analytics-equipment-name" :aria-expanded="expandedEquipment.includes(equipment.id)"
                    @click="toggleEquipment(equipment.id)">{{ equipment.name }}</button></td>
                  <td>{{ equipment.inventory_number }}</td>
                  <td>{{ equipment.working_status }}</td>
                  <td>{{ formatHours(equipment.hours) }}</td>
                  <td>{{ formatPersonHours(equipment.personHours) }}</td>
                  <td>{{ equipment.people }}</td>
                  <td>{{ equipment.lessonCount }}</td>
                </tr>
                <tr v-if="expandedEquipment.includes(equipment.id)" class="analytics-history-row"><td colspan="7">
                  <p v-if="detailStat[equipment.id]" class="analytics-item-stats">
                    {{ formatPersonHours(detailStat[equipment.id].personHours) }} чел.-ч · {{ detailStat[equipment.id].groups }} групп · {{ detailStat[equipment.id].teachers }} преподавателей
                  </p>
                  <AnalyticsColumnChart v-if="detailStat[equipment.id] && !selectedEquipmentIds.size" title="Динамика занятий по месяцам"
                    :items="detailStat[equipment.id].months" compact />
        <EquipmentAccordion
          :items="[equipment]"
          :expanded-ids="expandedEquipment"
          :expanded-lesson-ids="expandedLessons"
          :get-lessons="getEquipmentLessons"
          :history="histories"
          @load-history="loadHistory"
          :get-total-hours="getEquipmentTotalHours"
          :get-total-participants="getEquipmentTotalParticipants"
          :get-work-time-for-lesson="getWorkTimeForLesson"
          @toggle-equipment="toggleEquipment"
          @toggle-lesson="toggleLesson"
        />

                </td></tr>
              </template>
            </tbody>
          </table>
        </div>

        <button v-if="!loading && showPagination" type="button" class="btn btn-outline-primary btn-sm my-2" @click="toggleShowAll()">{{ showAll ? 'По страницам' : 'Показать все (' + usedEquipmentCount + ')' }}</button>
        <PageLoadError v-if="pageFailed" :partial="paginatedEquipment.length > 0" @retry="retryPage" />
        <div v-else-if="hasMore && !loading && !loadingMore" ref="pageSentinel" style="height: 1px"></div>
        <span v-if="loadingMore" role="status">Загрузка…</span>
        <Pagination
          v-if="!loading && showPagination && !showAll"
          v-model:current-page="currentPage"
          :total-pages="totalPages"
          :loading="loading"
        />
      </div>

      <!-- САЙДБАР: только > 1600px -->
      <aside v-if="!isNarrow && !isMobile" class="analytics-sidebar">
        <AnalyticsFilters :lessons="lessonsItems" />
      </aside>
    </div>

    <!-- OFF-CANVAS -->
    <transition name="drawer-fade">
      <div v-if="mobileFiltersOpen" class="drawer-overlay" @click.self="mobileFiltersOpen = false">
        <transition name="drawer-slide" appear>
          <div class="drawer-window">
            <div class="drawer-header">
              <h3><IconFilter class="drawer-icon" /> Фильтры</h3>
              <button class="drawer-close" @click="mobileFiltersOpen = false">×</button>
            </div>
            <div class="drawer-body">
              <div class="drawer-section-title">Базовые</div>

              <div class="filter-group">
                <label>Группа</label>
                <select v-model="analyticsFilters.group" class="form-control">
                  <option value="">Все группы</option>
                  <option v-for="group in uniqueGroups" :key="group" :value="group">{{ group }}</option>
                </select>
              </div>

              <div class="filter-group">
                <label>Уровни образования</label>
                <select v-model="analyticsFilters.participantType" class="form-control">
                  <option value="">Все категории</option>
                  <option v-for="level in EDUCATION_LEVELS" :key="level.value" :value="level.value">
                    {{ level.label }}
                  </option>
                </select>
              </div>

              <div class="filter-group">
                <label>От</label>
                <input v-model="analyticsFilters.dateFrom" type="date" class="form-control" />
              </div>

              <div class="filter-group">
                <label>До</label>
                <input v-model="analyticsFilters.dateTo" type="date" class="form-control" />
              </div>

              <div class="filter-group">
                <label>Оборудование</label>
                <PagedEquipmentSelect tag-filter
                  :model-value="analyticsFilters.equipmentIds"
                  @update:model-value="(v) => (analyticsFilters.equipmentIds = v)"
                    placeholder="Поиск..."
                  :onlyWorking="false"
                />
              </div>
            </div>
            <div class="drawer-footer">
              <button class="btn btn-outline-secondary" @click="resetFilters">
                <IconReset class="btn-icon" /> Сбросить
              </button>
              <button class="btn btn-primary" @click="mobileFiltersOpen = false">Применить</button>
            </div>
          </div>
        </transition>
      </div>
    </transition>
  </div>
</template>

<script setup>
import ReportButton from '../components/ReportButton.vue';
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue';
import { storeToRefs } from 'pinia';
import { useUiStore } from '../stores/ui.store';
import { useFormatters } from '../composables/useFormatters';
import { useToastStore } from '../stores/toastStore';
import Pagination from '../components/Pagination.vue';
import PageLoadError from '../components/PageLoadError.vue';
import { useServerPages } from '../composables/useServerPages';
import { lessonsApi, workTimeApi } from '../api';
import PagedEquipmentSelect from '../components/PagedEquipmentSelect.vue';
import AnalyticsFilters from '../components/analytics/AnalyticsFilters.vue';
import EquipmentAccordion from '../components/analytics/EquipmentAccordion.vue';
import AnalyticsSkeleton from '../components/analytics/AnalyticsSkeleton.vue';
import AnalyticsColumnChart from '../components/analytics/AnalyticsColumnChart.vue';
import {
  IconAnalytics, IconEquipment, IconLessons,
  IconRefresh, IconReset, IconInbox, IconFilter
} from '../components/icons';
import { EDUCATION_LEVELS } from '../constants/education';

const uiStore = useUiStore();
const toast = useToastStore();

const lessonsItems = ref([]);
const { filters, pagination } = storeToRefs(uiStore);

const { formatHours } = useFormatters();

const expandedEquipment = ref([]);
const expandedLessons = ref([]);

// ===== MOBILE (≤ 1275px) =====
const isMobile = ref(false);
let mediaQuery = null;
const mobileFiltersOpen = ref(false);

const updateIsMobile = (e) => { isMobile.value = e.matches; };

// ===== NARROW (≤ 1600px) =====
const isNarrow = ref(false);
let narrowQuery = null;

const updateIsNarrow = (e) => { isNarrow.value = e.matches; };

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(max-width: 1275px)');
    isMobile.value = mediaQuery.matches;
    mediaQuery.addEventListener('change', updateIsMobile);

    narrowQuery = window.matchMedia('(max-width: 1600px)');
    isNarrow.value = narrowQuery.matches;
    narrowQuery.addEventListener('change', updateIsNarrow);
  }
});

onBeforeUnmount(() => {
  if (mediaQuery) mediaQuery.removeEventListener('change', updateIsMobile);
  if (narrowQuery) narrowQuery.removeEventListener('change', updateIsNarrow);
});

const analyticsFilters = computed({
  get: () => filters.value.analytics || {
    group: '', participantType: '', dateFrom: '', dateTo: '',
    equipmentIds: [], faculty: '', specialty: '', course: '',
    teacher: '', sortDirection: 'desc'
  },
  set: (val) => { filters.value.analytics = val; }
});

const analyticsPagination = computed({
  get: () => pagination.value.analytics || { page: 1, size: 5 },
  set: (val) => { pagination.value.analytics = val; }
});

const currentPage = computed({
  get: () => analyticsPagination.value.page || 1,
  set: (val) => { analyticsPagination.value = { ...analyticsPagination.value, page: val }; }
});

const pageSize = computed(() => analyticsPagination.value.size || 5);

const activeFiltersCount = computed(() => {
  let n = 0;
  const f = analyticsFilters.value;
  if (f.group) n++;
  if (f.participantType) n++;
  if (f.dateFrom) n++;
  if (f.dateTo) n++;
  if (f.equipmentIds?.length) n++;
  if (f.faculty) n++;
  if (f.specialty) n++;
  if (f.course) n++;
  if (f.teacher) n++;
  return n;
});

// ============================================
//  ФИЛЬТРАЦИЯ ЗАНЯТИЙ
// ============================================
const selectedEquipmentIds = computed(() => new Set(analyticsFilters.value.equipmentIds || []));
const analyticsColumns = [
  { key: 'name', label: 'Оборудование' },
  { key: 'inventory', label: 'Инв. номер' }, { key: 'status', label: 'Состояние' },
  { key: 'hours', label: 'Время использования' }, { key: 'personHours', label: 'Человеко-часы' },
  { key: 'people', label: 'Учтённые участия' },
  { key: 'lessonCount', label: 'Занятия' }
];
const metricSort = ref({ field: '', direction: 'asc' });
function sortMetrics(field) {
  const direction = metricSort.value.field === field && metricSort.value.direction === 'desc' ? 'asc' : 'desc';
  metricSort.value = { field, direction };
}
const pageQuery = computed(() => Object.fromEntries(Object.entries({
  ...analyticsFilters.value, metricSort: metricSort.value.field, metricDirection: metricSort.value.direction
})
  .filter(([, value]) => value != null && value !== '')));
const summary = ref({ equipmentScopeCount: 0, lessonCount: 0, personHours: 0, comparison: [] });
const detailId = ref(null);
const {
  items: paginatedEquipment, total: usedEquipmentCount, loading, loadingMore, failed: pageFailed,
  sentinel: pageSentinel, hasMore, showAll, totalPages, showPagination, toggleShowAll, load: loadPage, retry: retryPage
} = useServerPages({
  page: currentPage, pageSize, filters: pageQuery,
  request: async (params, append) => (await workTimeApi.analytics({ ...params, summary: !append })).data,
  onResult: (data, append) => {
    if (append) return;
    summary.value = data;
    if (!data.comparison.some(item => item.id === detailId.value)) detailId.value = data.comparison[0]?.id ?? null;
  }
});
const equipmentScopeCount = computed(() => summary.value.equipmentScopeCount);
const uniqueLessonCount = computed(() => summary.value.lessonCount);
const totalPersonHours = computed(() => summary.value.personHours);
const selectedMetrics = computed(() => summary.value.comparison);
const formatPersonHours = value => Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const usagePercent = computed(() => equipmentScopeCount.value ? Math.round(usedEquipmentCount.value / equipmentScopeCount.value * 1000) / 10 : 0);
const comparisonSeries = computed(() => selectedMetrics.value.map(metric => ({ id: metric.id, label: metric.name, count: metric.lessons })));
const detailMetrics = computed(() => {
  const item = selectedMetrics.value.find(metric => metric.id === detailId.value);
  return item && { ...item, levels: item.levels.map(level => ({
    ...level, label: EDUCATION_LEVELS.find(option => String(option.value) === String(level.label))?.label || level.label
  })) };
});
const groupOptions = ref([]);
const uniqueGroups = groupOptions;

const histories = ref({});
const detailStat = ref({});
async function loadHistory(equipmentId) {
  if (!histories.value[equipmentId]) histories.value[equipmentId] = { records: [], page: 1, total: null };
  const state = histories.value[equipmentId];
  if (state.loading || (state.total !== null && state.records.length >= state.total)) return;
  state.loading = true;
  state.failed = false;
  try {
    const { data } = await workTimeApi.analytics({ ...pageQuery.value, equipmentId, page: state.page, limit: 12 });
    state.records.push(...data.items);
    state.page++;
    state.total = data.total;
  } catch {
    state.failed = true;
  } finally {
    state.loading = false;
  }
}
const getEquipmentLessons = id => histories.value[id]?.records.map(record => record.lesson) || [];
const getWorkTimeForLesson = (lessonId, id) => histories.value[id]?.records.find(row => row.lesson_id === lessonId);
const getEquipmentTotalHours = id => paginatedEquipment.value.find(item => item.id === id)?.hours || 0;
const getEquipmentTotalParticipants = id => paginatedEquipment.value.find(item => item.id === id)?.people || 0;

const toggleEquipment = (id) => {
  const i = expandedEquipment.value.indexOf(id);
  if (i === -1) {
    expandedEquipment.value.push(id);
    if (!histories.value[id]) {
      loadHistory(id);
      const target = detailStat.value;
      workTimeApi.analytics({ ...pageQuery.value, equipmentIds: [id], page: 1, limit: 1 })
        .then(({ data }) => { target[id] = data.comparison[0]; })
        .catch(() => toast.error('Не удалось загрузить показатели оборудования'));
    }
  }
  else expandedEquipment.value.splice(i, 1);
};

const toggleLesson = (id) => {
  const i = expandedLessons.value.indexOf(id);
  if (i === -1) expandedLessons.value.push(id);
  else expandedLessons.value.splice(i, 1);
};

const resetFilters = () => {
  uiStore.resetFilters('analytics');
  expandedEquipment.value = [];
  expandedLessons.value = [];
  mobileFiltersOpen.value = false;
};

function clearHistory() {
  histories.value = {};
  detailStat.value = {};
  expandedEquipment.value = [];
  expandedLessons.value = [];
}

async function loadAllData() {
  clearHistory();
  await Promise.all([loadPage(), lessonsApi.options().then(({ data }) => {
    lessonsItems.value = data.dimensions;
    groupOptions.value = data.groups;
  }).catch(() => toast.error('Не удалось загрузить варианты фильтров'))]);
}

watch(pageQuery, clearHistory, { deep: true });
onMounted(() => {
  window.addEventListener('paged-list-refresh', loadAllData);
  loadAllData();
});
onBeforeUnmount(() => window.removeEventListener('paged-list-refresh', loadAllData));
</script>

<style scoped>
.analytics-view { padding: 0; margin: 0 auto; }

/* ==========================================
   LAYOUT
   ========================================== */
.analytics-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 16px;
  align-items: start;
}
.analytics-layout:has(.analytics-main:only-child) {
  grid-template-columns: 1fr;
}

.analytics-main { min-width: 0; }
.analytics-sidebar { position: sticky; top: 16px; }

/* ==========================================
   TOOLBAR
   ========================================== */
.toolbar {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 20px; gap: 12px; flex-wrap: wrap;
}

.toolbar-left {
  display: flex; align-items: center; gap: 12px;
  flex-wrap: wrap; min-width: 0;
}

.toolbar-left h2 {
  font-size: 24px; font-weight: 600; margin: 0;
  color: #212529; display: flex; align-items: center; gap: 8px;
  min-width: 0;
}
.toolbar-left h2 .title-icon {
  width: 24px; height: 24px; stroke: currentColor; flex-shrink: 0;
}
.toolbar-left h2 .title-text {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.toolbar-left .count { font-size: 13px; color: #888; white-space: nowrap; }
.toolbar-left .count-blue { color: var(--color-primary); }
.toolbar-left .count-green { color: #198754; }

.toolbar-right { display: flex; gap: 8px; flex-wrap: wrap; }

/* ==========================================
   ФИЛЬТРЫ (desktop)
   ========================================== */
.filters {
  display: flex; flex-direction: column; gap: 12px;
  margin-bottom: 20px; background: #f8f9fa;
  padding: 16px; border-radius: 8px;
}

.filters-row {
  display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;
}

.equipment-row {
  border-top: 1px solid #e9ecef; padding-top: 12px;
}

.filter-group {
  display: flex; flex-direction: column; gap: 4px; flex: 1;
}
.filter-group label {
  font-size: 13px; font-weight: 500; color: #495057; margin: 0;
}
.filter-group .form-control {
  padding: 6px 12px; border: 1px solid #ced4da; border-radius: 6px;
  font-size: 14px; min-width: 200px; background: white;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.filter-group .form-control:focus {
  border-color: var(--color-primary-ring); outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

.date-filters {
  flex-direction: row; align-items: center; gap: 6px;
}
.date-filters label { font-size: 13px; color: #888; }
.date-filters .form-control { min-width: 150px; }

.equipment-filter { flex: 1; min-width: 300px; }

.actions {
  flex-direction: row; align-items: flex-end;
  gap: 8px; padding-top: 0;
}

/* ==========================================
   КНОПКИ
   ========================================== */
.btn {
  padding: 6px 16px; border: 1px solid transparent; border-radius: 6px;
  font-size: 14px; cursor: pointer; transition: all 0.15s;
  display: inline-flex; align-items: center; gap: 6px;
}
.btn .btn-icon { width: 16px; height: 16px; stroke: currentColor; }
.btn .badge {
  background: #dc3545; color: white; border-radius: 999px;
  padding: 0 6px; font-size: 10.5px; line-height: 16px;
  min-width: 16px; text-align: center;
}
.btn-outline-secondary {
  background: transparent; color: #6c757d; border-color: #6c757d;
}
.btn-outline-secondary:hover { background: #6c757d; color: white; }
.btn-sm { padding: 4px 12px; font-size: 13px; }
.btn-active {
  background: var(--color-primary-light) !important;
  color: var(--color-primary) !important;
  border-color: var(--color-primary) !important;
}

/* ==========================================
   СТАТИСТИКА
   ========================================== */
.stats-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 16px; margin-bottom: 24px;
}

.stat-card {
  background: white; padding: 16px 20px; border-radius: 12px;
  display: flex; align-items: center; gap: 14px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-icon {
  width: 32px; height: 32px; display: flex;
  align-items: center; justify-content: center;
  color: var(--color-brand-icon); flex-shrink: 0;
}
.stat-icon svg { width: 28px; height: 28px; stroke: currentColor; }
.stat-value { font-size: 24px; font-weight: 700; color: #1a1a2e; }
.stat-label { font-size: 13px; color: #888; }

.empty-state { text-align: center; padding: 60px 0; color: #6c757d; }
.empty-icon {
  width: 48px; height: 48px; stroke: #6c757d; margin-bottom: 12px;
}
.empty-state span { font-size: 18px; display: block; }
.empty-hint { margin-top: 8px; font-size: 14px; color: #adb5bd; }

/* ==========================================
   OFF-CANVAS
   ========================================== */
.drawer-overlay {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45);
  z-index: 1000; display: flex; justify-content: flex-end;
}
.drawer-window {
  background: white; width: 90vw; max-width: 420px; height: 100%;
  display: flex; flex-direction: column;
  box-shadow: -20px 0 60px rgba(0, 0, 0, 0.25);
  overflow: hidden; margin-left: auto;
}
.drawer-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px; border-bottom: 1px solid #e9ecef; flex-shrink: 0;
}
.drawer-header h3 {
  font-size: 16px; font-weight: 600; margin: 0; color: #212529;
  display: flex; align-items: center; gap: 8px;
}
.drawer-header .drawer-icon { width: 18px; height: 18px; stroke: #212529; }
.drawer-close {
  background: none; border: none; font-size: 26px; line-height: 1;
  color: #6c757d; cursor: pointer; padding: 0 6px;
}
.drawer-close:hover { color: #212529; }
.drawer-body {
  padding: 16px 20px; overflow-y: auto; flex: 1;
  display: flex; flex-direction: column; gap: 12px;
}
.drawer-section-title {
  font-size: 12px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.05em; color: #6c757d;
  padding-top: 8px; border-top: 1px dashed #e9ecef; margin-top: 4px;
}
.drawer-section-title:first-child { padding-top: 0; border-top: none; margin-top: 0; }
.drawer-footer {
  display: flex; justify-content: space-between; gap: 8px;
  padding: 14px 20px; border-top: 1px solid #e9ecef; flex-shrink: 0;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active { transition: opacity 0.2s ease; }
.drawer-fade-enter-from,
.drawer-fade-leave-to { opacity: 0; }
.drawer-slide-enter-active,
.drawer-slide-leave-active { transition: transform 0.25s ease; }
.drawer-slide-enter-from,
.drawer-slide-leave-to { transform: translateX(100%); }

/* ==========================================
   АДАПТИВ
   ========================================== */
@media (max-width: 1600px) {
  .analytics-layout { grid-template-columns: 1fr; }
  .analytics-sidebar { display: none; }

  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
  }
  .stat-card { padding: 14px 16px; }
}

@media (max-width: 1275px) {
  .analytics-view { padding: 0 10px; }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    margin-bottom: 16px;
  }

  .toolbar-left {
    justify-content: flex-start;
    gap: 8px;
  }
  .toolbar-left h2 { font-size: 20px; gap: 6px; }
  .toolbar-left h2 .title-icon { width: 22px; height: 22px; }

  .toolbar-right {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
    width: 100%;
  }
  .toolbar-right .btn {
    flex: 1 1 0;
    min-width: 0;
    height: 40px;
    padding: 6px 12px;
    font-size: 13px;
    justify-content: center;
    white-space: nowrap;
  }
  .toolbar-right .btn .btn-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .stats-grid {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 16px;
  }
  .stat-card {
    padding: 12px 14px;
    gap: 10px;
    border-radius: 10px;
  }
  .stat-icon { width: 28px; height: 28px; }
  .stat-icon svg { width: 24px; height: 24px; }
  .stat-value { font-size: 20px; }
  .stat-label { font-size: 12px; }

  .drawer-body .filter-group .form-control { height: 40px; font-size: 14px; }
  .drawer-footer { flex-direction: column; }
  .drawer-footer .btn { width: 100%; justify-content: center; height: 42px; }
}

@media (max-width: 768px) {
  .toolbar-left h2 { font-size: 18px; }
  .toolbar-left h2 .title-text {
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
  }

  .stats-grid {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .stat-card { padding: 10px 12px; }
  .stat-icon { width: 24px; height: 24px; }
  .stat-icon svg { width: 20px; height: 20px; }
  .stat-value { font-size: 18px; }
  .stat-label { font-size: 11.5px; }
}

@media (max-width: 480px) {
  .analytics-view { padding: 0 6px; }
  .stats-grid { grid-template-columns: 1fr; }
  .toolbar-right .btn { height: 38px; font-size: 12.5px; }
  .drawer-window { width: 100vw; max-width: 100vw; }
  .drawer-body { padding: 16px 14px 20px; }
}

.detail-panel { border: 1px solid #dce3eb; border-radius: 12px; padding: 20px; margin-bottom: 16px; background: #fff; }
.detail-panel h3, .history-heading { color: var(--color-text, #263342); font-size: 18px; margin: 0 0 16px; }
.comparison-scroll { overflow-x: auto; }
.comparison-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.comparison-table th, .comparison-table td { padding: 12px; text-align: left; border-bottom: 1px solid #e8edf3; }
.comparison-table th { background: #f5f8fb; color: #536578; }
.metric-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(150px,1fr)); gap: 12px; }
.metric-grid > div { border: 1px solid #e1e7ef; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 5px; }
.metric-grid strong { font-size: 20px; color: #14243a; }
.metric-grid span, .metric-note { font-size: 13px; color: #65768a; }
.detail-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: 12px;
  margin: 16px 0;
}
.detail-toolbar { display:flex; flex-wrap:wrap; gap:12px; margin-bottom:16px; }
.detail-toolbar label { display:flex; flex-direction:column; gap:5px; font-size:13px; flex:1; min-width:180px; }
.detail-toolbar select { padding:8px; border:1px solid #dce3eb; border-radius:6px; background:#fff; max-width:100%; }
.detail-toggle { margin-bottom:16px; }
@media(max-width:480px) { .detail-panel { padding:12px; } .metric-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .metric-grid strong { font-size:16px; } }

.summary-grid.stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.summary-card { align-items: flex-start; border: 1px solid #dce3eb; }
.summary-card .stat-info { flex: 1; min-width: 0; }
.summary-card .stat-value { margin: 5px 0; }
.usage-track { height: 4px; border-radius: 4px; overflow: hidden; background: #e5eaf0; margin: 7px 0; }
.usage-track > div { height: 100%; background: var(--color-primary); }
@media(max-width: 600px) { .summary-grid.stats-grid { grid-template-columns: 1fr; } }

.analytics-table-wrap { overflow: clip; border: 1px solid var(--color-border); border-radius: 10px; }
.analytics-table { margin: 0; min-width: 580px; }
.analytics-table :is(th, td) { padding: 9px 12px; }
.analytics-table :is(th button, .analytics-equipment-name) { border: 0; background: transparent; color: var(--color-text); text-align: start; padding: 0; font-weight: 600; }
.analytics-table :is(th button, .analytics-equipment-name):hover { text-decoration: underline; }
.analytics-history-row :deep(.equipment-header) { display: none; }
.analytics-history-row :deep(.column-chart) { margin-bottom: 8px; }
.analytics-item-stats { margin-bottom: 8px; color: var(--color-text-secondary); }
@media(max-width:1200px){.analytics-table-wrap {overflow:auto;max-height:70dvh}}
</style>
