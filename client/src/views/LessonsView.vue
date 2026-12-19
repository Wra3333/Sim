<template>
  <div ref="lessonsWrapper" class="lessons-wrapper" :class="{ 'is-mobile': isMobile, 'is-narrow': isNarrow }">
    <div class="lessons-main">
      <h2>
        <IconLessons class="title-icon" />
        Учебный журнал
      </h2>
      <p>Управление занятиями</p>

      <AttentionPanel v-if="isNarrow || isMobile" ref="notices" kind="lessons" :editable="canCreate" @edit="openEditForm" />

      <div class="toolbar">
        <ReportButton kind="lessons" :filters="pageQuery" :items="paginatedItems" :total="totalItems" />
        <button
          v-if="canCreate"
          class="btn btn-primary"
          @click="toggleCreateForm"
        >
          <IconPlus class="btn-icon" />
          <span class="btn-text">Создать занятие</span>
        </button>

        <ShowAllButton
          v-if="!loading && showPagination"
          :count="totalItems"
          :expanded="showAll"
          @toggle="toggleShowAll"
        />

        <button
          class="btn btn-outline-secondary toolbar-filters btn-mobile-icon"
          :class="{ 'btn-active': mobileFiltersOpen }"
          @click="mobileFiltersOpen = true"
        >
          <IconFilter class="btn-icon" />
          <span class="btn-text">Фильтры</span>
          <span v-if="activeFiltersCount > 0" class="badge">{{ activeFiltersCount }}</span>
        </button>

        <span v-if="!isNarrow && !isMobile" class="hotkey-hint">
          Нажмите <kbd>Enter</kbd> для открытия/закрытия формы
        </span>
      </div>

      <FilterTabs :model-value="quickFilter" label="Быстрый фильтр по дате" :options="lessonPresets" @update:model-value="setQuickFilter" />
      <!-- Таблица при достаточной ширине контейнера -->
      <template v-if="!isMobile">
        <!-- Встроенные фильтры на широком контейнере -->
        <div v-if="!isNarrow" class="filters">
          <div class="filters-row">
            <!-- ДАТА ПРОВЕДЕНИЯ — НА ПЕРВОМ МЕСТЕ -->
            <div class="filter-group date-filters">
              <label>Дата проведения</label>
              <div class="date-inputs">
                <input v-model="lessonsFilters.dateFrom" type="date" class="form-control date-input" placeholder="От" />
                <span class="date-separator">—</span>
                <input v-model="lessonsFilters.dateTo" type="date" class="form-control date-input" placeholder="До" />
              </div>
            </div>

            <div class="filter-group">
              <label>Статус</label>
              <select v-model="lessonsFilters.status" class="form-control">
                <option value="">Все статусы</option>
                <option value="Запланировано">Запланировано</option>
                <option value="Проведено">Проведено</option>
                <option value="Отменено">Отменено</option>
              </select>
            </div>

            <div class="filter-group">
              <label>Группа</label>
              <select v-model="lessonsFilters.group" class="form-control">
                <option value="">Все группы</option>
                <option v-for="group in uniqueGroups" :key="group" :value="group">
                  {{ group }}
                </option>
              </select>
            </div>

            <div class="filter-group">
              <label>Поиск</label>
              <input
                v-model="lessonsFilters.search"
                type="text"
                class="form-control"
                placeholder="Поиск по названию..."
              />
            </div>

            <div class="filter-group actions">
              <button class="btn btn-outline-secondary" @click="resetAllFilters">
                <IconReset class="btn-icon" />
                Сбросить
              </button>
            </div>
          </div>
        </div>

        <LessonsTableSkeleton v-if="loading" />

        <div v-else-if="paginatedItems.length === 0" v-show="!pageFailed" class="empty-state">
          <IconList class="empty-icon" />
          <span>Нет занятий</span>
        </div>

        <div v-else class="table-container">
          <table class="lessons-table">
            <thead>
              <tr>
                <th v-for="column in sortColumns" :key="column.key" :class="column.css" scope="col"
                    :aria-sort="sortField === column.key ? (sortDirection === 'desc' ? 'descending' : 'ascending') : null">
                  <button type="button" @click="toggleSort(column.key)">
                    {{ column.label }}<span aria-hidden="true">{{ sortField === column.key ? (sortDirection === 'desc' ? '↓' : '↑') : '↕' }}</span>
                  </button>
                </th>
                <th class="col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              <LessonCard
                v-for="lesson in paginatedItems"
                :key="lesson.id"
                :lesson="lesson"
                @row-click="openEditForm"
                @complete="completeLesson"
                @cancel="cancelLesson"
                @edit="openEditForm"
                @duplicate="duplicateLesson"
                @delete="deleteLesson"
              />
            </tbody>
          </table>
        </div>
      </template>

      <!-- Карточки при узком контейнере -->
      <template v-else>
        <LessonsTableSkeleton v-if="loading" />

        <div v-else-if="paginatedItems.length === 0" v-show="!pageFailed" class="empty-state">
          <IconList class="empty-icon" />
          <span>Нет занятий</span>
        </div>

        <div v-else class="lessons-cards">
          <small v-if="canCreate && paginatedItems.some(item => item.status === 'Запланировано')" class="swipe-help">Смахните карточку занятия<br>← Провести · Отменить →</small>
          <LessonMobileCard
            v-for="lesson in paginatedItems"
            :key="lesson.id"
            :lesson="lesson"
            @edit="openEditForm"
            @complete="completeLesson"
                @cancel="cancelLesson"
            @duplicate="duplicateLesson"
            @delete="deleteLesson"
          />
        </div>
      </template>

      <PageLoadError v-if="pageFailed" :partial="paginatedItems.length > 0" @retry="retryPage" />
      <div v-else-if="hasMore && !loading && !loadingMore" ref="pageSentinel" style="height: 1px"></div>
      <span v-if="loadingMore" role="status">Загрузка…</span>
      <Pagination
        v-if="!loading && showPagination && !showAll"
        v-model:current-page="currentPage"
        :total-pages="totalPages"
        :loading="loading"
      />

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
                <!-- ДАТА ПРОВЕДЕНИЯ — НА ПЕРВОМ МЕСТЕ -->
                <div class="filter-group">
                  <label>Дата проведения — от</label>
                  <input v-model="lessonsFilters.dateFrom" type="date" class="form-control" />
                </div>
                <div class="filter-group">
                  <label>Дата проведения — до</label>
                  <input v-model="lessonsFilters.dateTo" type="date" class="form-control" />
                </div>

                <div class="filter-group">
                  <label>Статус</label>
                  <select v-model="lessonsFilters.status" class="form-control">
                    <option value="">Все статусы</option>
                    <option value="Запланировано">Запланировано</option>
                    <option value="Проведено">Проведено</option>
                    <option value="Отменено">Отменено</option>
                  </select>
                </div>
                <div class="filter-group">
                  <label>Группа</label>
                  <select v-model="lessonsFilters.group" class="form-control">
                    <option value="">Все группы</option>
                    <option v-for="group in uniqueGroups" :key="group" :value="group">{{ group }}</option>
                  </select>
                </div>
                <div class="filter-group">
                  <label>Поиск</label>
                  <input v-model="lessonsFilters.search" type="text" class="form-control" placeholder="Поиск по названию..." />
                </div>
                <div class="drawer-advanced-filters">
                  <LessonsAdvancedFilters :lessons="lessonsItems" />
                </div>
              </div>
              <div class="drawer-footer">
                <button class="btn btn-outline-secondary" @click="resetAllFilters">
                  <IconReset class="btn-icon" /> Сбросить
                </button>
                <button class="btn btn-primary" @click="mobileFiltersOpen = false">Применить</button>
              </div>
            </div>
          </transition>
        </div>
      </transition>

      <LessonFormDrawer ref="formDrawer"
        :visible="showForm"
        :lesson="editingItem"
        :duplicate-source="duplicatingItem"
        :equipment-options="allEquipment"
        :template-options="templatesItems"
        :lessons="lessonsItems"
        @close="closeForm"
        @save="onSaved"
      />

      <ConfirmModal
        v-model:visible="show"
        :title="config.title"
        :message="config.message"
        :confirm-text="config.confirmText"
        :cancel-text="config.cancelText"
        :confirm-variant="config.confirmVariant"
        @confirm="onConfirm"
        @cancel="onCancel"
      />
    </div>

    <!-- Сайдбар на широком контейнере -->
    <div v-if="!isNarrow && !isMobile" class="lessons-sidebar">
      <AttentionPanel ref="notices" kind="lessons" :editable="canCreate" @edit="openEditForm" />
      <LessonsWithoutEquipmentSidebar
        v-if="!loading"
        :lessons="missingLessons"
        :total="missingTotal"
        @load-more="loadMissing"
        @edit="openEditForm"
      />
    </div>
  </div>
