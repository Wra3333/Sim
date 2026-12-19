<template>
  <div class="templates-wrapper">
    <div class="templates-main">
      <h2>
        <IconTemplates class="title-icon" />
        Перечень оборудования для занятий
      </h2>
      <p>Управление шаблонами занятий</p>

      <AttentionPanel v-if="isNarrow || isMobile" ref="notices" kind="templates" :editable="canCreate" @edit="openEditForm" />

      <div class="toolbar">
        <ReportButton kind="templates" :filters="pageQuery" :items="paginatedItems" :total="totalItems" />
        <button
          v-if="canCreate"
          class="btn btn-primary"
          @click="toggleCreateForm"
        >
          <IconPlus class="btn-icon" />
          <span class="btn-text">Создать шаблон</span>
        </button>

        <ShowAllButton
          v-if="!loading && showPagination"
          :count="totalItems"
          :expanded="showAll"
          @toggle="toggleShowAll"
        />

        <button
          v-if="isMobile"
          class="btn btn-outline-secondary toolbar-filters"
          :class="{ 'btn-active': mobileFiltersOpen }"
          @click="mobileFiltersOpen = true"
        >
          <IconFilter class="btn-icon" />
          <span class="btn-text">Фильтры</span>
          <span v-if="activeFiltersCount > 0" class="badge">{{ activeFiltersCount }}</span>
        </button>

        <span v-if="!isMobile" class="hotkey-hint">
          Нажмите <kbd>Enter</kbd> для открытия/закрытия формы
        </span>
      </div>

      <div class="categories">
        <FilterTabs v-model="templatesFilters.category" label="Категория шаблонов" :options="categoryTabs" />
        <select v-if="extraCategories.length" class="form-select" aria-label="Другие категории"
          :value="extraCategories.includes(templatesFilters.category) ? templatesFilters.category : ''"
          @change="templatesFilters.category = $event.target.value">
          <option value="">••• Ещё</option>
          <option v-for="name in extraCategories" :key="name">{{ name }}</option>
        </select>
      </div>

      <EquipmentTagFilter v-model="templatesFilters.tag" :items="[]" :remote-tags="uniqueTags" aria-label="Метатеги шаблонов" />
      <!-- DESKTOP -->
      <template v-if="!isMobile">
        <div class="filters">
          <div class="filter-group">
            <label>Статус</label>
            <select v-model="templatesFilters.status" class="form-control">
              <option value="">Все шаблоны</option>
              <option value="active">Активные</option>
              <option value="inactive">Неактивные</option>
            </select>
          </div>

          <div class="filter-group">
            <label>Дисциплина</label>
            <select v-model="templatesFilters.discipline" class="form-control">
              <option value="">Все дисциплины</option>
              <option v-for="discipline in uniqueDisciplines" :key="discipline" :value="discipline">
                {{ discipline }}
              </option>
            </select>
          </div>

          <div class="filter-group">
            <label>Поиск</label>
            <input
              v-model="templatesFilters.search"
              type="text"
              class="form-control"
              placeholder="Название, дисциплина, тег..."
            />
          </div>

          <div class="filter-group actions">
            <button class="btn btn-outline-secondary" @click="resetAllFilters">
              <IconReset class="btn-icon" />
              Сбросить
            </button>
          </div>
        </div>

        <TemplatesTableSkeleton v-if="loading" />

        <div v-else-if="paginatedItems.length === 0" v-show="!pageFailed" class="empty-state">
          <IconList class="empty-icon" />
          <span>Нет шаблонов</span>
        </div>

        <div v-else class="table-container">
          <table class="templates-table">
            <thead>
              <tr>
                <th v-for="column in sortColumns" :key="column.key" :class="['sortable',column.css]"
                    :aria-sort="sortField === column.key ? (sortDirection === 'desc' ? 'descending' : 'ascending') : null">
                  <button type="button" :title="column.hint" @click="toggleSort(column.key)">
                    {{ column.label }}<span aria-hidden="true">{{ sortField === column.key ? (sortDirection === 'desc' ? '↓' : '↑') : '↕' }}</span>
                  </button>
                </th>
                <th class="col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              <TemplateCard
                v-for="template in paginatedItems"
                :key="template.id"
                :template="template"
                :all-equipment="allEquipment"
                @row-click="handleRowClick"
                @edit="openEditForm"
                @delete="deleteTemplate"
              />
            </tbody>
          </table>
        </div>
      </template>

      <!-- MOBILE -->
      <template v-else>
        <TemplatesTableSkeleton v-if="loading" />

        <div v-else-if="paginatedItems.length === 0" v-show="!pageFailed" class="empty-state">
          <IconList class="empty-icon" />
          <span>Нет шаблонов</span>
        </div>

        <div v-else class="templates-cards">
          <TemplateMobileCard
            v-for="template in paginatedItems"
            :key="template.id"
            :template="template"
            :all-equipment="allEquipment"
            @edit="openEditForm"
            @delete="deleteTemplate"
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
                <div class="filter-group">
                  <label>Статус</label>
                  <select v-model="templatesFilters.status" class="form-control">
                    <option value="">Все шаблоны</option>
                    <option value="active">Активные</option>
                    <option value="inactive">Неактивные</option>
                  </select>
                </div>
                <div class="filter-group">
                  <label>Дисциплина</label>
                  <select v-model="templatesFilters.discipline" class="form-control">
                    <option value="">Все дисциплины</option>
                    <option v-for="d in uniqueDisciplines" :key="d" :value="d">{{ d }}</option>
                  </select>
                </div>
                <div class="filter-group">
                  <label>Поиск</label>
                  <input v-model="templatesFilters.search" type="text" class="form-control" placeholder="Название, дисциплина, тег..." />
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

      <TemplateFormDrawer ref="formDrawer"
        :visible="showForm"
        :template="editingItem"
        :available-tags="uniqueTags" :categories="categories"
        :equipment-options="formEquipment"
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

    <!-- САЙДБАР: только > 1400px -->
    <div v-if="!isMobile && !isNarrow" class="templates-sidebar">
      <AttentionPanel ref="notices" kind="templates" :editable="canCreate" @edit="openEditForm" />

      <SidebarFilterList
        title="Дисциплины"
        :icon="IconList"
        :items="uniqueDisciplines"
        :selected="templatesFilters.discipline"
        :count-fn="getDisciplineCount"
        empty-text="Нет дисциплин"
        @select="toggleDiscipline"
      />
    </div>
  </div>
