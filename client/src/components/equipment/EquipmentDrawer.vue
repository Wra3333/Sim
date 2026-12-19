<template>
  <Teleport to="body">
    <div 
      class="drawer-overlay" 
      :class="{ 'drawer-overlay-visible': open }"
      @click="close"
    ></div>

    <div class="drawer managed-form-drawer" :class="{ 'drawer-open': open }">
      <div class="drawer-header">
        <h3>
          <IconEdit v-if="currentEquipment" class="header-icon" />
          <IconPlus v-else class="header-icon" />
          {{ currentEquipment ? 'Редактировать оборудование' : 'Добавить оборудование' }}
        </h3>
        <button class="btn-close" @click="close">×</button>
      </div>

      <form class="drawer-form" @submit.prevent="submit">
        <div class="drawer-body">
          <h4 class="form-section-heading">Основная информация</h4>
          <!-- Инвентарные номера -->
          <div class="form-row">
            <div class="form-group">
              <label>Инвентарный номер *</label>
              <input v-model="form.inventory_number" class="form-control" required />
            </div>
            <div class="form-group">
              <label>Инвентарное наименование *</label>
              <input v-model="form.inventory_name" class="form-control" required />
            </div>
          </div>

          <!-- Фото -->
          <div class="form-group">
            <label>Фото</label>
            <label class="photo-drop" @dragover.prevent @drop.prevent="handleFileUpload">
              <span>Выберите или перетащите фото · до 12 файлов по 5 МБ</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp" :disabled="submitting" class="form-control" @change="handleFileUpload" />
            </label>
            <p v-if="photoError" class="field-error" role="alert">{{ photoError }}</p>
            <div v-if="photos.length" class="thumbnails">
              <div v-for="(photo,index) in photos" :key="photo.url" class="photo-frame">
                <img :src="photo.url" :alt="'Фото ' + (index+1)">
                <button type="button" :disabled="submitting" class="btn-delete-photo" :aria-label="'Удалить фото ' + (index+1)" @click="removePhoto(index)">×</button>
                <small>{{ index === 0 ? 'Обложка' : 'Фото ' + (index+1) }}</small>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label>Название *</label>
            <input v-model="form.name" class="form-control" required />
          </div>

          <div class="form-group">
            <label>Описание</label>
            <textarea v-model="form.description" class="form-control" rows="3"></textarea>
          </div>

          <h4 class="form-section-heading">Сведения о закупке</h4>
          <div class="form-row">
            <div class="form-group">
              <label>Год закупки</label>
              <input v-model="form.year_of_release" type="number" class="form-control" />
            </div>
            <div class="form-group">
              <label>Стоимость (₽)</label>
              <input v-model="form.price" type="number" class="form-control" step="0.01" />
            </div>
          </div>

          <div class="form-group">
            <label>Основание закупки</label>
            <input v-model="form.purchase_basis" class="form-control" placeholder="номер договора..." />
          </div>

          <h4 class="form-section-heading">Состояние и учёт</h4>
          <div class="form-row">
            <div class="form-group">
              <label>Состояние</label>
              <select v-model="form.working_status" class="form-control">
                <option value="Исправен">Исправен</option>
                <option value="Частично неисправен">Частично неисправен</option>
                <option value="Требует ремонта">Требует ремонта</option>
                <option value="В ремонте">В ремонте</option>
              </select>
            </div>
            <div class="form-group">
              <label>Статус списания</label>
              <select v-model="form.write_off_status" class="form-control">
                <option value="На балансе">На балансе</option>
                <option value="На списание">На списание</option>
                <option value="Списан">Списан</option>
              </select>
            </div>
          </div>

          <!-- Теги -->
          <div class="form-group">
            <label>Теги</label>
            <TagManager 
              v-model="form.tags" 
              :all-tags="allTags"
              placeholder="Введите тег и нажмите Enter..."
            />
          </div>

          <!-- Аккордеон доп. полей -->
          <div class="form-group accordion">
            <button type="button" class="accordion-header" @click="isAccordionOpen = !isAccordionOpen">
              <span class="accordion-title">Дополнительные поля</span>
              <span class="accordion-icon">{{ isAccordionOpen ? '−' : '+' }}</span>
            </button>
            <div v-if="isAccordionOpen" class="accordion-content">
              <div class="form-group">
                <label>Оригинальное название</label>
                <input v-model="form.original_name" class="form-control" placeholder="Например: PAT BASIC" />
              </div>
              <div class="form-group">
                <label>Производитель</label>
                <input v-model="form.manufacturer" class="form-control" placeholder="Например: Siemens" />
              </div>
              <div class="form-group">
                <label>Страна</label>
                <input v-model="form.country" class="form-control" placeholder="Например: Япония" />
              </div>
              <div class="form-group">
                <label>Класс реалистичности</label>
                <input v-model="form.realism_class" class="form-control" placeholder="Например: I, II, III..." />
              </div>
            </div>
          </div>

          <!-- Файлы -->
          <div class="form-group">
            <label>Дополнительные файлы</label>
            <FilesManager
              v-if="equipmentId"
              :equipment-id="equipmentId"
              :files="form.additional_files || []"
              @update:files="updateFiles"
            />
            <div v-else class="alert-info">
              Сохраните оборудование, чтобы загружать файлы
            </div>
          </div>

          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline-secondary" @click="close">Отмена</button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              <IconSave v-if="!submitting" class="btn-icon" />
              <IconLoading v-else class="btn-icon spin" />
              {{ submitting ? 'Сохранение...' : 'Сохранить' }}
            </button>
          </div>
        </form>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, computed, onBeforeUnmount } from 'vue';