</template>

<script setup>
import ReportButton from '../components/ReportButton.vue';
import ShowAllButton from '../components/ShowAllButton.vue';
import { ref, computed, onMounted, onActivated, onBeforeUnmount, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useLessonsStore } from '../stores';
import { useUiStore } from '../stores/ui.store';
import { useToastStore } from '../stores/toastStore';
import { useAuthStore } from '../stores/auth.store';
import { useUrlSync } from '../composables/useUrlSync';
import { useFormShortcut } from '../composables/useFormShortcut';
import { useConfirm } from '../composables/useConfirm';
import LessonCard from '../components/lessons/LessonCard.vue';
import LessonMobileCard from '../components/lessons/LessonMobileCard.vue';
import LessonFormDrawer from '../components/lessons/LessonFormDrawer.vue';
import LessonsTableSkeleton from '../components/lessons/LessonsTableSkeleton.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import AttentionPanel from '../components/AttentionPanel.vue';
const notices = ref(null);
import LessonsWithoutEquipmentSidebar from '../components/lessons/LessonsWithoutEquipmentSidebar.vue';
import LessonsAdvancedFilters from '../components/lessons/LessonsAdvancedFilters.vue';
import { refDebounced } from '@vueuse/core';
import { cleanPageFilters, useServerPages } from '../composables/useServerPages';
import { lessonsApi, equipmentApi, templatesApi } from '../api';
import FilterTabs from '../components/FilterTabs.vue';
import Pagination from '../components/Pagination.vue';
import PageLoadError from '../components/PageLoadError.vue';
import {
  IconLessons, IconPlus, IconReset, IconList, IconFilter
} from '../components/icons';

