<template>
  <div class="equipment-view">
    <div class="toolbar">
      <div class="toolbar-left">
        <h2>
          <IconEquipment class="title-icon" />
          <span class="title-text">Оборудование</span>
        </h2>
        <span class="count">
          {{ showArchived ? 'В архиве:' : 'Найдено:' }} {{ totalCount }}
        </span>
      </div>

      <div class="toolbar-right">
        <input type="file" ref="fileInput" accept=".xlsx,.xls" style="display: none" @change="handleImportExcel" />

        <div class="toolbar-row toolbar-row-secondary">
          <ActionMenu v-if="canCreate" label="Excel">
            <button type="button" @click="fileInput.click()">Импорт Excel</button>
            <button type="button" @click="exportModalOpen = true">Экспорт Excel</button>
          </ActionMenu>

          <button
            v-if="!loading && showPagination"
            type="button"
            class="btn quiet-control show-all-btn"
            :class="{ 'show-all-active': showAllEquipment }"
            :aria-pressed="showAllEquipment"
            @click="toggleShowAll"
          >
            {{ showAllEquipment ? 'По страницам' : 'Показать все (' + totalCount + ')' }}
          </button>

          <ViewToggle
            v-if="!isMobile"
            :model-value="equipmentViewMode"
            @update:model-value="handleViewModeChange"
          />

          <button
            class="btn btn-outline-secondary btn-mobile-icon"
            :class="{ 'btn-active': mobileFiltersOpen }"
            @click="mobileFiltersOpen = true"
            title="Фильтры"
          >
            <IconFilter class="btn-icon" />
            <span class="btn-text">Фильтры</span>
            <span v-if="activeFiltersCount > 0" class="badge">{{ activeFiltersCount }}</span>
          </button>
        </div>

        <div
          v-if="authStore.hasRole('admin', 'technician') || authStore.hasRole('admin', 'methodist', 'technician')"
          class="toolbar-row toolbar-row-primary"
        >
          <button
            v-if="canCreate"
            class="btn btn-primary btn-mobile-icon"
            @click="toggleCreateForm"
            title="Добавить"
          >
            <IconPlus class="btn-icon" />
            <span class="btn-text">Добавить</span>
          </button>
        </div>
      </div>
    </div>

    <FilterTabs v-if="canCreate" :model-value="showArchived" label="Раздел оборудования"
      :options="[{ value: false, label: 'Активные', count: activeCount }, { value: true, label: 'Архив', count: archivedCount }]"
      @update:model-value="value => { if (value !== showArchived) toggleArchived(); }" />

    <!-- DESKTOP -->
    <div v-if="!isMobile" class="content-with-sidebar no-sidebar">
      <div ref="mainContent" class="main-content">
        <div class="filters">
          <div class="filters-grid">
            <div class="filters-row">
              <div class="filter-group">
                <label>Статус</label>
                <select v-model="equipmentFilters.working_status" class="form-control form-control-sm">
                  <option value="">Все статусы</option>
                  <option value="Исправен">Исправен</option>
                  <option value="Частично неисправен">Частично неисправен</option>
                  <option value="Требует ремонта">Требует ремонта</option>
                  <option value="В ремонте">В ремонте</option>
                </select>
              </div>

              <div class="filter-group">
                <label>Списание</label>
                <select v-model="equipmentFilters.write_off_status" class="form-control form-control-sm">
                  <option value="">Все статусы</option>
                  <option value="На балансе">На балансе</option>
                  <option value="На списание">На списание</option>
                  <option value="Списан">Списан</option>
                </select>
              </div>

              <div class="filter-group filter-actions">
                <button class="btn btn-outline-secondary btn-sm" @click="resetAllFilters">
                  <IconReset class="btn-icon" />
                  Сбросить
                </button>
              </div>
            </div>

            <div class="filters-row filters-row-equipment">
              <div class="filter-group filter-group-equipment">
                <label>Оборудование</label>
                <EquipmentMultiSelect
                  :model-value="selectedEquipmentIds"
                  @update:model-value="handleEquipmentSelect"
                  remote
                  @search="searchOptions"
                  @next-page="loadMoreOptions"
                  :select-matching-ids="selectMatchingIds"
                  :equipment-options="allEquipmentForSelect" :remote-total="optionsTotal"
                  :only-working="false"
                  placeholder="Введите название или инв. номер..."
                />
              </div>
            </div>
          </div>
        </div>

        <template v-if="loading">
          <EquipmentTableSkeleton v-if="equipmentViewMode === 'table'" :rows="pageSize" />
          <EquipmentGridSkeleton v-else :count="pageSize" />
        </template>

        <div v-else-if="paginatedItems.length === 0" v-show="!loadError" class="empty-state">
          <span>Нет оборудования</span>
        </div>

        <EquipmentTableView
          v-bind="equipmentSort" @sort="sortEquipment"
          v-else-if="equipmentViewMode === 'table'"
          :items="paginatedItems"
          @edit="openEditForm"
          @delete="confirmDelete"
          @deletePermanent="confirmDeletePermanent"
          @history="openHistoryModal"
          @restore="handleRestore"
          @row-click="openDetails"
        />

        <EquipmentCardView
          v-else
          :items="paginatedItems"
          @edit="openEditForm"
          @delete="confirmDelete"
          @deletePermanent="confirmDeletePermanent"
          @history="openHistoryModal"
          @restore="handleRestore"
          @photo-click="openDetails"
        />

        <PageLoadError v-if="loadError" :partial="paginatedItems.length > 0" @retry="fetchPage(paginatedItems.length > 0)" />
        <div v-else-if="showAllEquipment && !loading && !loadingMore && nextPage <= totalPages" ref="sentinel" style="height: 1px"></div>
        <span v-if="loadingMore" role="status">Загрузка оборудования…</span>
        <div v-if="!loading && showPagination && !showAllEquipment" class="equipment-pagination-actions">
          <Pagination
            v-if="showPagination && !showAllEquipment"
            v-model:current-page="currentPage"
            :total-pages="totalPages"
            :loading="loading"
          />

        </div>
      </div>

    </div>

    <!-- MOBILE (≤ 1275px) -->
    <div v-else class="content">
      <div ref="mainContent" class="main-content">
        <template v-if="loading">
          <EquipmentGridSkeleton :count="pageSize" />
        </template>

        <div v-else-if="paginatedItems.length === 0" v-show="!loadError" class="empty-state">
          <span>Нет оборудования</span>
        </div>

        <EquipmentCardView
          v-else
          :items="paginatedItems"
          @edit="openEditForm"
          @delete="confirmDelete"
          @deletePermanent="confirmDeletePermanent"
          @history="openHistoryModal"
          @restore="handleRestore"
          @photo-click="openDetails"
        />

        <PageLoadError v-if="loadError" :partial="paginatedItems.length > 0" @retry="fetchPage(paginatedItems.length > 0)" />
        <div v-else-if="showAllEquipment && !loading && !loadingMore && nextPage <= totalPages" ref="sentinel" style="height: 1px"></div>
        <span v-if="loadingMore" role="status">Загрузка оборудования…</span>
        <div v-if="!loading && showPagination && !showAllEquipment" class="equipment-pagination-actions">
          <Pagination
            v-if="showPagination && !showAllEquipment"
            v-model:current-page="currentPage"
            :total-pages="totalPages"
            :loading="loading"
          />

        </div>
      </div>
    </div>

    <!-- OFF-CANVAS -->
    <transition name="drawer-fade">
      <div
        v-if="mobileFiltersOpen"
        class="drawer-overlay"
        @click.self="mobileFiltersOpen = false"
      >
        <transition name="drawer-slide" appear>
          <div class="drawer-window">
            <div class="drawer-header">
              <h3>
                <IconFilter class="drawer-icon" />
                Фильтры
              </h3>
              <button class="drawer-close" @click="mobileFiltersOpen = false">×</button>
            </div>

            <div class="drawer-body">
              <div class="drawer-section-title">Базовые</div>

              <div class="filter-group">
                <label>Статус</label>
                <select v-model="equipmentFilters.working_status" class="form-control form-control-sm">
                  <option value="">Все статусы</option>
                  <option value="Исправен">Исправен</option>
                  <option value="Частично неисправен">Частично неисправен</option>
                  <option value="Требует ремонта">Требует ремонта</option>
                  <option value="В ремонте">В ремонте</option>
                </select>
              </div>

              <div class="filter-group">
                <label>Списание</label>
                <select v-model="equipmentFilters.write_off_status" class="form-control form-control-sm">
                  <option value="">Все статусы</option>
                  <option value="На балансе">На балансе</option>
                  <option value="На списание">На списание</option>
                  <option value="Списан">Списан</option>
                </select>
              </div>

              <div class="filter-group">
                <label>Оборудование</label>
                <EquipmentMultiSelect
                  :model-value="selectedEquipmentIds"
                  @update:model-value="handleEquipmentSelect"
                  remote
                  @search="searchOptions"
                  @next-page="loadMoreOptions"
                  :select-matching-ids="selectMatchingIds"
                  :equipment-options="allEquipmentForSelect" :remote-total="optionsTotal"
                  :only-working="false"
                  placeholder="Введите название или инв. номер..."
                />
              </div>

              <div class="drawer-section-title">Расширенные</div>

              <div class="filter-group">
                <label>Теги</label>
                <div class="tags-select">
                  <div
                    v-for="tag in allTags"
                    :key="tag"
                    class="tag-option"
                    :class="{ active: advancedFilters.tags?.includes(tag) }"
                    @click="toggleTag(tag)"
                  >
                    <span class="tag-name">#{{ tag }}</span>
                    <span class="tag-check" v-if="advancedFilters.tags?.includes(tag)">✓</span>
                  </div>
                  <div v-if="allTags.length === 0" class="no-tags">Нет тегов</div>
                </div>
              </div>

              <div class="filter-group">
                <label>Страна</label>
                <input v-model="advancedFilters.country" type="text" class="form-control form-control-sm" placeholder="Например: Россия" />
              </div>

              <div class="filter-group">
                <label>Производитель</label>
                <input v-model="advancedFilters.manufacturer" type="text" class="form-control form-control-sm" placeholder="Например: Limbs & Things" />
              </div>

              <div class="filter-group">
                <label>Класс реалистичности</label>
                <input v-model="advancedFilters.realism_class" type="text" class="form-control form-control-sm" placeholder="Например: 1, 2, 3..." />
              </div>

              <div class="filter-group">
                <label>Цена (₽)</label>
                <div class="price-inputs">
                  <input v-model.number="advancedFilters.min_price" type="number" class="form-control form-control-sm" placeholder="От" />
                  <span class="price-separator">—</span>
                  <input v-model.number="advancedFilters.max_price" type="number" class="form-control form-control-sm" placeholder="До" />
                </div>
              </div>

              <div class="filter-group">
                <label>Год закупки</label>
                <div class="price-inputs">
                  <input v-model.number="advancedFilters.year_from" type="number" class="form-control form-control-sm" placeholder="От" />
                  <span class="price-separator">—</span>
                  <input v-model.number="advancedFilters.year_to" type="number" class="form-control form-control-sm" placeholder="До" />
                </div>
              </div>

              <div class="filter-group">
                <label>Основание закупки</label>
                <input v-model="advancedFilters.purchase_basis" type="text" class="form-control form-control-sm" placeholder="Например: договор № 12" />
              </div>
            </div>

            <div class="drawer-footer">
              <button class="btn btn-outline-secondary btn-sm" @click="resetAllFilters">
                <IconReset class="btn-icon" />
                Сбросить всё
              </button>
              <button class="btn btn-primary btn-sm" @click="mobileFiltersOpen = false">
                Применить
              </button>
            </div>
          </div>
        </transition>
      </div>
    </transition>

    <dialog @click.self="detailsDialog.close()" ref="detailsDialog" class="equipment-details-dialog" @close="detailsItem = null">
      <article v-if="detailsItem">
        <header>
          <h2>{{ detailsItem.name }}</h2>
          <button type="button" class="btn btn-outline-secondary" aria-label="Закрыть подробности" @click="detailsDialog.close()">×</button>
        </header>
        <PhotoGallery v-if="detailsItem.photo" :key="detailsItem.id" :item="detailsItem" />
        <dl>
          <template v-for="[key, label] in Object.entries(exportFieldLabels).filter(([key]) => !['name', 'photo', 'description'].includes(key))" :key="key">
            <dt>{{ label }}</dt><dd>{{ detailsItem[key] ?? '—' }}</dd>
          </template>
        </dl>
        <p v-if="detailsItem.description" class="equipment-description">{{ detailsItem.description }}</p>
        <footer class="d-flex flex-wrap gap-2">
          <button v-if="canCreate" type="button" class="btn btn-primary" @click="editFromDetails">Редактировать</button>
          <button type="button" class="btn btn-outline-secondary" @click="historyFromDetails">История поломок</button>
        </footer>
      </article>
    </dialog>

    <EquipmentDrawer ref="formDrawer"
      :open="showForm"
      :equipment="editingItem"
      :all-tags="allTags"
      @close="closeForm"
      @save="onSaved"
    />

    <ConfirmModal
      v-model:visible="showArchiveModal"
      title="Архивация оборудования"
      message="Вы уверены, что хотите отправить это оборудование в архив?"
      confirm-text="Архивировать"
      confirm-variant="warning"
      @confirm="handleArchive"
    />

    <ConfirmModal
      v-model:visible="showDeletePermanentModal"
      title="Удаление оборудования"
      message="Вы уверены, что хотите удалить это оборудование навсегда? Это действие нельзя отменить!"
      confirm-text="Удалить навсегда"
      confirm-variant="danger"
      @confirm="handleDeletePermanent"
    />

    <HistoryModal
      :visible="showHistoryModal"
      :equipment="historyEquipment"
      @close="closeHistoryModal"
    />

    <ExportModal
      v-if="exportModalOpen"
      :fields="exportFields"
      :labels="exportFieldLabels"
      @close="closeExportModal"
      @export="handleExportExcel"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useUrlSync } from '../composables/useUrlSync';
