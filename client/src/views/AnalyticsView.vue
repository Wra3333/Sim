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
              <EquipmentMultiSelect tag-filter
                :model-value="analyticsFilters.equipmentIds"
                @update:model-value="(v) => (analyticsFilters.equipmentIds = v)"
                :equipmentOptions="allEquipment"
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
              <thead><tr><th>Оборудование</th><th>Занятий</th><th>Время эксплуатации</th><th>Количество участников занятий</th><th>Последнее использование</th><th>Учебных групп</th><th>Преподавателей</th></tr></thead>
              <tbody><tr v-for="m in selectedMetrics" :key="m.id"><td>{{ m.name }}</td><td>{{ m.lessons }}</td><td>{{ formatHours(m.hours) }}</td><td>{{ m.people }}</td><td>{{ m.last || '—' }}</td><td>{{ m.groups }}</td><td>{{ m.teachers }}</td></tr></tbody>
            </table>
          </div>
          <p class="metric-note">Количество участников занятий (без исключения повторных участников).</p>
          <h4>Востребованность по числу занятий</h4>
          <div v-for="m in selectedMetrics" :key="m.id" class="bar-row">
            <div class="bar-label"><span>{{ m.name }}</span><strong>{{ m.lessons }}</strong></div>
            <div class="bar-track"><div :style="{ width: (m.lessons / comparisonMax * 100) + '%' }"></div></div>
          </div>
        </section>

        <div v-if="!loading && selectedMetrics.length > 1" class="detail-toolbar">
          <label v-if="selectedMetrics.length > 1">Подробная аналитика
            <select v-model="detailId" class="form-control">
              <option v-for="eq in filteredEquipment" :key="eq.id" :value="eq.id">{{ equipmentName(eq) }}</option>
            </select>
          </label>

        </div>
        <section v-if="!loading && detailMetrics && selectedMetrics.length > 0" class="detail-panel">
          <h3>{{ detailMetrics.name }}</h3>
          <p v-if="!detailMetrics.lessons" class="empty-hint">За выбранный период использование оборудования на занятиях не зарегистрировано.</p>
          <template v-else>
          <div class="metric-grid">
            <div><strong>{{ formatHours(detailMetrics.hours) }}</strong><span>Время эксплуатации</span></div>
            <div><strong>{{ detailMetrics.lessons }}</strong><span>Проведено занятий</span></div>
            <div><strong>{{ detailMetrics.people }}</strong><span>Количество участников занятий</span><span>(без исключения повторных участников)</span></div>
            <div><strong>{{ detailMetrics.last || '—' }}</strong><span>Последнее использование в периоде</span></div>
            <div><strong>{{ detailMetrics.groups }}</strong><span>Учебных групп</span></div>
            <div><strong>{{ detailMetrics.teachers }}</strong><span>Преподавателей</span></div>
          </div>
          <h4>Динамика занятий по месяцам</h4>
          <div v-if="!detailMetrics.months.length" class="empty-hint">Нет записей за выбранный период</div>
          <div v-for="m in detailMetrics.months" :key="m.label" class="bar-row">
            <div class="bar-label"><span>{{ m.label }}</span><strong>{{ m.count }}</strong></div>
            <div class="bar-track"><div :style="{ width: (m.count / detailMetrics.monthMax * 100) + '%' }"></div></div>
          </div>
          <h4>Уровни образования (количество занятий)</h4>
          <div v-for="m in detailMetrics.levels" :key="m.label" class="bar-row">
            <div class="bar-label"><span>{{ m.label }}</span><strong>{{ m.count }}</strong></div>
            <div class="bar-track"><div :style="{ width: (m.count / Math.max(1, detailMetrics.lessons) * 100) + '%' }"></div></div>
          </div>
          <p class="metric-note">Количество участников суммируется по уникальным занятиям с данным оборудованием; повторные посещения учитываются.</p>
          </template>
        </section>
        <h3 v-if="!loading && filteredEquipment.length" class="history-heading">Оборудование и история занятий</h3>

        <AnalyticsSkeleton v-if="loading" />

        <div v-else-if="filteredEquipment.length === 0" class="empty-state">
          <IconInbox class="empty-icon" />
          <span>Нет данных</span>
          <p class="empty-hint">Нет оборудования с проведёнными занятиями по выбранным фильтрам</p>
        </div>

        <EquipmentAccordion
          v-else
          :items="paginatedEquipment"
          :expanded-ids="expandedEquipment"
          :expanded-lesson-ids="expandedLessons"
          :get-lessons="getEquipmentLessons"
          :get-total-hours="getEquipmentTotalHours"
          :get-total-participants="getEquipmentTotalParticipants"
          :get-work-time-for-lesson="getWorkTimeForLesson"
          @toggle-equipment="toggleEquipment"
          @toggle-lesson="toggleLesson"
        />

        <button v-if="!loading && showPagination" type="button" class="btn btn-outline-primary btn-sm my-2" @click="showAll = !showAll; currentPage = 1">{{ showAll ? 'Свернуть' : 'Показать все (' + filteredEquipment.length + ')' }}</button>
      <Pagination
          v-if="!loading && showPagination && !showAll"
          v-model:current-page="currentPage"
          :total-pages="totalPages"
          :loading="loading"
        />
      </div>

      <!-- САЙДБАР: только > 1600px -->
      <aside v-if="!isNarrow && !isMobile" class="analytics-sidebar">
        <AnalyticsFilters />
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
                <EquipmentMultiSelect tag-filter
                  :model-value="analyticsFilters.equipmentIds"
                  @update:model-value="(v) => (analyticsFilters.equipmentIds = v)"
                  :equipmentOptions="allEquipment"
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
import { ref, computed, onMounted, onActivated, watch, onBeforeUnmount } from 'vue';
import { storeToRefs } from 'pinia';
import {
  useEquipmentStore, useLessonsStore, useTemplatesStore, useWorkTimeStore
} from '../stores';
import { useUiStore } from '../stores/ui.store';
import { useFormatters } from '../composables/useFormatters';
import { useToastStore } from '../stores/toastStore';
import Pagination from '../components/Pagination.vue';
import EquipmentMultiSelect from '../components/EquipmentMultiSelect.vue';
import AnalyticsFilters from '../components/analytics/AnalyticsFilters.vue';
import EquipmentAccordion from '../components/analytics/EquipmentAccordion.vue';
import AnalyticsSkeleton from '../components/analytics/AnalyticsSkeleton.vue';
import {
  IconAnalytics, IconEquipment, IconLessons,
  IconRefresh, IconReset, IconInbox, IconFilter
} from '../components/icons';
import { EDUCATION_LEVELS } from '../constants/education';