const uiStore = useUiStore();
const lessonsStore = useLessonsStore();
const toast = useToastStore();
const authStore = useAuthStore();
const canCreate = computed(() => authStore.hasRole('admin', 'methodist', 'lab_assistant'));

const { show, config, confirm, onConfirm, onCancel } = useConfirm();

const lessonsItems = ref([]);
const uniqueGroups = ref([]);
const missingLessons = ref([]);
const missingTotal = ref(0);
const missingPage = ref(1);
let missingRequest = 0;
let missingBusy = false;
async function loadMissing(reset = false) {
  if (!reset && missingBusy) return;
  const id = ++missingRequest;
  missingBusy = true;
  const page = reset ? 1 : missingPage.value + 1;
  try {
    const { data } = await lessonsApi.attention('missing', page);
    if (id !== missingRequest) return;
    missingLessons.value = reset ? data.items : [...missingLessons.value, ...data.items];
    missingPage.value = page;
    missingTotal.value = data.total;
  } catch {
    if (id === missingRequest) toast.error('Не удалось загрузить занятия без оборудования');
  } finally {
    if (id === missingRequest) missingBusy = false;
  }
}
const templatesItems = ref([]);
const allEquipment = ref([]);
const { filters, pagination, editing } = storeToRefs(uiStore);

// Адаптация по доступной ширине страницы, включая открытое боковое меню.
const lessonsWrapper = ref(null);
const availableWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 0);
const isMobile = computed(() => availableWidth.value <= 1100);
const isNarrow = computed(() => availableWidth.value <= 1400);
const mobileFiltersOpen = ref(false);
let layoutObserver = null;

function updateLayoutWidth() {
  const width = lessonsWrapper.value?.clientWidth;
  if (width > 0) availableWidth.value = width;
}

onMounted(() => {
  updateLayoutWidth();
  if (typeof ResizeObserver !== 'undefined' && lessonsWrapper.value) {
    layoutObserver = new ResizeObserver(updateLayoutWidth);
    layoutObserver.observe(lessonsWrapper.value);
  }
  window.addEventListener('resize', updateLayoutWidth);
});
onActivated(updateLayoutWidth);
onBeforeUnmount(() => {
  layoutObserver?.disconnect();
  window.removeEventListener('resize', updateLayoutWidth);
});

const { openFromUrl } = useUrlSync({
  resolvers: {
    lesson: async id => (await lessonsApi.getById(id)).data
  }
});

const focusedItem = ref(null);