import { useFormShortcut } from '../composables/useFormShortcut';
import { useEquipmentStore } from '../stores';
import { useUiStore } from '../stores/ui.store';
import { useToastStore } from '../stores/toastStore';
import { useAuthStore } from '../stores/auth.store';
import { useIntersectionObserver } from '@vueuse/core';
import { equipmentApi } from '../api';
import EquipmentDrawer from '../components/equipment/EquipmentDrawer.vue';
import EquipmentTableView from '../components/equipment/EquipmentTableView.vue';
import EquipmentCardView from '../components/equipment/EquipmentCardView.vue';
import EquipmentTableSkeleton from '../components/equipment/EquipmentTableSkeleton.vue';
import EquipmentGridSkeleton from '../components/equipment/EquipmentGridSkeleton.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import HistoryModal from '../components/equipment/HistoryModal.vue';
import FilterTabs from '../components/FilterTabs.vue';
import ActionMenu from '../components/ActionMenu.vue';
import PhotoGallery from '../components/equipment/PhotoGallery.vue';
import Pagination from '../components/Pagination.vue';
import PageLoadError from '../components/PageLoadError.vue';
import { useEquipmentExcel } from '../composables/useEquipmentExcel';
import ExportModal from '../components/equipment/ExportModal.vue';
import ViewToggle from '../components/ViewToggle.vue';
import EquipmentMultiSelect from '../components/EquipmentMultiSelect.vue';
import {
  IconEquipment, IconPlus, IconReset, IconArchive, IconFilter
} from '../components/icons';