</template>

<script setup>
import EquipmentTagFilter from '../components/EquipmentTagFilter.vue';
import ReportButton from '../components/ReportButton.vue';
import ShowAllButton from '../components/ShowAllButton.vue';
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useTemplatesStore } from '../stores';
import { useUiStore } from '../stores/ui.store';
import { useToastStore } from '../stores/toastStore';
import { useAuthStore } from '../stores/auth.store';
import { useUrlSync } from '../composables/useUrlSync';
import { useFormShortcut } from '../composables/useFormShortcut';
import { useConfirm } from '../composables/useConfirm';
import TemplateFormDrawer from '../components/templates/TemplateFormDrawer.vue';
import TemplateCard from '../components/templates/TemplateCard.vue';
import TemplateMobileCard from '../components/templates/TemplateMobileCard.vue';
import TemplatesTableSkeleton from '../components/templates/TemplatesTableSkeleton.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import AttentionPanel from '../components/AttentionPanel.vue';
const notices = ref(null);
import { refDebounced } from '@vueuse/core';
import { cleanPageFilters, useServerPages } from '../composables/useServerPages';
import { templatesApi, equipmentApi } from '../api';
import FilterTabs from '../components/FilterTabs.vue';
import Pagination from '../components/Pagination.vue';
import PageLoadError from '../components/PageLoadError.vue';
import SidebarFilterList from '../components/SidebarFilterList.vue';
import {
  IconTemplates, IconPlus, IconReset, IconList, IconFilter
} from '../components/icons';

const uiStore = useUiStore();
const templatesStore = useTemplatesStore();
const toast = useToastStore();
const authStore = useAuthStore();
const canCreate = computed(() => authStore.hasRole('admin', 'methodist', 'lab_assistant'));

const { show, config, confirm, onConfirm, onCancel } = useConfirm();