const editingItem = computed(() => editing.value.lesson === focusedItem.value?.id ? focusedItem.value : null);

// ← Копия занятия для дублирования (без id)
const duplicatingItem = computed(() => {
  const id = uiStore.duplicating?.lesson;
  if (!id) return null;
  const src = focusedItem.value;
  if (!src) return null;

  const { id: _omit, created_at, updated_at, ...rest } = src;
  return {
    ...rest,
    title: src.title
  };
});

const showForm = computed({
  get: () =>
    (editing.value.lesson !== null && editingItem.value !== null)
    || (uiStore.duplicating?.lesson !== null && duplicatingItem.value !== null)
    || uiStore.creating.lesson,
  set: (val) => { if (!val) uiStore.closeEdit('lesson'); }
});

const lessonsFilters = computed({
  get: () => filters.value.lessons || {
    status: '', group: '', search: '', dateFrom: '', dateTo: '',
    faculty: '', specialty: '', course: '', participant_type: '',
    teacher: '', sortField: 'date', sortDirection: 'desc'
  },
  set: (val) => { filters.value.lessons = val; }
});

const sortField = computed({
  get: () => lessonsFilters.value.sortField || 'date',
  set: (val) => { lessonsFilters.value = { ...lessonsFilters.value, sortField: val }; }
});

const sortDirection = computed({
  get: () => lessonsFilters.value.sortDirection || 'desc',
  set: (val) => { lessonsFilters.value = { ...lessonsFilters.value, sortDirection: val }; }
});

const sortColumns = [
  { key: 'date', label: 'Когда', css: 'col-when' },
  { key: 'title', label: 'Занятие', css: 'col-title' },
  { key: 'group', label: 'Группа', css: 'col-group' },
  { key: 'teacher', label: 'Преподаватель', css: 'col-teacher' },
  { key: 'students_count', label: 'Студентов', css: 'col-students' },
  { key: 'status', label: 'Статус', css: 'col-status' }
];
const toggleSort = (field) => {
  if (sortField.value === field) {
    sortDirection.value = sortDirection.value === 'desc' ? 'asc' : 'desc';
  } else {
    sortField.value = field;
    sortDirection.value = 'desc';
  }
  resetPage();
};

const lessonsPagination = computed({
  get: () => pagination.value.lessons || { page: 1, size: 7 },
  set: (val) => { pagination.value.lessons = val; }
});

const currentPage = computed({
  get: () => lessonsPagination.value.page || 1,
  set: (val) => { lessonsPagination.value = { ...lessonsPagination.value, page: val }; }
});

const activeFiltersCount = computed(() => {
  let n = 0;
  const f = lessonsFilters.value;
  if (f.status) n++;
  if (f.group) n++;
  if (f.search) n++;
  if (f.dateFrom) n++;
  if (f.dateTo) n++;
  if (f.faculty) n++;
  if (f.specialty) n++;
  if (f.course) n++;
  if (f.participant_type) n++;
  if (f.teacher) n++;
  return n;
});

const pageSize = 7;
const searchTerm = refDebounced(computed(() => lessonsFilters.value.search?.trim()), 200);
const pageQuery = computed(() => {
  const { sortField, sortDirection, search, ...filters } = lessonsFilters.value;
  return cleanPageFilters({ ...filters, search: searchTerm.value, sortField, sortDirection });
});
const {
  items: paginatedItems, total: totalItems, loading, loadingMore, failed: pageFailed,
  sentinel: pageSentinel, hasMore, showAll, totalPages, showPagination,
  toggleShowAll, load: loadPage, retry: retryPage
} = useServerPages({
  page: currentPage, pageSize, filters: pageQuery,
  request: async params => (await lessonsApi.getAll(params)).data
});
const resetPage = () => { currentPage.value = 1; };

async function loadData() {
  notices.value?.refresh();
  await Promise.allSettled([
    loadPage(),
    lessonsApi.options().then(({ data }) => { lessonsItems.value = data.dimensions; uniqueGroups.value = data.groups; }),
    loadMissing(true)
  ]);
}