const uiStore = useUiStore();
const equipmentStore = useEquipmentStore();
const toast = useToastStore();
const authStore = useAuthStore();
const canCreate = computed(() => authStore.hasRole('admin', 'methodist', 'technician'));

const loading = ref(true);
const paginatedItems = ref([]);
const totalCount = ref(0);
const archivedCount = ref(0);
const activeCount = ref(0);
const detailsDialog = ref(null);
const detailsItem = ref(null);
const focusedItem = ref(null);
const { filters, pagination, viewMode, editing, history, creating } = storeToRefs(uiStore);

// ============================================
//  MOBILE (≤ 1275px) — карточки
// ============================================
const isMobile = ref(false);
let mediaQuery = null;
const mobileFiltersOpen = ref(false);

const updateIsMobile = (e) => {
  isMobile.value = e.matches;
  if (isMobile.value) viewMode.value.equipment = 'cards';
};

// ============================================
//  NARROW (≤ 1600px) — скрытие сайдбара и встроенных фильтров
// ============================================
const isNarrow = ref(false);
let narrowQuery = null;

const updateIsNarrow = (e) => { isNarrow.value = e.matches; };

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(max-width: 1275px)');   // ← ИЗМЕНЕНО
    isMobile.value = mediaQuery.matches;
    if (isMobile.value) viewMode.value.equipment = 'cards';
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