const formEquipment = ref([]);
const templateOptions = ref({ disciplines: [], tags: [] });
const allEquipment = ref([]);
const { filters, pagination, editing } = storeToRefs(uiStore);

// ===== MOBILE (≤1100px) =====
const isMobile = ref(false);
let mediaQuery = null;
const mobileFiltersOpen = ref(false);   // ← ДОБАВЛЕНО

const updateIsMobile = (e) => { isMobile.value = e.matches; };

// ===== NARROW (≤1400px) — для скрытия сайдбара =====
const isNarrow = ref(false);
let narrowQuery = null;

const updateIsNarrow = (e) => { isNarrow.value = e.matches; };

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(max-width: 1100px)');
    isMobile.value = mediaQuery.matches;
    mediaQuery.addEventListener('change', updateIsMobile);

    narrowQuery = window.matchMedia('(max-width: 1400px)');
    isNarrow.value = narrowQuery.matches;
    narrowQuery.addEventListener('change', updateIsNarrow);
  }
});

onBeforeUnmount(() => {
  if (mediaQuery) mediaQuery.removeEventListener('change', updateIsMobile);
  if (narrowQuery) narrowQuery.removeEventListener('change', updateIsNarrow);
});

const { openFromUrl } = useUrlSync({
  resolvers: {
    template: async id => (await templatesApi.getById(id)).data
  }
});

const focusedItem = ref(null);

const editingItem = computed(() => editing.value.template === focusedItem.value?.id ? focusedItem.value : null);

const showForm = computed({
  get: () =>
    (editing.value.template !== null && editingItem.value !== null)
    || uiStore.creating.template,
  set: (val) => { if (!val) uiStore.closeEdit('template'); }
});

const templatesFilters = computed({
  get: () => filters.value.templates || {
    category: '', status: '', discipline: '', search: '', tag: '',
    sortField: 'created_at', sortDirection: 'desc'
  },
  set: (val) => { filters.value.templates = val; }
});

const sortField = computed({
  get: () => templatesFilters.value.sortField || 'created_at',
  set: (val) => { templatesFilters.value = { ...templatesFilters.value, sortField: val }; }
});

const sortDirection = computed({
  get: () => templatesFilters.value.sortDirection || 'desc',
  set: (val) => { templatesFilters.value = { ...templatesFilters.value, sortDirection: val }; }
});

const sortColumns = [
  {key:'created_at',label:'Дата создания',css:'col-date'},
  {key:'title',label:'Название',css:'col-title'},
  {key:'discipline',label:'Дисциплина',css:'col-discipline'},
  {key:'equipment',label:'Оборудование',css:'col-equipment',hint:'По количеству единиц оборудования'},
  {key:'status',label:'Статус',css:'col-status'}
]
const toggleSort = (field) => {
  if (sortField.value === field) {
    sortDirection.value = sortDirection.value === 'desc' ? 'asc' : 'desc';
  } else {
    sortField.value = field;
    sortDirection.value = 'desc';
  }
  resetPage();
};

const templatesPagination = computed({
  get: () => pagination.value.templates || { page: 1, size: 7 },
  set: (val) => { pagination.value.templates = val; }
});

const currentPage = computed({
  get: () => templatesPagination.value.page || 1,
  set: (val) => { templatesPagination.value = { ...templatesPagination.value, page: val }; }
});

const activeFiltersCount = computed(() => {
  let n = 0;
  const f = templatesFilters.value;
  if (f.status) n++;
  if (f.category) n++;
  if (f.discipline) n++;
  if (f.search) n++;
  if (f.tag) n++;
  return n;
});

const categories = computed(() => templateOptions.value.categories || []);
const visibleCount = computed(() => isMobile.value ? 2 : 5);
const extraCategories = computed(() => categories.value.slice(visibleCount.value));
const categoryTabs = computed(() => [{ label: 'Все категории', value: '' },
  ...categories.value.slice(0, visibleCount.value).map(value => ({ label: value, value }))]);
const uniqueTags = computed(() => templateOptions.value.tags);
const uniqueDisciplines = computed(() => templateOptions.value.disciplines.map(item => item.discipline));
const getDisciplineCount = discipline => Number(templateOptions.value.disciplines.find(item => item.discipline === discipline)?.count || 0);