const uiStore = useUiStore();
const equipmentStore = useEquipmentStore();
const lessonsStore = useLessonsStore();
const templatesStore = useTemplatesStore();
const workTimeStore = useWorkTimeStore();
const toast = useToastStore();

const { allEquipment } = storeToRefs(equipmentStore);
const { items: lessonsItems } = storeToRefs(lessonsStore);
const { filters, pagination } = storeToRefs(uiStore);

const { formatHours } = useFormatters();

const loading = ref(false);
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

const showAll = ref(false);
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
const filteredLessons = computed(() => {
  let result = lessonsItems.value.filter(l => l.status === 'Проведено');
  const f = analyticsFilters.value;

  if (f.group) result = result.filter(l => l.group === f.group);
  if (f.participantType) result = result.filter(l => l.participant_type === f.participantType);
  if (f.dateFrom) result = result.filter(l => l.date >= f.dateFrom);
  if (f.dateTo) result = result.filter(l => l.date <= f.dateTo);
  if (f.faculty) result = result.filter(l => l.faculty === f.faculty);
  if (f.specialty) result = result.filter(l => l.specialty === f.specialty);
  if (f.course) result = result.filter(l => String(l.course) === String(f.course));
  if (f.teacher) result = result.filter(l => l.teacher === f.teacher);

  const dir = f.sortDirection === 'asc' ? 1 : -1;
  result.sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : 0;
    const db = b.date ? new Date(b.date).getTime() : 0;
    return (da - db) * dir;
  });

  return result;
});

// ============================================
//  ФИЛЬТРОВАННЫЕ WORKTIME — основа всех расчётов
// ============================================
const filteredWorkTime = computed(() => {
  const lessonIds = new Set(filteredLessons.value.map(l => String(l.id)));
  const selectedIds = (analyticsFilters.value.equipmentIds || []).map(String);

  return workTimeStore.items.filter(wt => {
    if (!lessonIds.has(String(wt.lesson_id))) return false;
    if (selectedIds.length > 0 && !selectedIds.includes(String(wt.equipment_id))) return false;
    return true;
  });
});