watch(isMobile, (mob) => {
  if (mob) {
    viewMode.value.equipment = 'cards';
    mobileFiltersOpen.value = false;
  }
}, { immediate: true });

// ============================================
//  COUNTS
// ============================================
const advancedFiltersCount = computed(() => {
  let n = 0;
  const a = advancedFilters.value;
  if (a.tags && a.tags.length > 0) n++;
  if (a.country) n++;
  if (a.manufacturer) n++;
  if (a.realism_class) n++;
  if (a.min_price != null) n++;
  if (a.max_price != null) n++;
  if (a.year_from != null) n++;
  if (a.year_to != null) n++;
  if (a.purchase_basis) n++;
  return n;
});

const activeFiltersCount = computed(() => {
  let n = 0;
  const f = equipmentFilters.value;
  if (f.working_status) n++;
  if (f.write_off_status) n++;
  if (f.ids && f.ids.length > 0) n++;
  if (f.search) n++;
  n += advancedFiltersCount.value;
  return n;
});

// ============================================
//  URL ↔ STORE
// ============================================
async function resolveEquipment(id) {
  const { data } = await equipmentApi.getById(id);
  focusedItem.value = data;
  return data;
}
const { openFromUrl } = useUrlSync({
  resolvers: {
    equipment: resolveEquipment,
    equipmentHistory: resolveEquipment
  }
});

// ============================================
//  ФИЛЬТРЫ
// ============================================
const equipmentFilters = computed({
  get: () => filters.value.equipment || { working_status: '', write_off_status: '', search: '', tags: [], ids: [] },
  set: (val) => { filters.value.equipment = val; }
});

const equipmentPagination = computed({
  get: () => pagination.value.equipment || { page: 1, size: 6 },
  set: (val) => { pagination.value.equipment = val; }
});

const currentPage = computed({
  get: () => equipmentPagination.value.page || 1,
  set: (val) => { equipmentPagination.value = { ...equipmentPagination.value, page: val }; }
});

// Используем доступную ширину сетки, а не ширину всего окна.
// Пороговые значения соответствуют CSS EquipmentCardView.vue.
const mainContent = ref(null);
const columnCount = ref(0);
let gridResizeObserver = null;
const updateColumnCount = () => {
  const el = mainContent.value;
  if (!el || !el.clientWidth) return;
  const width = el.clientWidth;
  if (window.matchMedia('(max-width: 1275px)').matches) {
    columnCount.value = 1;
    return;
  }
  const compact = window.matchMedia('(max-width: 1400px)').matches;
  const medium = window.matchMedia('(max-width: 1600px)').matches;
  const minWidth = compact ? 260 : medium ? 280 : 320;
  const gap = compact ? 12 : medium ? 14 : 16;
  columnCount.value = Math.max(1, Math.floor((width + gap) / (minWidth + gap)));
};
watch(mainContent, (el) => {
  gridResizeObserver?.disconnect();
  gridResizeObserver = null;
  if (!el) return;
  updateColumnCount();
  if (typeof ResizeObserver !== 'undefined') {
    gridResizeObserver = new ResizeObserver(updateColumnCount);
    gridResizeObserver.observe(el);
  }
}, { flush: 'post' });
onMounted(() => {
  updateColumnCount();
  window.addEventListener('resize', updateColumnCount);
});
onBeforeUnmount(() => {
  gridResizeObserver?.disconnect();
  window.removeEventListener('resize', updateColumnCount);
});
const pageSize = computed(() => columnCount.value >= 4 ? 8 : 6);
const showAllEquipment = ref(currentPage.value === 1);
const toggleShowAll = () => {
  showAllEquipment.value = !showAllEquipment.value;
  currentPage.value = 1;
};
watch(pageSize, () => { currentPage.value = 1; });

// ============================================
//  VIEW MODE
// ============================================
const equipmentViewMode = computed({
  get: () => isMobile.value ? 'cards' : (viewMode.value.equipment || 'cards'),
  set: (val) => {
    if (!isMobile.value) viewMode.value.equipment = val;
  }
});

const handleViewModeChange = (mode) => {
  if (!isMobile.value) equipmentViewMode.value = mode;
};

// ============================================
//  DRAWER / HISTORY
// ============================================
const editingItem = computed(() => {
  const id = editing.value.equipment;
  if (!id) return null;
  return (focusedItem.value?.id === id ? focusedItem.value : paginatedItems.value.find(eq => eq.id === id)) || null;
});

const showForm = computed({
  get: () =>
    (editing.value.equipment !== null && editingItem.value !== null)
    || creating.value.equipment,
  set: (val) => { if (!val) uiStore.closeEdit('equipment'); }
});

const showHistoryModal = computed({
  get: () => !!history.value.equipment,
  set: (val) => { if (!val) uiStore.closeHistory('equipment'); }
});

const historyEquipment = computed(() => {
  const id = history.value.equipment;
  if (!id) return null;
  return (focusedItem.value?.id === id ? focusedItem.value : paginatedItems.value.find(eq => eq.id === id)) || null;
});

// ============================================
//  СОСТОЯНИЕ
// ============================================
const showArchived = ref(false);
const showArchiveModal = ref(false);
const showDeletePermanentModal = ref(false);
const deleteItemId = ref(null);
const allTags = ref([]);
const { fileInput, exportModalOpen, exportFields, exportFieldLabels, handleImportExcel, closeExportModal, handleExportExcel } = useEquipmentExcel(() => loadEquipment(), () => query.value);

// ============================================
//  MULTI SELECT
// ============================================
const selectedEquipmentIds = computed({
  get: () => equipmentFilters.value.ids || [],
  set: (val) => {
    equipmentFilters.value = { ...equipmentFilters.value, ids: val };
  }
});