const quickFilter = ref('');
const lessonPresets = [
  { value: '', label: 'Все даты' }, { value: 'today', label: 'Сегодня' },
  { value: 'week', label: 'На этой неделе' }, { value: 'nextWeek', label: 'На следующей неделе' },
  { value: 'overdue', label: 'Просроченные' }
];
const localDate = date => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')
].join('-');
function setQuickFilter(value) {
  quickFilter.value = value;
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  if (value === 'nextWeek') monday.setDate(monday.getDate() + 7);
  const week = value === 'week' || value === 'nextWeek';
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  lessonsFilters.value = {
    ...lessonsFilters.value,
    dateFrom: value === 'today' ? localDate(now) : week ? localDate(monday) : '',
    dateTo: value === 'today' ? localDate(now) : week ? localDate(sunday) : '',
    status: value === 'overdue' ? 'Запланировано' : '',
    timing: value === 'overdue' ? value : '',
    cutoff: value === 'overdue' ? localDate(now) + 'T' + now.toTimeString().slice(0, 8) : ''
  };
}
async function cancelLesson(lesson) {
  if (!canCreate.value || lesson.status !== 'Запланировано') return;
  const accepted = await confirm({
    title: 'Отменить занятие',
    message: 'Перевести занятие «' + lesson.title + '» в статус «Отменено»?',
    confirmText: 'Отменить занятие',
    confirmVariant: 'warning'
  });
  if (!accepted) return;
  try {
    await lessonsStore.update(lesson.id, { status: 'Отменено' });
    await loadData();
    toast.success('Занятие отменено');
  } catch (error) {
    toast.error(error.response?.data?.message || 'Не удалось отменить занятие');
  }
}

const resetAllFilters = () => {
  quickFilter.value = '';
  uiStore.resetFilters('lessons');
  resetPage();
  mobileFiltersOpen.value = false;
};

const openCreateForm = () => uiStore.openCreate('lesson');

const openEditForm = async (lesson) => {
  if (!lesson?.id) return;
  try {
    focusedItem.value = (await lessonsApi.getById(lesson.id)).data;
    uiStore.openEdit('lesson', lesson.id);
  } catch { toast.error('Не удалось открыть занятие'); }
};

// ← Дублирование занятия
const duplicateLesson = (lesson) => {
  if (!lesson?.id) return;
  focusedItem.value = lesson;
  uiStore.openDuplicate('lesson', lesson.id);
};

const closeForm = () => uiStore.closeEdit('lesson');

const onSaved = () => {
  closeForm();
  loadData();
};

const completeLesson = async (id) => {
  const confirmed = await confirm({
    title: 'Завершить занятие?',
    message: 'Вы уверены, что хотите завершить это занятие?',
    confirmText: 'Да, завершить',
    confirmVariant: 'success'
  });
  if (confirmed) {
    try {
      await lessonsStore.complete(id);
      await loadData();
      toast.success('Занятие успешно завершено!');
    } catch (error) {
      toast.error('Ошибка завершения занятия');
    }
  }
};

const deleteLesson = async (id) => {
  const confirmed = await confirm({
    title: 'Удаление занятия',
    message: 'Вы уверены, что хотите удалить это занятие?',
    confirmText: 'Удалить',
    confirmVariant: 'danger'
  });
  if (confirmed) {
    try {
      await lessonsStore.delete(id);
      await loadData();
      toast.success('Занятие удалено');
    } catch (error) {
      toast.error('Ошибка удаления занятия');
    }
  }
};

onBeforeUnmount(() => window.removeEventListener('paged-list-refresh', loadData));
onMounted(async () => {
  window.addEventListener('paged-list-refresh', loadData);

  await loadData();
  const { found, item, id } = await openFromUrl('lesson');
  if (found) {
    focusedItem.value = item;
    uiStore.openEdit('lesson', item.id);
  }
  else if (id) toast.warning(`Занятие с ID ${id} не найдено`);
});


const formDrawer = ref(null);
watch(showForm, visible => {
  if (!visible) return;
  Promise.all([templatesApi.getAll({ catalog: true }), equipmentApi.getAll({ catalog: true })]).then(([templates, equipment]) => {
    templatesItems.value = templates.data;
    allEquipment.value = equipment.data;
  }).catch(() => toast.error('Не удалось загрузить справочники формы'));
});
const toggleCreateForm = useFormShortcut({
  open: openCreateForm,
  close: () => formDrawer.value?.requestClose(),
  visible: showForm,
  canOpen: canCreate,
  blocked: () => mobileFiltersOpen.value || show.value
});
import { useNoticeTarget } from '../composables/useNoticeTarget'
useNoticeTarget('/lessons', lessonsApi, (item) => { focusedItem.value = item; uiStore.openEdit('lesson', item.id) }, () => canCreate.value)
</script>