import { useEquipmentStore } from '../../stores';
import { equipmentApi } from '../../api';
import { getPhotoUrl } from '../../config';
import { useToastStore } from '../../stores/toastStore';
import TagManager from './TagManager.vue';
import FilesManager from './FilesManager.vue';
import {
  IconEdit,
  IconPlus,
  IconSave,
  IconLoading
} from '../icons';

const props = defineProps({
  allTags: { type: Array, default: () => [] },
  open: { type: Boolean, default: false },
  equipment: { type: Object, default: null }
});
const emit = defineEmits(['close', 'save', 'update:equipment']);

const store = useEquipmentStore();
const toast = useToastStore();


const submitting = ref(false);

const currentEquipment = ref(null);

const form = ref({
  inventory_number: '',
  inventory_name: '',
  name: '',
  photo: '',
  year_of_release: '',
  description: '',
  purchase_basis: '',
  working_status: 'Исправен',
  write_off_status: 'На балансе',
  price: '',
  country: '',
  manufacturer: '',
  original_name: '',
  realism_class: '',
  tags: [],
  additional_files: []
});

const isAccordionOpen = ref(false);
const photos = ref([]);
const photoError = ref('');
const equipmentId = computed(() => currentEquipment.value?.id || null);
function removePhoto(i) {
  const [item] = photos.value.splice(i,1)
  if (item.file) URL.revokeObjectURL(item.url)
}
function clearPhotos() {
  while (photos.value.length) removePhoto(0)
  photoError.value = ''
}

const toggleBodyScroll = (disable) => {
  if (disable) {
    document.documentElement.style.overflow = 'hidden';
  } else {
    document.documentElement.style.overflow = '';
  }
};

const resetForm = () => {
  form.value = {
    inventory_number: '',
    inventory_name: '',
    name: '',
    photo: '',
    year_of_release: '',
    description: '',
    purchase_basis: '',
    working_status: 'Исправен',
    write_off_status: 'На балансе',
    price: '',
    country: '',
    manufacturer: '',
    original_name: '',
    realism_class: '',
    tags: [],
    additional_files: []
  };
  clearPhotos();
  isAccordionOpen.value = false;
};

const fillForm = (val) => {
  form.value = {
    ...val,
    tags: val.tags || [],
    additional_files: val.additional_files || []
  };
  clearPhotos();
  photos.value = [val.photo,...(val.extra_photos || [])].filter(Boolean).map(name => ({name,url:getPhotoUrl(name)}))
};

const updateFiles = (files) => {
  form.value.additional_files = files;
};

const handleFileUpload = event => {
  if (submitting.value) return
  const files = Array.from(event.dataTransfer?.files || event.target.files || [])
  if (!event.dataTransfer) event.target.value = ''
  photoError.value = ''
  if (files.length + photos.value.length > 12) return photoError.value = 'Максимум 12 фотографий'
  if (files.some(f=>!['image/jpeg','image/png','image/gif','image/webp'].includes(f.type) || f.size > 5*1024*1024))
    return photoError.value = 'Выберите JPEG, PNG, GIF или WebP до 5 МБ на файл'
  photos.value.push(...files.map(file=>({file,url:URL.createObjectURL(file)})))
};

const close = () => {

  toggleBodyScroll(false);
  emit('close');
};

const submit = async () => {
  if (submitting.value) return;

  try {
    submitting.value = true;

    const data = { ...form.value };
    delete data.photo;
    delete data.extra_photos;

    const nullableFields = ['price', 'country', 'manufacturer', 'original_name', 'realism_class', 'year_of_release'];
    nullableFields.forEach(key => {
      if (!data[key] || data[key] === '') data[key] = null;
    });

    if (!data.tags || data.tags.length === 0) data.tags = [];
    if (!data.additional_files || data.additional_files.length === 0) data.additional_files = [];

    let equipmentId = currentEquipment.value?.id || form.value.id;

    if (equipmentId) {
      await store.update(equipmentId, data);

    } else {
      const newEquipment = await store.create(data);
      equipmentId = newEquipment.id;
      form.value.id = equipmentId;

    }

    const kept = photos.value.filter(p=>!p.file).map(p=>p.name)
    const added = photos.value.filter(p=>p.file)
    const before = [form.value.photo,...(form.value.extra_photos || [])].filter(Boolean)
    if (added.length || kept.length !== before.length) {
      const formData = new FormData()
      formData.append('keep', JSON.stringify(kept))
      added.forEach(p=>formData.append('photo',p.file))
      try {
        await equipmentApi.uploadPhoto(equipmentId,formData)
      } catch (err) {
        photoError.value = 'Данные сохранены, фото не обновлены. ' + (err.response?.data?.error || 'Повторите сохранение.')
        toast.error(photoError.value)
        return
      }
    }
    toast.success('Оборудование сохранено')
    store.lastFetched = null;
    emit('save');
  } catch (error) {
    console.error('Ошибка сохранения:', error);
    toast.error(error?.response?.data?.message || "Ошибка сохранения");
  } finally {
    submitting.value = false;
  }
};