// В активном разделе ищем также в архиве только при вводе запроса.
function optionFilters(search) {
  const term = search?.trim();
  return term && !showArchived.value ? { search: term } : { archived: showArchived.value, search: term };
}
const allEquipmentForSelect = ref([]);
async function collectProjection(query, projection) {
  const rows = [];
  for (let page = 1; ; page++) {
    const { data } = await equipmentApi.page({ ...query, projection, page, limit: 100 });
    rows.push(...data.items);
    if (page * 100 >= data.total || !data.items.length) return rows;
  }
}
let optionsRequest = 0;
const optionsTotal = ref(0);
let optionsPage = 1;
let optionsBusy = false;
let moreOptions = true;
let optionsSearch = '';
let searchTimer;
function searchOptions(search) {
  clearTimeout(searchTimer);
  optionsRequest++;
  allEquipmentForSelect.value = [];
  optionsPage = 1;
  optionsSearch = search;
  optionsBusy = false;
  moreOptions = true;
  searchTimer = setTimeout(loadMoreOptions, 150);
}
async function loadMoreOptions() {
  if (optionsBusy || !moreOptions) return;
  const request = optionsRequest;
  optionsBusy = true;
  try {
    const { data } = await equipmentApi.page({ ...optionFilters(optionsSearch),
      projection: 'options', page: optionsPage, limit: 24 });
    if (request !== optionsRequest) return;
    allEquipmentForSelect.value.push(...data.items);
    optionsTotal.value = data.total;
    moreOptions = optionsPage++ * 24 < data.total;
  } catch {
    if (request === optionsRequest) toast.error('Не удалось загрузить варианты оборудования');
  } finally {
    if (request === optionsRequest) optionsBusy = false;
  }
}
async function selectMatchingIds(search) {
  try {
    return (await collectProjection(optionFilters(search), 'ids')).map(item => item.id);
  } catch {
    toast.error('Не удалось загрузить выбранное оборудование');
    return null;
  }
}

const handleEquipmentSelect = (ids) => {
  selectedEquipmentIds.value = ids;
  currentPage.value = 1;
};

// ============================================
//  РАСШИРЕННЫЕ ФИЛЬТРЫ
// ============================================
const advancedFilters = ref({
  tags: [],
  realism_class: '',
  country: '',
  manufacturer: '',
  purchase_basis: '',
  min_price: null,
  max_price: null,
  year_from: null,
  year_to: null
});

const toggleTag = (tag) => {
  const i = advancedFilters.value.tags.indexOf(tag);
  if (i > -1) advancedFilters.value.tags.splice(i, 1);
  else advancedFilters.value.tags.push(tag);
  currentPage.value = 1;
};

const resetAdvancedFilters = () => {
  advancedFilters.value = {
    tags: [],
    realism_class: '',
    country: '',
    manufacturer: '',
    purchase_basis: '',
    min_price: null,
    max_price: null,
    year_from: null,
    year_to: null
  };
  currentPage.value = 1;
};

// ============================================
//  КОНФИГУРАЦИЯ ФИЛЬТРОВ
// ============================================
const equipmentSort = ref({});
function sortEquipment(field) {
  const previous = equipmentSort.value;
  equipmentSort.value = {
    sortField: field,
    sortDirection: previous.sortField === field && previous.sortDirection === 'asc' ? 'desc' : 'asc'
  };
}
const query = computed(() => {
  const filters = { ...equipmentFilters.value, ...advancedFilters.value, ...equipmentSort.value, archived: selectedEquipmentIds.value.length ? undefined : showArchived.value };
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null));
});
const requestLimit = computed(() => showAllEquipment.value ? 24 : pageSize.value);
const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / requestLimit.value)));
const showPagination = computed(() => totalCount.value > pageSize.value);
const nextPage = ref(1);
const loadingMore = ref(false);
const loadError = ref(false);
const sentinel = ref(null);
let controller;
async function fetchPage(append = false) {
  if (append && (loading.value || loadingMore.value || nextPage.value > totalPages.value)) return;
  controller?.abort();
  const request = controller = new AbortController();
  const page = append ? nextPage.value : currentPage.value;
  loading.value = !append;
  loadingMore.value = append;
  loadError.value = false;
  try {
    const { data } = await equipmentApi.page({ ...query.value, page, limit: requestLimit.value }, request.signal);
    if (request.signal.aborted) return;
    totalCount.value = data.total;
    archivedCount.value = data.archivedCount;
    activeCount.value = data.activeCount;
    if (!append && page > totalPages.value) {
      currentPage.value = totalPages.value;
      return;
    }
    if (append) {
      const known = new Set(paginatedItems.value.map(item => item.id));
      paginatedItems.value.push(...data.items.filter(item => !known.has(item.id)));
    } else {
      paginatedItems.value = data.items;
    }
    nextPage.value = page + 1;
  } catch {
    if (!request.signal.aborted) {
      if (!append) paginatedItems.value = [];
      loadError.value = true;
      toast.error('Не удалось загрузить оборудование');
    }
  } finally {
    if (!request.signal.aborted) loading.value = loadingMore.value = false;
  }
}
useIntersectionObserver(sentinel, ([entry]) => {
  if (entry?.isIntersecting && !loadError.value) fetchPage(true);
}, { rootMargin: '240px' });
onBeforeUnmount(() => {
  window.removeEventListener('equipment-list-refresh', loadEquipment);
  controller?.abort();
  clearTimeout(searchTimer);
  optionsRequest++;
});

// ============================================
//  МЕТОДЫ
// ============================================
const loadTags = async () => {
  try {
    const res = await equipmentApi.getTags();
    allTags.value = res.data || [];
  } catch (error) {
    console.error('Ошибка загрузки тегов:', error);
  }
};

const toggleArchived = () => {
  showArchived.value = !showArchived.value;
  resetAllFilters();
  currentPage.value = 1;
};