const toggleDiscipline = (discipline) => {
  if (templatesFilters.value.discipline === discipline) {
    templatesFilters.value = { ...templatesFilters.value, discipline: '' };
  } else {
    templatesFilters.value = { ...templatesFilters.value, discipline };
  }
  resetPage();
};

const pageSize = 7;
const searchTerm = refDebounced(computed(() => templatesFilters.value.search?.trim()), 200);
const pageQuery = computed(() => {
  const { status, search, ...filters } = templatesFilters.value;
  return cleanPageFilters({ ...filters, search: searchTerm.value, is_active: status ? status === 'active' : undefined });
});
const {
  items: paginatedItems, total: totalItems, loading, loadingMore, failed: pageFailed,
  sentinel: pageSentinel, hasMore, showAll, totalPages, showPagination,
  toggleShowAll, load: loadPage, retry: retryPage
} = useServerPages({
  page: currentPage, pageSize, filters: pageQuery,
  request: async params => (await templatesApi.getAll(params)).data
});
const resetPage = () => { currentPage.value = 1; };

async function loadData() {
  notices.value?.refresh();
  await Promise.allSettled([
    loadPage(),
    templatesApi.options().then(({ data }) => { templateOptions.value = data; }),
  ]);
}

const resetAllFilters = () => {
  uiStore.resetFilters('templates');
  uiStore.setFilter('templates', 'tag', '');
  resetPage();
  mobileFiltersOpen.value = false;
};

const openCreateForm = () => uiStore.openCreate('template');

const openEditForm = (template) => {
  if (!template?.id) return;
  focusedItem.value = template;
  uiStore.openEdit('template', template.id);
};

const closeForm = () => uiStore.closeEdit('template');

const onSaved = () => {
  closeForm();
  loadData();
};

const handleRowClick = (template) => { openEditForm(template); };

const deleteTemplate = async (id) => {
  const confirmed = await confirm({
    title: 'Удаление шаблона',
    message: 'Вы уверены, что хотите удалить этот шаблон?',
    confirmText: 'Удалить',
    confirmVariant: 'danger'
  });
  if (confirmed) {
    try {
      await templatesStore.delete(id);
      await loadData();
      toast.success('Шаблон удалён');
    } catch (error) {
      toast.error('Ошибка: ' + (error.response?.data?.message || error.message));
    }
  }
};

onBeforeUnmount(() => window.removeEventListener('paged-list-refresh', loadData));
onMounted(async () => {
  window.addEventListener('paged-list-refresh', loadData);
  await loadData();
  const { found, item, id } = await openFromUrl('template', { queryKey: 'templates_edit' });
  if (found) openEditForm(item);
  else if (id) toast.warning(`Шаблон с ID ${id} не найден`);
});


const formDrawer = ref(null);
watch(showForm, visible => {
  if (visible) equipmentApi.getAll({ catalog: true }).then(({ data }) => { formEquipment.value = data; })
    .catch(() => toast.error('Не удалось загрузить оборудование для формы'));
});
watch(paginatedItems, async (items, _, onCleanup) => {
  let current = true;
  onCleanup(() => { current = false; });
  const ids = [...new Set(items.flatMap(item => Array.isArray(item.equipment_list)
    ? item.equipment_list.map(row => Number(row.equipment_id)).filter(id => Number.isInteger(id) && id > 0) : []))];
  const known = new Set(allEquipment.value.map(item => item.id));
  const missing = ids.filter(id => !known.has(id));
  try {
    const rows = [];
    for (let start = 0; start < missing.length; start += 100) {
      const { data } = await equipmentApi.page({ ids: missing.slice(start, start + 100), projection: 'options', limit: 100 });
      rows.push(...data.items);
    }
    if (current) allEquipment.value.push(...rows);
  } catch {
    if (current) toast.error('Не удалось загрузить названия оборудования');
  }
}, { deep: true });
const toggleCreateForm = useFormShortcut({
  open: openCreateForm,
  close: () => formDrawer.value?.requestClose(),
  visible: showForm,
  canOpen: canCreate,
  blocked: () => mobileFiltersOpen.value || show.value
});
import { useNoticeTarget } from '../composables/useNoticeTarget'
useNoticeTarget('/templates', templatesApi, openEditForm, () => canCreate.value)
</script>

