<template>
  <div class="equipment-table-wrapper">
    <table class="equipment-table">
      <thead>
        <tr>
          <th v-for="column in sortColumns" :key="column.key" scope="col"
              :aria-sort="sortField === column.key ? (sortDirection === 'desc' ? 'descending' : 'ascending') : null">
            <button type="button" @click="emit('sort', column.key)">
              {{ column.label }}<span aria-hidden="true">{{ sortField === column.key ? (sortDirection === 'desc' ? '↓' : '↑') : '↕' }}</span>
            </button>
          </th>
          <th>Действия</th>
        </tr>
      </thead>
      <tbody>
        <tr 
          v-for="item in items" 
          :key="item.id"
          :class="{ 'archived-row': item.is_archived }"
          @click="handleRowClick(item)"
          @contextmenu.prevent="handleContextMenu($event, item)"
        >
          <td>
            <div class="equipment-identity">
              <div class="photo-cell">
                <img v-if="item.photo" :key="item.photo" :src="getPhotoUrl(item.photo)" alt="" width="50" height="50"
                  class="equipment-thumbnail" loading="lazy" decoding="async" @error="handleImageError" />
                <IconImage class="no-photo-icon" />
              </div>
              <div>
                <button type="button" class="equipment-name" @click.stop="handleRowClick(item)">{{ item.name }}</button>
                <small class="d-block text-muted">{{ item.inventory_number }}</small>
                <span v-if="item.is_archived" class="archived-badge-list">В архиве</span>
              </div>
            </div>
          </td>
          <td>
            <div class="tags-cell">
              <span v-for="tag in (item.tags || [])" :key="tag" class="tag-badge">
                #{{ tag }}
              </span>
              <span v-if="!item.tags || item.tags.length === 0" class="no-tags">—</span>
            </div>
          </td>
          <td>
            <span class="badge" :class="getStatusClass(item.working_status)">
              {{ item.working_status }}
            </span>
          </td>
          <td>
            <span class="badge" :class="getWriteOffClass(item.write_off_status)">
              {{ item.write_off_status }}
            </span>
          </td>
          <td>{{ item.year_of_release || '—' }}</td>
          <td @click.stop>
            <div class="table-actions">
              <template v-if="item.is_archived">
                <button
                  v-if="authStore.hasRole('admin', 'methodist', 'technician')"
                  class="btn btn-sm btn-outline-secondary"
                  @click="$emit('edit', item)"
                  title="Редактировать"
                >
                  <IconEdit class="btn-icon" />
                </button>
                <!-- Восстановить — admin, technician -->
                <button
                  v-if="authStore.hasRole('admin', 'technician')"
                  class="btn btn-sm btn-success"
                  @click="$emit('restore', item.id)"
                  title="Восстановить"
                >
                  <IconRestore class="btn-icon" />
                </button>

                <!-- Удалить навсегда — ТОЛЬКО admin -->
                <template v-if="authStore.isAdmin">
                  <button type="button" @click="$emit('deletePermanent', item.id)" class="btn btn-sm btn-outline-danger" title="Удалить навсегда" aria-label="Удалить навсегда"><IconTrash class="btn-icon" /></button>
                </template>

                <!-- Документы — все -->
                <button 
                  class="btn btn-sm btn-outline-secondary" 
                  @click="openFilesMenu($event, item)" 
                  :title="getFilesCount(item) > 0 ? `Документы (${getFilesCount(item)})` : 'Документы'"
                >
                  <IconFolder class="btn-icon" />
                  <span v-if="getFilesCount(item) > 0" class="files-badge">
                    {{ getFilesCount(item) }}
                  </span>
                </button>

                <!-- История — все -->
                <button class="btn btn-sm btn-outline-secondary" @click="$emit('history', item)" title="История">
                  <IconHistory class="btn-icon" />
                </button>
              </template>

              <template v-else>
                <!-- Редактировать — admin, methodist, technician -->
                <button
                  v-if="authStore.hasRole('admin', 'methodist', 'technician')"
                  class="btn btn-sm btn-outline-secondary"
                  @click="$emit('edit', item)"
                  title="Редактировать"
                >
                  <IconEdit class="btn-icon" />
                </button>

                <!-- В архив — admin, technician -->
                <button
                  v-if="authStore.hasRole('admin', 'technician')"
                  class="btn btn-sm btn-outline-danger"
                  @click="$emit('delete', item.id)"
                  title="В архив"
                >
                  <IconArchive class="btn-icon" />
                </button>

                <!-- Документы — все -->
                <button 
                  class="btn btn-sm btn-outline-secondary" 
                  @click="openFilesMenu($event, item)" 
                  :title="getFilesCount(item) > 0 ? `Документы (${getFilesCount(item)})` : 'Документы'"
                >
                  <IconFolder class="btn-icon" />
                  <span v-if="getFilesCount(item) > 0" class="files-badge">
                    {{ getFilesCount(item) }}
                  </span>
                </button>

                <!-- История — все -->
                <button class="btn btn-sm btn-outline-secondary" @click="$emit('history', item)" title="История">
                  <IconHistory class="btn-icon" />
                </button>
              </template>
            </div>
          </td>
        </tr>
      </tbody>
    </table>

    <ContextMenu
      :visible="contextMenuVisible"
      :position-x="contextMenuX"
      :position-y="contextMenuY"
      :files="selectedItemFiles"
      :equipment-id="selectedItem?.id"
      @close="closeContextMenu"
      @delete="handleDeleteFile"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { getPhotoUrl } from '../../config';