const loadEquipment = async () => {
  optionsRequest++;
  clearTimeout(searchTimer);
  allEquipmentForSelect.value = [];
  await Promise.all([fetchPage(), loadTags()]);
};

const openCreateForm = () => uiStore.openCreate('equipment');

const openEditForm = (item) => {
  if (!item || !authStore.hasRole('admin', 'methodist', 'technician')) return;
  focusedItem.value = item;
  uiStore.openEdit('equipment', item.id);
};

function openDetails(item) {
  detailsItem.value = item;
  detailsDialog.value.showModal();
}
function editFromDetails() {
  const item = detailsItem.value;
  detailsDialog.value.close();
  openEditForm(item);
}
function historyFromDetails() {
  const item = detailsItem.value;
  detailsDialog.value.close();
  openHistoryModal(item);
}
const closeForm = () => uiStore.closeEdit('equipment');

const onSaved = () => {
  closeForm();
  loadEquipment();
};

const confirmDelete = (id) => {
  deleteItemId.value = id;
  showArchiveModal.value = true;
};

const handleArchive = async () => {
  if (!deleteItemId.value) return;
  try {
    await equipmentStore.delete(deleteItemId.value);
    await loadEquipment();
    toast.success('Оборудование отправлено в архив');
  } catch (error) {
    toast.error(error?.response?.data?.message || 'Ошибка архивации');
  } finally {
    showArchiveModal.value = false;
    deleteItemId.value = null;
  }
};

const confirmDeletePermanent = (id) => {
  deleteItemId.value = id;
  showDeletePermanentModal.value = true;
};

const handleDeletePermanent = async () => {
  if (!deleteItemId.value) return;
  try {
    await equipmentApi.deletePermanent(deleteItemId.value);
    await loadEquipment();
    toast.success('Оборудование удалено навсегда');
  } catch (error) {
    toast.error(error?.response?.data?.message || 'Ошибка удаления');
  } finally {
    showDeletePermanentModal.value = false;
    deleteItemId.value = null;
  }
};

const handleRestore = async (id) => {
  try {
    await equipmentStore.restore(id);
    await loadEquipment();
    toast.success('Оборудование восстановлено из архива');
  } catch (error) {
    toast.error(error?.response?.data?.message || 'Ошибка восстановления');
  }
};

const openHistoryModal = (item) => {
  if (!item?.id) return;
  focusedItem.value = item;
  uiStore.openHistory('equipment', item.id);
};

const closeHistoryModal = () => uiStore.closeHistory('equipment');

const resetAllFilters = () => {
  uiStore.resetFilters('equipment');
  selectedEquipmentIds.value = [];
  resetAdvancedFilters();
};

const handleFiltersEscape = event => {
  if (event.key === 'Escape' && mobileFiltersOpen.value) mobileFiltersOpen.value = false;
};

onMounted(() => document.addEventListener('keydown', handleFiltersEscape));
onBeforeUnmount(() => document.removeEventListener('keydown', handleFiltersEscape));

watch(query, () => { currentPage.value = 1; }, { deep: true, flush: 'sync' });
watch([query, currentPage, requestLimit, showAllEquipment], () => fetchPage(), { deep: true });
watch(showArchived, () => {
  optionsRequest++;
  clearTimeout(searchTimer);
  allEquipmentForSelect.value = [];
});

onMounted(async () => {
  window.addEventListener('equipment-list-refresh', loadEquipment);
  await loadEquipment();

  const edit = await openFromUrl('equipment', { queryKey: 'equipment_edit' });
  if (edit.found) openEditForm(edit.item);
  else if (edit.id) toast.warning(`Оборудование с ID ${edit.id} не найдено`);

  const details = await openFromUrl('equipment', { queryKey: 'equipment_details' });
  if (details.found) openDetails(details.item);
  else if (details.id) toast.warning('Оборудование не найдено');

  const hist = await openFromUrl('equipmentHistory', { queryKey: 'equipment_history' });
  if (hist.found) uiStore.openHistory('equipment', hist.item.id);
  else if (hist.id) toast.warning(`Оборудование с ID ${hist.id} не найдено для истории`);
});

const formDrawer = ref(null);
const toggleCreateForm = useFormShortcut({
  open: openCreateForm,
  close: () => formDrawer.value?.requestClose(),
  visible: showForm,
  canOpen: canCreate,
  blocked: () => detailsDialog.value?.open || mobileFiltersOpen.value || showArchiveModal.value || showDeletePermanentModal.value || showHistoryModal.value || exportModalOpen.value
});


import { useNoticeTarget } from '../composables/useNoticeTarget'
useNoticeTarget('/equipment', equipmentApi, openDetails)
</script>

<style scoped>
/* ============================================
   БАЗА
   ============================================ */
.equipment-view { padding: 0; }

.toolbar {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 20px; flex-wrap: wrap; gap: 12px;
}

.toolbar-left {
  display: flex; align-items: center; gap: 12px;
  flex-wrap: wrap; min-width: 0;
}