// Индивидуальные показатели, без суммирования разных единиц оборудования.
const detailId = ref(null);
const equipmentName = eq => eq.name || eq.title || eq.equipment_name || `Оборудование № ${eq.id}`;
const dateKey = value => String(value || '').slice(0, 10);
const distinctCount = values => new Set(values.filter(v => v != null && String(v).trim()).map(v => String(v).trim())).size;
const lessonMap = computed(() => new Map(lessonsItems.value.map(l => [String(l.id), l])));
const metricsById = computed(() => {
  const records = new Map();
  const lastDates = new Map();
  for (const wt of workTimeStore.items) {
    const id = String(wt.equipment_id);
    const date = dateKey(lessonMap.value.get(String(wt.lesson_id))?.date);
    if (date && date > (lastDates.get(id) || '')) lastDates.set(id, date);
  }
  for (const wt of filteredWorkTime.value) {
    const id = String(wt.equipment_id);
    if (!records.has(id)) records.set(id, []);
    records.get(id).push(wt);
  }
  const result = new Map();
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (const eq of allEquipment.value) {
    const id = String(eq.id);
    const rows = records.get(id) || [];
    const lessons = [...new Set(rows.map(wt => String(wt.lesson_id)))].map(id => lessonMap.value.get(id)).filter(Boolean);
    const dates = lessons.map(l => dateKey(l.date)).filter(Boolean).sort();
    const months = new Map();
    const levels = new Map();
    for (const l of lessons) {
      const month = dateKey(l.date).slice(0, 7);
      if (month) months.set(month, (months.get(month) || 0) + 1);
      const level = EDUCATION_LEVELS.find(x => String(x.value) === String(l.participant_type))?.label || l.participant_type || 'Не указано';
      levels.set(level, (levels.get(level) || 0) + 1);
    }
    // Заполняем пропущенные месяцы нулями в пределах выбранного периода/истории.
    const start = dateKey(analyticsFilters.value.dateFrom || dates[0]).slice(0, 7);
    const end = dateKey(analyticsFilters.value.dateTo || dates[dates.length - 1]).slice(0, 7);
    if (start && end && start <= end) {
      const d = new Date(start + '-01T00:00:00Z');
      for (let i = 0; i < 1200 && d.toISOString().slice(0, 7) <= end; i++, d.setUTCMonth(d.getUTCMonth() + 1)) {
        const key = d.toISOString().slice(0, 7);
        if (!months.has(key)) months.set(key, 0);
      }
    }
    const lastAll = lastDates.get(id);
    result.set(id, {
      id: eq.id, name: equipmentName(eq), lessons: lessons.length,
      hours: rows.reduce((s, wt) => s + (Number(wt.total_hours) || 0), 0),
      people: lessons.reduce((s, l) => s + (Number(l.students_count) || 0), 0),
      last: dates[dates.length - 1] || '',
      idle: lastAll ? Math.max(0, Math.floor((today - Date.parse(lastAll + 'T00:00:00Z')) / 86400000)) : null,
      days: distinctCount(dates), groups: distinctCount(lessons.map(l => l.group)), teachers: distinctCount(lessons.map(l => l.teacher)),
      months: [...months].sort(([a], [b]) => a.localeCompare(b)).map(([label, count]) => ({label, count})),
      monthMax: Math.max(1, ...months.values()),
      levels: [...levels].map(([label, count]) => ({label, count})).sort((a,b) => b.count - a.count)
    });
  }
  return result;
});
const selectedEquipmentIds = computed(() => new Set((analyticsFilters.value.equipmentIds || []).map(String)));
const equipmentScope = computed(() => allEquipment.value.filter(eq => !selectedEquipmentIds.value.size || selectedEquipmentIds.value.has(String(eq.id))));
const filteredEquipment = computed(() => equipmentScope.value.filter(eq => (metricsById.value.get(String(eq.id))?.lessons || 0) > 0));
const selectedMetrics = computed(() => selectedEquipmentIds.value.size ? filteredEquipment.value.map(eq => metricsById.value.get(String(eq.id))) : []);
const equipmentScopeCount = computed(() => equipmentScope.value.length);
const usedEquipmentCount = computed(() => filteredEquipment.value.length);
const formatPersonHours = value => Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
// Без фильтра оборудования учитываем все проведённые занятия, включая занятия без оборудования.
// При выборе оборудования учитываем только связанные с ним занятия, каждое один раз.
const summaryLessons = computed(() => {
  const ids = new Set(filteredWorkTime.value.map(wt => String(wt.lesson_id)));
  const lessons = selectedEquipmentIds.value.size
    ? filteredLessons.value.filter(l => ids.has(String(l.id)))
    : filteredLessons.value;
  return [...new Map(lessons.map(l => [String(l.id), l])).values()];
});
const totalPersonHours = computed(() => {
  const seconds = time => {
    const parts = String(time || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    return parts ? Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3] || 0) : NaN;
  };
  return summaryLessons.value.reduce((sum, l) => {
    const duration = (seconds(l.end_time) - seconds(l.start_time)) / 3600;
    return sum + (Number.isFinite(duration) && duration > 0 ? duration * Math.max(0, Number(l.students_count) || 0) : 0);
  }, 0);
});
const usagePercent = computed(() => equipmentScopeCount.value ? Math.round(usedEquipmentCount.value / equipmentScopeCount.value * 1000) / 10 : 0);
const uniqueLessonCount = computed(() => summaryLessons.value.length);
const comparisonMax = computed(() => Math.max(1, ...selectedMetrics.value.map(m => m.lessons)));
const detailMetrics = computed(() => metricsById.value.get(String(detailId.value)));
watch(filteredEquipment, list => {
  if (currentPage.value > Math.max(1, Math.ceil(list.length / pageSize.value))) currentPage.value = 1;
  if (!list.some(eq => String(eq.id) === String(detailId.value))) detailId.value = list[0]?.id ?? null;
}, { immediate: true });