import { useEquipmentStore } from '../../stores';
import { useToastStore } from '../../stores/toastStore';
import { useAuthStore } from '../../stores/auth.store';
import IconImage from '../icons/IconImage.vue';
import IconRestore from '../icons/IconRestore.vue';
import IconTrash from '../icons/IconTrash.vue';
import IconHistory from '../icons/IconHistory.vue';
import IconEdit from '../icons/IconEdit.vue';
import IconArchive from '../icons/IconArchive.vue';
import IconFolder from '../icons/IconFolder.vue';
import ContextMenu from './ContextMenu.vue';

const sortColumns = [
  { key: 'name', label: 'Оборудование' },
  { key: 'tags', label: 'Теги' },
  { key: 'working_status', label: 'Техническое состояние' },
  { key: 'write_off_status', label: 'Статус учёта' },
  { key: 'year_of_release', label: 'Год закупки' }
];
const props = defineProps({
  sortField: String, sortDirection: String,
  items: {
    type: Array,
    required: true,
    default: () => []
  }
});

const emit = defineEmits([
  'sort',
  'edit', 'delete', 'deletePermanent', 
  'history', 'restore', 'rowClick'
]);

const equipmentStore = useEquipmentStore();
const toast = useToastStore();
const authStore = useAuthStore();

const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const selectedItem = ref(null);

const selectedItemFiles = computed(() => {
  if (!selectedItem.value) return [];
  const files = selectedItem.value.additional_files || [];
  if (Array.isArray(files) && files.length > 0 && typeof files[0] === 'object') {
    return files;
  }
  return [];
});

const openFilesMenu = (event, item) => {
  event.preventDefault();
  event.stopPropagation();

  if (contextMenuVisible.value) {
    closeContextMenu();
    return;
  }

  selectedItem.value = item;
  positionMenu(event.clientX, event.clientY);
};

const handleContextMenu = (event, item) => {
  event.preventDefault();

  if (contextMenuVisible.value) {
    closeContextMenu();
    return;
  }

  selectedItem.value = item;
  positionMenu(event.clientX, event.clientY);
};

const positionMenu = (x, y) => {
  const menuWidth = 380;
  const menuHeight = 420;

  if (x + menuWidth > window.innerWidth) x = window.innerWidth - menuWidth - 10;
  if (y + menuHeight > window.innerHeight) y = window.innerHeight - menuHeight - 10;
  if (x < 10) x = 10;
  if (y < 10) y = 10;

  contextMenuX.value = x;
  contextMenuY.value = y;
  contextMenuVisible.value = true;
};

const closeContextMenu = () => {
  contextMenuVisible.value = false;
  selectedItem.value = null;
};

const getFilesCount = (item) => {
  const files = item.additional_files || [];
  return Array.isArray(files) ? files.length : 0;
};

const handleDeleteFile = async ({ equipmentId, fileId }) => {
  try {
    await equipmentStore.deleteFile(equipmentId, fileId);
    toast.success('Файл удален');
  } catch (error) {
    console.error('Ошибка удаления файла:', error);
    toast.error(error?.response?.data?.message || "Ошибка удаления файла");
  }
  closeContextMenu();
};

const handleImageError = (e) => {
  e.target.hidden = true;
};

const getStatusClass = (status) => {
  const classes = {
    'Исправен': 'badge-success',
    'Частично неисправен': 'badge-warning',
    'В ремонте': 'badge-warning',
    'Требует ремонта': 'badge-danger'
  };
  return classes[status] || 'badge-secondary';
};

const getWriteOffClass = (status) => {
  const classes = {
    'На балансе': 'badge-success',
    'На списание': 'badge-warning',
    'Списан': 'badge-danger'
  };
  return classes[status] || 'badge-secondary';
};

const handleRowClick = (item) => {
  emit('rowClick', item);
};