.toolbar-left h2 {
  font-size: 24px; font-weight: 600; margin: 0;
  color: #212529; display: flex; align-items: center; gap: 8px; min-width: 0;
}
.toolbar-left h2 .title-icon { width: 24px; height: 24px; stroke: currentColor; flex-shrink: 0; }
.toolbar-left h2 .title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.toolbar-left .count { color: #6c757d; font-size: 14px; white-space: nowrap; }
.toolbar-left .archived-count {
  color: #856404; background: #fff3cd; padding: 2px 10px;
  border-radius: 12px; font-size: 13px; white-space: nowrap;
}

.toolbar-right { display: flex; gap: 8px; align-items: flex-end; }

.toolbar-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.toolbar-row-secondary,
.toolbar-row-primary { justify-content: flex-end; }

.btn-active {
  background: var(--color-primary-light) !important;
  color: var(--color-primary) !important;
  border-color: var(--color-primary) !important;
}

/* ============================================
   LAYOUT
   ============================================ */
.content-with-sidebar { display: flex; gap: 20px; }
.content-with-sidebar.no-sidebar { gap: 0; }
.content { display: block; }
.main-content { flex: 1; min-width: 0; }
.sidebar-filters { width: 280px; flex-shrink: 0; }

/* ============================================
   ФИЛЬТРЫ (desktop)
   ============================================ */
.filters {
  background: #f8f9fa; padding: 12px 16px;
  border-radius: 8px; margin-bottom: 20px;
}

.filters-grid { display: flex; flex-direction: column; gap: 8px; }

.filters-row {
  display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;
}

.filters { container-type: inline-size; }
@container (min-width: 820px) {
  .filters-grid { display: grid; grid-template-columns: 23% 21% 1fr auto; align-items: end; }
  .filters-row {
    display: contents;
  }
  .filter-actions { order: 1; }
}


.filter-group {
  display: flex; flex-direction: column; gap: 4px;
  flex: 1; min-width: 140px;
}

.filter-group label {
  font-size: 12px; font-weight: 500; color: #495057; margin: 0;
}

.filter-group .form-control,
.filter-group .form-control-sm {
  padding: 4px 10px; border: 1px solid #ced4da; border-radius: 4px;
  font-size: 13px; background: white; width: 100%; height: 32px; line-height: 1.4;
}

.filter-group .form-control:focus,
.filter-group .form-control-sm:focus {
  border-color: var(--color-primary-ring); outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

.filter-actions {
  flex: 0 0 auto; min-width: auto;
  display: flex; gap: 8px; justify-content: flex-end;
}

.filter-group-equipment { flex: 1; min-width: 250px; }
.filter-group-equipment .multi-select-wrapper { min-width: 200px; }
.filter-group-equipment .multi-select-wrapper .input-wrapper input {
  padding: 4px 10px; height: 32px; font-size: 13px;
}

/* ============================================
   SIDEBAR FILTERS
   ============================================ */
.sidebar-card {
  background: white; border-radius: 8px; padding: 14px 16px;
  border: 1px solid #e9ecef;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.sidebar-card h4 {
  font-size: 13px; font-weight: 600; margin: 0 0 10px 0;
  color: #212529; display: flex; align-items: center; gap: 6px;
}
.sidebar-card h4 .sidebar-icon { width: 16px; height: 16px; stroke: #212529; }

.sidebar-filter-group { margin-bottom: 10px; }
.sidebar-filter-group label {
  font-size: 12px; font-weight: 500; color: #495057;
  margin-bottom: 3px; display: block;
}
.sidebar-filter-group .form-control-sm {
  padding: 4px 10px; border: 1px solid #ced4da; border-radius: 4px;
  font-size: 13px; width: 100%; background: white; height: 30px;
}
.sidebar-filter-group .form-control-sm:focus {
  border-color: var(--color-primary-ring); outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

/* ============================================
   КНОПКИ
   ============================================ */
.btn {
  padding: 5px 14px; border: 1px solid transparent; border-radius: 4px;
  font-size: 13.5px; cursor: pointer; transition: all 0.15s;
  display: inline-flex; align-items: center; gap: 6px; height: 34px;
}
.btn .btn-icon { width: 16px; height: 16px; stroke: currentColor; }
.btn .badge {
  background: #dc3545; color: white; border-radius: 999px;
  padding: 0 6px; font-size: 10.5px; line-height: 16px;
  min-width: 16px; text-align: center;
}
.btn-sm { padding: 3px 10px; font-size: 12.5px; height: 30px; }
.btn-primary { background: var(--color-primary); color: white; border-color: var(--color-primary); }
.btn-primary:hover { background: var(--color-primary-dark); border-color: var(--color-primary-dark); }
.btn-outline-secondary { background: transparent; color: #6c757d; border: 1px solid #6c757d; }
.btn-outline-secondary:hover { background: #6c757d; color: white; }
.btn-reset {
  width: 100%; margin-top: 2px; justify-content: center;
  height: 30px; font-size: 12px; padding: 0 12px;
}

.empty-state { text-align: center; padding: 40px; color: #6c757d; }

/* ============================================
   ТЕГИ / PRICE
   ============================================ */
.tags-select { display: flex; flex-wrap: wrap; gap: 4px; }
.tag-option {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 10px; font-size: 11px;
  cursor: pointer; background: #f1f3f5; color: #495057;
  transition: all 0.2s; border: 1px solid transparent;
}
.tag-option:hover { background: #e9ecef; }
.tag-option.active { background: var(--color-primary-light); color: var(--color-primary); border-color: var(--color-primary); }
.tag-option .tag-check { font-size: 10px; }
.no-tags { color: #adb5bd; font-size: 12px; }

.price-inputs { display: flex; align-items: center; gap: 4px; }
.price-inputs .form-control-sm {
  flex: 1; min-width: 50px; padding: 4px 8px; font-size: 12px; height: 30px;
}
.price-separator { color: #6c757d; font-size: 12px; }

/* ============================================
   OFF-CANVAS
   ============================================ */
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
  padding: 16px 20px; overflow-y: auto; flex: 1 1 auto;
  min-height: 0;
  display: flex; flex-direction: column; gap: 12px;
  justify-content: flex-start;
}
/* Не растягиваем поля фильтров по всей высоте панели. */
.drawer-body > .filter-group {
  flex: 0 0 auto;
  min-width: 0;
}
.drawer-body > .drawer-section-title {
  flex: 0 0 auto;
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

/* ============================================
   АДАПТИВ
   ============================================ */
@media (max-width: 1200px) {
  .sidebar-filters { width: 240px; }
}

/* ==========================================
   ≤ 1275px — МОБИЛЬНАЯ ВЁРСТКА
   ========================================== */
@media (max-width: 1275px) {
  .equipment-view { padding: 0 10px; }
  .content, .content-with-sidebar { padding: 0 2px; }
  .main-content { padding-bottom: 24px; }

  .toolbar {
    flex-direction: column; align-items: stretch;
    gap: 12px; margin-bottom: 18px;
  }
  .toolbar-left { justify-content: flex-start; gap: 10px; flex-wrap: wrap; }
  .toolbar-left h2 { font-size: 20px; gap: 6px; }
  .toolbar-left h2 .title-icon { width: 22px; height: 22px; }
  .toolbar-left .count { font-size: 13px; }
  .toolbar-left .archived-count { font-size: 12px; padding: 2px 9px; }

  .toolbar-right {
    display: flex; flex-direction: column; gap: 8px;
    align-items: stretch; width: 100%;
  }

  .toolbar-row-secondary {
    display: flex; flex-wrap: nowrap; gap: 8px; width: 100%;
  }
  .toolbar-row-secondary .btn,
  .toolbar-row-secondary .view-toggle {
    flex: 1 1 0; min-width: 0; height: 38px; padding: 4px 10px;
    font-size: 12.5px; justify-content: center; white-space: nowrap;
  }
  .toolbar-row-secondary .btn .btn-icon { width: 14px; height: 14px; flex-shrink: 0; }
  .toolbar-row-secondary .btn .btn-text {
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }

  .toolbar-row-primary {
    display: flex; flex-wrap: nowrap; gap: 8px; width: 100%;
  }
  .toolbar-row-primary .btn {
    flex: 1 1 0; min-width: 0; height: 42px; padding: 6px 12px;
    font-size: 13px; justify-content: center; white-space: nowrap;
  }
  .toolbar-row-primary .btn .btn-text { white-space: nowrap; }
  .toolbar-row-primary .btn .btn-icon { width: 16px; height: 16px; }

  .btn { height: 36px; }
  .btn-sm { height: 32px; }

  .drawer-window { width: 90vw; max-width: 480px; }
  .drawer-header { padding: 16px 18px; }
  .drawer-body { gap: 12px; padding: 18px 18px 22px; }
  .drawer-footer {
    padding: 14px 18px 18px; flex-direction: column; gap: 10px;
  }
  .drawer-footer .btn { width: 100%; justify-content: center; height: 42px; }
  .drawer-body .filter-group .form-control-sm { height: 40px; font-size: 14px; }
  .drawer-body .price-inputs .form-control-sm { height: 40px; font-size: 14px; }
  .tag-option { font-size: 12px; padding: 4px 10px; }
}

@media (max-width: 480px) {
  .equipment-view { padding: 0 6px; }
  .toolbar-left h2 { font-size: 16px; }
  .toolbar-left h2 .title-text {
    white-space: normal; overflow: visible; text-overflow: clip;
  }
  .toolbar-row-secondary .btn .btn-text { display: none; }
  .toolbar-row-secondary .btn { height: 36px; padding: 4px 8px; }
  .toolbar-row-secondary .btn .btn-icon { width: 16px; height: 16px; }
  .toolbar-row-primary .btn { height: 42px; font-size: 12.5px; }
  .toolbar-row-primary .btn .btn-text { display: inline; }
  .drawer-window { width: 100vw; max-width: 100vw; }
  .drawer-body { padding: 16px 14px 20px; }
}
.equipment-pagination-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
.show-all-btn {
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
  background: white;
  white-space: nowrap;
}
.show-all-btn:hover, .show-all-btn:focus-visible, .show-all-btn.show-all-active {
  background: var(--color-primary);
  color: white;
}
@media (max-width: 1275px) {
  .toolbar-row-secondary { flex-wrap: wrap; }
  .toolbar-row-secondary .show-all-btn { flex: 0 0 auto; min-width: max-content; }
}

.equipment-details-dialog { position: fixed; inset: 0; margin: auto; overflow-y: auto; width: min(850px, calc(100vw - 24px)); max-height: calc(100dvh - 32px);
  border: 1px solid var(--color-border); border-radius: 12px; padding: 20px; color: var(--color-text); }
.equipment-details-dialog article { display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 3fr); gap:16px; }
.equipment-details-dialog article > :not(.photo-gallery,dl) { grid-column:1/-1; }
.equipment-details-dialog article > img { max-height:370px; object-fit:contain; border-radius:10px; background:var(--color-bg); }
.equipment-details-dialog article:not(:has(.photo-gallery)) dl { grid-column:1/-1; }
.equipment-details-dialog article :is(dt,dd) { border-bottom:1px solid var(--color-border); padding:5px 0; font-size:14px; }
.equipment-details-dialog article dt { color:var(--color-text-secondary); overflow-wrap:anywhere; }
.equipment-details-dialog header h2 { font-size:21px; overflow-wrap:anywhere; }
@media(max-width:700px){.equipment-details-dialog article {display:block} .equipment-details-dialog article > img {max-height:210px}}
.equipment-details-dialog::backdrop { background: rgba(23, 43, 60, .4); }
.equipment-details-dialog header { display: flex; align-items: start; justify-content: space-between; gap: 12px; }
.equipment-details-dialog img { display: block; width: 100%; max-height: 200px; object-fit: contain; margin-block: 12px; }
.equipment-details-dialog dl { display: grid; grid-template-columns: minmax(100px, 1fr) minmax(0, 2fr); gap: 6px 12px; }
.equipment-details-dialog dd { margin: 0; overflow-wrap: anywhere; }
.equipment-description { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