const uniqueGroups = computed(() => {
  const groups = lessonsItems.value
    .map(item => item.group)
    .filter(g => g && g.trim() !== '');
  return [...new Set(groups)].sort();
});

// ============================================
//  ФУНКЦИИ ДЛЯ КАРТОЧКИ ОБОРУДОВАНИЯ
// ============================================
const getWorkTimeForLesson = (lessonId, equipmentId) =>
  filteredWorkTime.value.find(
    wt => String(wt.lesson_id) === String(lessonId) && String(wt.equipment_id) === String(equipmentId)
  );

const getEquipmentTotalHours = (equipmentId) => {
  return filteredWorkTime.value
    .filter(wt => String(wt.equipment_id) === String(equipmentId))
    .reduce((sum, wt) => sum + Number(wt.total_hours || 0), 0);
};

const getEquipmentTotalParticipants = (equipmentId) => {
  return getEquipmentLessons(equipmentId).reduce((sum, l) => sum + (Number(l.students_count) || 0), 0);
};

const getEquipmentLessons = (equipmentId) => {
  const lessonIds = new Set(
    filteredWorkTime.value
      .filter(wt => String(wt.equipment_id) === String(equipmentId))
      .map(wt => String(wt.lesson_id))
  );
  return filteredLessons.value.filter(l => lessonIds.has(String(l.id)));
};

// ============================================
//  ПАГИНАЦИЯ
// ============================================
const totalPages = computed(() =>
  Math.ceil(filteredEquipment.value.length / pageSize.value) || 1
);

const paginatedEquipment = computed(() => {
  if (showAll.value) return filteredEquipment.value;
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredEquipment.value.slice(start, start + pageSize.value);
});

const showPagination = computed(() =>
  filteredEquipment.value.length > pageSize.value
);

// ============================================
//  ДЕЙСТВИЯ
// ============================================
const toggleEquipment = (id) => {
  const i = expandedEquipment.value.indexOf(id);
  if (i === -1) expandedEquipment.value.push(id);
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

const loadAllData = async () => {
  loading.value = true;
  try {
    await Promise.all([
      equipmentStore.fetchAll(),
      lessonsStore.fetchAll(),
      templatesStore.fetchAll(),
      workTimeStore.fetchAll()
    ]);
  } catch (error) {
    console.error('Ошибка загрузки:', error);
    toast.error('Ошибка загрузки данных');
  } finally {
    loading.value = false;
  }
};

watch(
  () => filters.value.analytics,
  () => {
    currentPage.value = 1;
    expandedEquipment.value = [];
    expandedLessons.value = [];
  },
  { deep: true }
);

onMounted(loadAllData);
onActivated(loadAllData);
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
  width: 24px; height: 24px; stroke: #212529; flex-shrink: 0;
}
.toolbar-left h2 .title-text {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.toolbar-left .count { font-size: 13px; color: #888; white-space: nowrap; }
.toolbar-left .count-blue { color: #0d6efd; }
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
  border-color: #80bdff; outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25);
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
  background: #e7f1ff !important;
  color: #0d6efd !important;
  border-color: #0d6efd !important;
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
  color: #0d6efd; flex-shrink: 0;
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
.detail-panel h3, .history-heading { color: #07558e; font-size: 18px; margin: 0 0 16px; }
.detail-panel h4 { font-size: 15px; margin: 20px 0 12px; color: #34465b; }
.comparison-scroll { overflow-x: auto; }
.comparison-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.comparison-table th, .comparison-table td { padding: 12px; text-align: left; border-bottom: 1px solid #e8edf3; }
.comparison-table th { background: #f5f8fb; color: #536578; }
.metric-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(150px,1fr)); gap: 12px; }
.metric-grid > div { border: 1px solid #e1e7ef; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 5px; }
.metric-grid strong { font-size: 20px; color: #14243a; }
.metric-grid span, .metric-note { font-size: 13px; color: #65768a; }
.bar-row { margin: 10px 0; }
.bar-label { display:flex; justify-content:space-between; gap:12px; font-size:13px; margin-bottom:5px; }
.bar-track { height: 10px; border-radius: 4px; background: #eaf0f6; overflow:hidden; }
.bar-track > div { height:100%; background:#2676c8; border-radius:4px; }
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
.usage-track > div { height: 100%; background: #0d6efd; }
@media(max-width: 600px) { .summary-grid.stats-grid { grid-template-columns: 1fr; } }
</style>