const handleKeydown = (event) => {
  if (event.key === 'Escape' && contextMenuVisible.value) {
    closeContextMenu();
  }
};

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.table-actions { flex-wrap:wrap; }
.table-actions button[aria-label] { width:30px; height:30px; padding:5px; display:inline-flex; align-items:center;justify-content:center; }
@media(max-width:768px){.table-actions button[aria-label]{width:38px;height:38px}}
.equipment-table-wrapper {
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid #e9ecef;
  overflow-x: auto;
}

.equipment-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.equipment-table thead {
  background: #f8f9fa;
}

.equipment-table th {
  padding: 12px 16px;
  text-align: left;
  font-weight: 600;
  color: #495057;
  border-bottom: 2px solid #dee2e6;
  white-space: nowrap;
}

.equipment-table td {
  padding: 10px 16px;
  border-bottom: 1px solid #e9ecef;
  vertical-align: middle;
}

.equipment-table tbody tr {
  cursor: pointer;
  transition: background 0.15s;
}

.equipment-table tbody tr:hover {
  background: var(--color-primary-bg);
}

.equipment-table tbody tr.archived-row {
  background: #fffdf5;
  opacity: 0.85;
}

.equipment-table tbody tr.archived-row:hover {
  background: #fff8e7;
}

.equipment-table td:last-child {
  cursor: default;
}

.photo-cell {
  flex: 0 0 50px;
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  overflow: hidden;
  background: #f8f9fa;
  border: 1px solid #e9ecef;
}

.equipment-thumbnail {
  width: 50px;
  height: 50px;
  object-fit: cover;
}

.equipment-thumbnail:not([hidden]) + .no-photo-icon {
  display: none;
}
.equipment-identity > div:last-child {
  min-width: 0;
  overflow-wrap: anywhere;
}

.no-photo-icon {
  width: 24px;
  height: 24px;
  color: #adb5bd;
}

.inventory-number {
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.inventory-name {
  color: #6c757d;
  font-size: 13px;
}

.archived-badge-list {
  display: inline-block;
  background: var(--color-primary-light);
  color: var(--color-primary-dark);
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 600;
  margin-left: 6px;
}

.tags-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-badge {
  display: inline-block;
  background: var(--color-primary-light);
  color: var(--color-primary);
  padding: 0 8px;
  border-radius: 10px;
  font-size: 11px;
}

.no-tags {
  color: #adb5bd;
  font-size: 13px;
}

.badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
}

.badge-success {
  background: #d4edda;
  color: #155724;
}

.badge-warning {
  background: #fff3cd;
  color: #856404;
}

.badge-danger {
  background: #f8d7da;
  color: #721c24;
}

.badge-secondary {
  background: #e9ecef;
  color: #495057;
}

.table-actions {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  width: 70px;
}

.btn-sm {
  position: relative;
  padding: 4px 8px;
  font-size: 12px;
  border-radius: 4px;
  border: none;
  cursor: pointer;
  transition: all 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
}

.btn-icon {
  width: 14px;
  height: 14px;
}

.files-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: var(--color-primary);
  color: white;
  font-size: 9px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 8px;
  min-width: 14px;
  text-align: center;
  line-height: 12px;
  pointer-events: none;
}

.btn-sm.btn-outline-primary {
  background: transparent;
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
}

.btn-sm.btn-outline-primary:hover {
  background: var(--color-primary);
  color: white;
}

.btn-sm.btn-outline-primary:hover .btn-icon {
  stroke: white;
}

.btn-sm.btn-outline-danger {
  background: transparent;
  color: #dc3545;
  border: 1px solid #dc3545;
}

.btn-sm.btn-outline-danger:hover {
  background: #dc3545;
  color: white;
}

.btn-sm.btn-outline-danger:hover .btn-icon {
  stroke: white;
}

.btn-sm.btn-outline-secondary {
  background: transparent;
  color: #6c757d;
  border: 1px solid #6c757d;
}

.btn-sm.btn-outline-secondary:hover {
  background: #6c757d;
  color: white;
}

.btn-sm.btn-outline-secondary:hover .btn-icon {
  stroke: white;
}

.btn-sm.btn-success {
  background: #28a745;
  color: white;
  border: 1px solid #28a745;
}

.btn-sm.btn-success:hover {
  background: #218838;
  border-color: #1e7e34;
}

.btn-sm.btn-success .btn-icon {
  stroke: white;
}

.btn-sm.btn-danger {
  background: #dc3545;
  color: white;
  border: 1px solid #dc3545;
}

.btn-sm.btn-danger:hover {
  background: #c82333;
  border-color: #bd2130;
}

.btn-sm.btn-danger .btn-icon {
  stroke: white;
}
.equipment-identity { display: flex; gap: 12px; align-items: center; min-width: 180px; }
.equipment-name { font-weight: 600; color: var(--color-text); text-align: start; background: none; border: 0; padding: 0; }
.equipment-name:hover { text-decoration: underline; }
</style>