<style scoped>
.lessons-wrapper { display: flex; gap: 20px; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; }
.lessons-main { flex: 1 1 0%; min-width: 0; max-width: 100%; }
.lessons-sidebar {
  width: 280px; flex-shrink: 0;
  display: flex; flex-direction: column; gap: 12px;
}

h2 {
  font-size: 24px; font-weight: 600; margin-bottom: 4px;
  color: #212529; display: flex; align-items: center; gap: 8px;
}
h2 .title-icon { width: 24px; height: 24px; stroke: currentColor; }
p { color: #6c757d; margin-bottom: 16px; }

.toolbar {
  display: flex; align-items: center;
  margin: 16px 0; gap: 8px; flex-wrap: wrap;
}

.toolbar .toolbar-filters { margin-inline-start: 0; }
.hotkey-hint { margin-inline-start:auto; }
.lessons-main .toolbar > :deep(button.btn) { height:40px; min-height:40px; }
.hotkey-hint { font-size: 12px; color: #6c757d; }
.hotkey-hint kbd {
  background: #f1f3f5; padding: 1px 8px; border-radius: 4px;
  font-size: 11px; border: 1px solid #dee2e6; font-family: inherit;
}

.btn {
  padding: 6px 16px; border: 1px solid transparent; border-radius: 4px;
  font-size: 14px; cursor: pointer; transition: all 0.15s;
  display: inline-flex; align-items: center; gap: 6px;
}
.btn .btn-icon { width: 16px; height: 16px; stroke: currentColor; }
.btn .badge {
  background: #dc3545; color: white; border-radius: 999px;
  padding: 0 6px; font-size: 10.5px; line-height: 16px;
  min-width: 16px; text-align: center;
}
.btn-primary { background: var(--color-primary); color: white; border-color: var(--color-primary); }
.btn-primary:hover { background: var(--color-primary-dark); border-color: var(--color-primary-dark); }
.btn-outline-secondary { background: transparent; color: #6c757d; border: 1px solid #6c757d; }
.btn-outline-secondary:hover { background: #6c757d; color: white; }
.btn-active {
  background: var(--color-primary-light) !important;
  color: var(--color-primary) !important;
  border-color: var(--color-primary) !important;
}

.filters {
  display: flex; flex-direction: column; gap: 8px;
  margin-bottom: 20px; background: #f8f9fa;
  padding: 16px; border-radius: 8px;
}

.filters-row {
  display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;
}

.filter-group {
  display: flex; flex-direction: column; gap: 4px;
  min-width: 140px;
}
.filter-group label {
  font-size: 13px; font-weight: 500; color: #495057; margin: 0;
}
.filter-group .form-control {
  padding: 6px 12px; border: 1px solid #ced4da; border-radius: 6px;
  font-size: 14px; background: white; width: 100%; min-width: 0; box-sizing: border-box;
}
.filter-group .form-control:focus {
  border-color: var(--color-primary-ring); outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

.date-filters { min-width: 200px; flex: 0 0 auto; }
.date-filters label { white-space: nowrap; }
.date-inputs { display: flex; align-items: center; gap: 4px; }
.date-input { min-width: 120px; padding: 6px 8px; font-size: 13px; }
.date-separator { color: #6c757d; font-size: 14px; font-weight: 500; }

.actions {
  flex-direction: row; align-items: flex-end;
  gap: 8px; flex: 0 0 auto;
}

.table-container {
  background: white; border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid #e9ecef;
  min-width: 0; max-width: 100%; overflow-x: auto;
}

.lessons-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 14px;
}

.lessons-table thead { background: #f8f9fa; }

.lessons-table th {
  padding: 12px 12px;
  text-align: left;
  font-weight: 600;
  color: #495057;
  border-bottom: 2px solid #dee2e6;
  vertical-align: middle;
  word-break: normal;
  overflow-wrap: break-word;
}

.lessons-table td {
  border-bottom: 1px solid #e9ecef;
  vertical-align: top;
  word-break: normal;
  overflow-wrap: break-word;
}

.lessons-table th.sortable {
  cursor: pointer;
  user-select: none;
  transition: background 0.15s;
  white-space: normal;
}
.lessons-table th.sortable:hover { background: #e9ecef; }
.lessons-table th.sort-active { color: var(--color-primary); }

.sort-icon {
  display: inline-block;
  margin-left: 4px;
  font-size: 12px;
  color: var(--color-primary);
  font-weight: 700;
}

.col-when      { width: 11%; }
.col-education { width: 13%; }
.col-title     { width: 19%; }
.col-group     { width: 10%; }
.col-teacher   { width: 12%; }
.col-created   { width: 10%; }
.col-students  { width: 7%; text-align: center; }
.col-status    { width: 10%; }
.col-actions { width: 100px; }

.lessons-table td:last-child { cursor: default; }

.empty-state {
  text-align: center; padding: 40px; color: #6c757d;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
}
.empty-state .empty-icon { width: 32px; height: 32px; stroke: #6c757d; }

.lessons-cards { display: flex; flex-direction: column; min-width: 0; max-width: 100%; }
.lessons-cards > * { min-width: 0; max-width: 100%; overflow-wrap: anywhere; }

@media (max-width: 1600px) {
  .lessons-table th,
  .lessons-table td {
    padding: 10px 10px;
    font-size: 13.5px;
  }
}

@media (max-width: 1500px) {
  .lessons-table th,
  .lessons-table td {
    padding: 9px 8px;
    font-size: 13px;
  }

  .col-when      { width: 11%; }
  .col-education { width: 13%; }
  .col-title     { width: 19%; }
  .col-group     { width: 10%; }
  .col-teacher   { width: 12%; }
  .col-created   { width: 10%; }
  .col-students  { width: 7%; }
  .col-status    { width: 10%; }
  .col-actions { width: 100px; }
}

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
  display: flex; flex-direction: column; gap: 12px; min-height: 0;
}
.drawer-body .filter-group { flex: 0 0 auto; min-width: 0; }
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

 .lessons-wrapper.is-mobile { flex-direction: column; }
.lessons-wrapper.is-mobile .lessons-main { flex: 1 1 auto; width: 100%; }
@media (max-width: 1400px) {

  .toolbar { align-items: stretch; }
  .toolbar .btn { height: 40px; }

  .drawer-body .filter-group .form-control { height: 40px; font-size: 14px; }
  .drawer-footer { flex-direction: column; }
  .drawer-footer .btn { width: 100%; justify-content: center; height: 42px; }
}

@media (max-width: 768px) {
  .filters-row { flex-direction: column; align-items: stretch; }
  .filter-group { min-width: 100%; }
  .date-filters { min-width: 100%; flex: 1; }
  .date-inputs { flex-wrap: wrap; }
  .date-input { flex: 1; min-width: 80px; }
  .actions { flex-direction: row; }
}

@media (max-width: 480px) {
  .drawer-window { width: 100vw; max-width: 100vw; }
}

/* Расширенные фильтры внутри общей выдвижной панели. */
.drawer-advanced-filters {
  flex: 0 0 auto;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  border-top: 1px solid #e9ecef;
  padding-top: 12px;
}
.drawer-advanced-filters :deep(.filter-group) { flex: 0 0 auto; min-width: 0; }

/* Кнопки действий в таблице: две колонки, квадратные кнопки.
   Мобильные карточки не затрагиваются. */
.lessons-table :deep(tbody td:last-child) { padding-left: 3px; padding-right: 3px; }
.lessons-table :deep(tbody td:last-child div:has(> button)),
.lessons-table :deep(tbody td:last-child div:has(> .btn)) {
  display: grid !important;
  grid-template-columns: repeat(2, 28px);
  gap: 4px;
  justify-content: center;
  align-items: center;
  margin-inline: auto;
  width: 60px;
  max-width: 100%;
}
.lessons-table :deep(tbody td:last-child button),
.lessons-table :deep(tbody td:last-child .btn) {
  box-sizing: border-box;
  width: 28px !important;
  min-width: 28px !important;
  height: 28px !important;
  padding: 0 !important;
  margin: 0 !important;
  display: inline-flex;
  justify-content: center;
  align-items: center;
}

@media (min-width: 1280px) {
  .table-container { overflow: clip; }
  .lessons-table thead th { position: sticky; top: 0; z-index: 1; }
}
.swipe-help { display:none }
@media (any-pointer:coarse) {
  .swipe-help { display:block; grid-column:1/-1; color:#546577; text-align:center; font-size:13px; }
}
</style>