watch(() => props.open, (val) => {
  toggleBodyScroll(val);

  if (!val) return clearPhotos();

  currentEquipment.value = props.equipment ?? null;

  if (currentEquipment.value) {
    fillForm(currentEquipment.value);
  } else {
    resetForm();
  }
}, { immediate: false });
defineExpose({ requestClose: close });

onBeforeUnmount(() => {
  clearPhotos();
  toggleBodyScroll(false);
});
</script>

<style scoped>
.drawer-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  z-index: 9998;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.35s ease;
}

.drawer-overlay-visible {
  opacity: 1;
  pointer-events: auto;
}

.drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: 620px;
  height: 100vh;
  height: 100dvh;
  max-width: 100%;
  background: white;
  z-index: 9999;
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
  transform: translateX(100%);
  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  flex-direction: column;
  will-change: transform;
}

.drawer-open {
  transform: translateX(0);
}

.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #e9ecef;
  flex-shrink: 0;
  background: white;
}

.drawer-header h3 {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
  color: #212529;
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-header h3 .header-icon {
  width: 20px;
  height: 20px;
  stroke: #212529;
}

.btn-close {
  background: none;
  border: none;
  font-size: 28px;
  cursor: pointer;
  color: #6c757d;
  padding: 0 8px;
  line-height: 1;
  transition: color 0.2s;
}

.btn-close:hover {
  color: #212529;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.drawer-body::-webkit-scrollbar {
  width: 6px;
}

.drawer-body::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.drawer-body::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.drawer-body::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: #495057;
  margin-bottom: 4px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-control {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 14px;
  box-sizing: border-box;
  background: #fff;
  color: #212529;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.form-control:focus {
  border-color: var(--color-primary-ring);
  outline: 0;
  box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-rgb), 0.25);
}

textarea.form-control {
  resize: vertical;
  min-height: 60px;
  font-family: inherit;
}

.thumbnails {display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px;margin-top:10px}
.photo-frame {position:relative;text-align:center}
.photo-frame img {width:100%;height:90px;object-fit:contain;background:#f6f8fa;border-radius:8px}
.btn-delete-photo {
  position: absolute;
  padding:0;
  top: 5px;
  right: 5px;
  box-shadow:0 0 0 2px white;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-delete-photo:hover {
  background: #c82333;
}

.accordion {
  margin-top: 20px;
}

.accordion-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 10px 16px;
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: #495057;
  transition: all 0.2s;
}

.accordion-header:hover {
  background: #e9ecef;
}

.accordion-content {
  margin-top: 12px;
  padding: 16px;
  border: 1px solid #e9ecef;
  border-radius: 6px;
}

.alert-info {
  padding: 10px 14px;
  background: var(--color-primary-light);
  border-radius: 6px;
  color: var(--color-primary-dark);
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #e9ecef;
  position: sticky;
  bottom: 0;
  background: white;
  padding-bottom: 4px;
}

.btn {
  padding: 8px 24px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn .btn-icon {
  width: 16px;
  height: 16px;
  stroke: currentColor;
}

.btn .btn-icon.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.btn-primary {
  background: var(--color-primary);
  color: white;
}

.btn-primary:hover {
  background: var(--color-primary-dark);
}

.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.btn-outline-secondary {
  background: transparent;
  color: #6c757d;
  border: 1px solid #ced4da;
}

.btn-outline-secondary:hover {
  background: #e9ecef;
}

@media (max-width: 768px) {
  .drawer {
    width: 90%;
  }

  .drawer-header {
    padding: 16px 20px;
  }

  .drawer-body {
    padding: 16px 20px;
  }

  .form-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .drawer {
    width: 100%;
  }

  .drawer-header h3 {
    font-size: 17px;
  }

  .form-actions {
    flex-direction: column;
  }

  .form-actions .btn {
    width: 100%;
    justify-content: center;
  }
}

.photo-drop { display: grid; gap: 8px; padding: 12px; border: 1px dashed var(--color-outline); border-radius: 8px; }
.field-error { color: var(--color-danger); font-size: 12px; margin: 6px 0 0; }
</style>