<style scoped>
.categories {display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px}
.categories select {width:auto;max-width:100%;margin-bottom:10px}
.categories :deep(button) {overflow-wrap:anywhere;max-width:100%}
.templates-wrapper { display: flex; gap: 20px; }
.templates-main { flex: 1; min-width: 0; }
.templates-sidebar {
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

.toolbar-filters, .hotkey-hint { margin-inline-start: auto; }
.hotkey-hint { font-size: 13px; color: #6c757d; }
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
  display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap;
  align-items: flex-end; background: #f8f9fa; padding: 16px; border-radius: 8px;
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
  font-size: 14px; background: white; width: 100%;
}
.filter-group .form-control:focus {
  border-color: var(--color-primary-ring); outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

.actions {
  flex-direction: row; align-items: flex-end;
  gap: 8px; padding-top: 0; flex: 0 0 auto;
}

/* ==========================================
   ТАБЛИЦА — РЕЗИНОВАЯ
   ========================================== */
.table-container {
  background: white; border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid #e9ecef;
  overflow: clip;
}

.templates-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 14px;
}

.templates-table thead { background: #f8f9fa; }

.templates-table th {
  padding: 12px 16px;
  text-align: left;
  font-weight: 600;
  color: #495057;
  border-bottom: 2px solid #dee2e6;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
  vertical-align: middle;
}

.templates-table td {
  padding: 10px 16px;
  border-bottom: 1px solid #e9ecef;
  vertical-align: top;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.templates-table th.sortable {
  cursor: pointer;
  user-select: none;
  transition: background 0.15s;
}
.templates-table th.sortable:hover { background: #e9ecef; }
.templates-table th.sort-active { color: var(--color-primary); }

.sort-icon {
  display: inline-block;
  margin-left: 4px;
  font-size: 12px;
  color: var(--color-primary);
  font-weight: 700;
}

.col-date       { width: 12%; }
.col-title      { width: 24%; }
.col-discipline { width: 15%; }
.col-equipment  { width: 22%; }
.col-status     { width: 12%; }
.col-actions    { width: 15%; }

.templates-table td:last-child { cursor: default; }

.empty-state {
  text-align: center; padding: 40px; color: #6c757d;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
}
.empty-state .empty-icon { width: 32px; height: 32px; stroke: #6c757d; }

.templates-cards { display: flex; flex-direction: column; }

/* ==========================================
   ПЛАВНОЕ СЖАТИЕ (до 1100px — точки перелома)
   ========================================== */
@media (max-width: 1400px) {
  .templates-table th,
  .templates-table td {
    padding: 10px 12px;
    font-size: 13.5px;
  }
}

@media (max-width: 1280px) {
  .templates-table th,
  .templates-table td {
    padding: 9px 10px;
    font-size: 13px;
  }
}

@media (max-width: 1200px) {
  .templates-table th,
  .templates-table td {
    padding: 8px 8px;
    font-size: 12.5px;
  }

  .col-date       { width: 13%; }
  .col-title      { width: 26%; }
  .col-discipline { width: 14%; }
  .col-equipment  { width: 20%; }
  .col-status     { width: 12%; }
  .col-actions    { width: 15%; }
}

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

.drawer-body .filter-group { flex: 0 0 auto; }

/* ==========================================
   МОБИЛЬНЫЕ — на 1100px
   ========================================== */
@media (max-width: 1100px) {
  .templates-wrapper { flex-direction: column; }

  .toolbar { align-items: stretch; }
  .toolbar .btn { height: 40px; }

  .drawer-body .filter-group .form-control { height: 40px; font-size: 14px; }
  .drawer-footer { flex-direction: column; }
  .drawer-footer .btn { width: 100%; justify-content: center; height: 42px; }
}

@media (max-width: 768px) {
  .filters { flex-direction: column; align-items: stretch; }
  .filter-group { min-width: 100%; }
  .actions { flex-direction: row; }
}

@media (max-width: 480px) {
  .drawer-window { width: 100vw; max-width: 100vw; }
}
@media(max-width:1200px){.table-container {overflow:auto;max-height:70dvh}}
</style>