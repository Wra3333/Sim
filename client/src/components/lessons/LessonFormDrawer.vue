<template>
  <Teleport to="body">
    <div 
      class="drawer-overlay" 
      :class="{ 'drawer-overlay-visible': visible }"
      @click="close"
    ></div>

    <div 
      class="drawer managed-form-drawer"
      :class="{ 'drawer-open': visible }"
    >
      <div class="drawer-header">
        <h3>
          <IconEdit v-if="currentLesson" class="header-icon" />
          <IconPlus v-else class="header-icon" />
          {{
            currentLesson ? 'Редактировать занятие'
            : props.duplicateSource ? 'Создать копию занятия'
            : 'Создать занятие'
          }}
        </h3>
        <button class="btn-close" @click="close">×</button>
      </div>

      <form class="drawer-form" @submit.prevent="submit">
        <div class="drawer-body">
          <!-- Название -->
          <div class="form-group">
            <label>
              <IconFileText class="label-icon" />
              Название занятия *
            </label>
            <input v-model="form.title" type="text" class="form-control" placeholder="Например: Практическое занятие по СЛР" required />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>
                <IconUser class="label-icon" />
                Преподаватель 
              </label>
              <input id="lesson-teacher" v-model="form.teacher" type="text" class="form-control" placeholder="Иванов И.И." list="lesson-teacher-options" />
              <datalist id="lesson-teacher-options">
                <option v-for="teacher in teacherOptions" :key="teacher" :value="teacher" />
              </datalist>
            </div>
            <div class="form-group">
              <label>
                <IconCalendar class="label-icon" />
                Дата *
              </label>
              <input v-model="form.date" type="date" class="form-control" required />
            </div>
          </div>
          <div class="form-group">
            <label>
              <IconTemplates class="label-icon" />
              Использовать шаблон
            </label>
            <div class="template-select-wrapper">
              <div class="template-picker" @focusout="!$event.currentTarget.contains($event.relatedTarget) && (pickerOpen = false)" @keydown.esc.stop="pickerOpen = false">
                <input class="form-control" type="search" v-model="templateSearch" placeholder="Поиск по названию или дисциплине"
                  @focus="pickerOpen = true" @click="pickerOpen = true" @input="pickerOpen = true"
                  @keydown.enter.stop.prevent="matches.length && chooseTemplate(matches[0])" />
                <div v-if="pickerOpen" class="template-options">
                  <button type="button" v-for="t in matches" :key="t.id" @click="chooseTemplate(t)">{{ t.title }}<small>{{ t.discipline }}</small></button>
                  <span v-if="!matches.length">Шаблоны не найдены</span>
                </div>
              </div>
              <button v-if="form.template_id" type="button" class="btn btn-sm btn-outline-danger" @click="clearTemplate">
                <IconTrash class="btn-icon" />
                Убрать
              </button>
            </div>
            <small class="d-block mt-1 text-muted" v-if="form.template_id">Выбран: {{ activeTemplates.find(t => t.id === form.template_id)?.title || ('№' + form.template_id) }}</small>
          </div>

          <div class="form-group">
            <label>
              <IconEquipment class="label-icon" />
              Оборудование
            </label>
            
            <EquipmentSelect tag-filter
              v-model="equipmentList"
              :equipment-options="allEquipment"
              placeholder="Выберите оборудование..."
            />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>
                <IconClock class="label-icon" />
                Время начала *
              </label>
              <input v-model="form.start_time" type="time" class="form-control" required />
            </div>
            <div class="form-group">
              <label>
                <IconClock class="label-icon" />
                Время окончания *
              </label>
              <input v-model="form.end_time" type="time" class="form-control" required />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>
                <IconUsers class="label-icon" />
                Группа
              </label>
              <input 
                v-model="form.group" 
                type="text" 
                class="form-control" 
                placeholder="Например: ФИ-21" 
                list="groupsList"
              />
              <datalist id="groupsList">
                <option v-for="group in availableGroups" :key="group" :value="group" />
              </datalist>
            </div>
            <div class="form-group">
              <label>
                <IconUsers class="label-icon" />
                Кол-во студентов
              </label>
              <input 
                v-model.number="form.students_count" 
                type="number" 
                class="form-control" 
                min="0"
              />
            </div>
          </div>

          <div class="form-group">
            <label>
              <IconUser class="label-icon" />
              Уровень образования
            </label>
            <select v-model="form.participant_type" class="form-control">
              <option value="">Не указан</option>
              <option
                v-for="level in EDUCATION_LEVELS"
                :key="level.value"
                :value="level.value"
              >
                {{ level.label }}
              </option>
            </select>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>
                <IconTemplates class="label-icon" />
                Факультет
              </label>
              <AutocompleteInput
                v-model="form.faculty"
                :options="FACULTIES"
                placeholder="Начните вводить..."
              />
            </div>
            <div class="form-group">
              <label>
                <IconFileText class="label-icon" />
                Специальность
              </label>
              <AutocompleteInput
                v-model="form.specialty"
                :options="availableSpecialties"
                :placeholder="form.participant_type ? 'Выберите или введите своё' : 'Сначала выберите уровень'"
              />
            </div>
          </div>

          <div class="form-row" v-if="showCourseField">
            <div class="form-group">
              <label>
                <IconCalendar class="label-icon" />
                Курс
              </label>
              <select v-model.number="form.course" class="form-control">
                <option value="">— Не указан —</option>
                <option v-for="c in availableCourses" :key="c" :value="c">
                  {{ c }} курс
                </option>
              </select>
            </div>
            <div class="form-group"></div>
          </div>
          
          <div class="form-group">
            <label>
              <IconAlert class="label-icon" />
              Статус
            </label>
            <select v-model="form.status" class="form-control">
              <option value="Запланировано">Запланировано</option>
              <option value="Проведено">Проведено</option>
              <option value="Отменено">Отменено</option>
            </select>
            <small v-if="form.status === 'Проведено' && equipmentList.length > 0" style="color: #0d6efd; display: block; margin-top: 4px;">
              <IconCheck class="info-icon" />
              Будет создана запись в учете времени
            </small>
          </div>

          <div class="form-group">
            <label>
              <IconFileText class="label-icon" />
              Примечания
            </label>
            <textarea v-model="form.notes" class="form-control" rows="2" placeholder="Дополнительная информация..."></textarea>
          </div>



          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline-secondary" @click="close">
              <IconClose class="btn-icon" />
              Отмена
            </button>
            <button type="submit" class="btn btn-primary" :disabled="loading">
              <IconSave v-if="!loading" class="btn-icon" />
              <IconLoading v-else class="btn-icon spin" />
              {{ loading ? 'Сохранение...' : 'Сохранить' }}
            </button>
          </div>
        </form>
    </div>
  </Teleport>
</template>

<script setup>
import { lessonTeacherOptions } from '../../composables/lessonTeachers';
import { ref, watch, onMounted, computed, onBeforeUnmount } from 'vue';
import { useEquipmentStore, useTemplatesStore } from '../../stores';
import { useToastStore } from '../../stores/toastStore';
import { useFormatters } from '../../composables/useFormatters';
import EquipmentSelect from '../../components/EquipmentSelect.vue';
import AutocompleteInput from '../../components/AutocompleteInput.vue';
import { lessonsApi } from '../../api';
import {
  EDUCATION_LEVELS,
  FACULTIES,
  getSpecialtiesForLevel,
  getCoursesForLevel,
  hasCourses
} from '../../constants/education';
import {
  IconEdit,
  IconPlus,
  IconFileText,
  IconUsers,
  IconUser,
  IconCalendar,
  IconClock,
  IconTemplates,
  IconTrash,
  IconAlert,
  IconCheck,
  IconEquipment,
  IconClose,
  IconSave,
  IconLoading
} from '../icons';

const props = defineProps({
  lessons: { type: Array, default: () => [] },
  equipmentOptions: Array,
  templateOptions: Array,
  visible: { type: Boolean, default: false },
  lesson: { type: Object, default: null },
  // ← ДОБАВЛЕНО: источник для дублирования (без id)
  duplicateSource: { type: Object, default: null }
});

const emit = defineEmits(['close', 'save']);

const equipmentStore = useEquipmentStore();
const teacherOptions = computed(() => lessonTeacherOptions(props.lessons));
const templatesStore = useTemplatesStore();
const toast = useToastStore();

const { formatDate } = useFormatters();

const loading = ref(false);
const equipmentList = ref([]);

// Режим редактирования — только если у lesson есть id
const currentLesson = ref(null);

const availableGroups = ref([
  'ФИ-21', 'ФИ-22', 'ФИ-23',
  'ЛД-31', 'ЛД-32',
  'ПЕД-41', 'ПЕД-42',
  'СТОМ-51'
]);

const form = ref({
  title: '',
  group: '',
  teacher: '',
  students_count: 0,
  date: '',
  start_time: '',
  end_time: '',
  template_id: null,
  status: 'Запланировано',
  notes: '',
  participant_type: '',
  faculty: '',
  specialty: '',
  course: ''
});

const activeTemplates = computed(() => {
  return (props.templateOptions ?? templatesStore.items).filter(t => t.is_active === true);
});

const allEquipment = computed(() => {
  return props.equipmentOptions ?? equipmentStore.allEquipment;
});

const availableSpecialties = computed(() =>
  getSpecialtiesForLevel(form.value.participant_type)
);

const availableCourses = computed(() =>
  getCoursesForLevel(form.value.participant_type)
);

const showCourseField = computed(() =>
  hasCourses(form.value.participant_type)
);

watch(() => form.value.participant_type, (newLevel, oldLevel) => {
  if (newLevel !== oldLevel) {
    form.value.specialty = '';
    form.value.course = '';
  }
});

const toggleBodyScroll = (disable) => {
  if (disable) {
    document.documentElement.style.overflow = 'hidden';
  } else {
    document.documentElement.style.overflow = '';
  }
};

const resetForm = () => {
  const today = new Date().toISOString().split('T')[0];
  form.value = {
    title: '',
    group: '',
    teacher: '',
    students_count: 0,
    date: today,
    start_time: '09:00',
    end_time: '11:00',
    template_id: null,
    status: 'Запланировано',
    notes: '',
    participant_type: '',
    faculty: '',
    specialty: '',
    course: ''
  };
  equipmentList.value = [];
};

const fillForm = (val) => {
  form.value = {
    title: val.title || '',
    group: val.group || '',
    teacher: val.teacher || '',
    students_count: val.students_count || 0,
    date: val.date || '',
    start_time: val.start_time || '',
    end_time: val.end_time || '',
    template_id: val.template_id || null,
    status: val.status || 'Запланировано',
    notes: val.notes || '',
    participant_type: val.participant_type || '',
    faculty: val.faculty || '',
    specialty: val.specialty || '',
    course: val.course || ''
  };

  if (val.equipment_list && Array.isArray(val.equipment_list)) {
    equipmentList.value = val.equipment_list.map(item => item.equipment_id);
  } else {
    equipmentList.value = [];
  }
};

const templateSearch = ref('');
const pickerOpen = ref(false);
const matches = computed(() => activeTemplates.value.filter(t =>
  [t.title,t.discipline,t.category].join(' ').toLowerCase().includes(templateSearch.value.trim().toLowerCase())));
watch(() => props.visible, () => { templateSearch.value = ''; pickerOpen.value = false; });
function chooseTemplate(t) {
  form.value.template_id = t.id;
  templateSearch.value = '';
  pickerOpen.value = false;
  loadTemplateEquipment();
}
const loadTemplateEquipment = () => {
  if (form.value.template_id) {
    const template = (props.templateOptions ?? templatesStore.items).find(item => String(item.id) === String(form.value.template_id));
    if (template) {
      if (!currentLesson.value) {
        form.value.title = template.title || '';
      }

      if (template?.equipment_list) {
        let equipList = template.equipment_list;
        if (typeof equipList === 'string') {
          try { equipList = JSON.parse(equipList); } catch { equipList = []; }
        }
        equipmentList.value = equipList.map(item => item.equipment_id);
      }
    }
  } else {
    equipmentList.value = [];
  }
};

const clearTemplate = () => {
  form.value.template_id = null;
  equipmentList.value = [];
  if (!currentLesson.value) {
    form.value.title = '';
  }
};

const close = () => {

  toggleBodyScroll(false);
  emit('close');
};

const submit = async () => {
  if (!form.value.title.trim()) {
    toast.warning('Введите название занятия');
    return;
  }
  if (!form.value.date) {
    toast.warning('Выберите дату');
    return;
  }
  if (!form.value.start_time) {
    toast.warning('Выберите время начала');
    return;
  }
  if (!form.value.end_time) {
    toast.warning('Выберите время окончания');
    return;
  }

  const invalidEquipment = [];
  for (const id of equipmentList.value) {
    const eq = (props.equipmentOptions ?? equipmentStore.allEquipment).find(item => item.id === Number(id));
    if (eq && (
      eq.working_status === 'Требует ремонта' ||
      eq.working_status === 'В ремонте' ||
      eq.working_status === 'Списан' ||
      eq.write_off_status === 'На списание' ||
      eq.write_off_status === 'Списан'
    )) {
      invalidEquipment.push(`${eq.name} (статус: ${eq.working_status}, списание: ${eq.write_off_status})`);
    }
  }

  if (invalidEquipment.length > 0) {
    toast.error(`Оборудование не может быть использовано: ${invalidEquipment.join(', ')}`);
    return;
  }

  try {
    loading.value = true;

    const equipmentWithQuantity = equipmentList.value.map(id => ({
      equipment_id: id,
      quantity: 1
    }));

    // ← ВАЖНО: id НЕ включаем в payload
    const data = {
      title: form.value.title,
      group: form.value.group || '',
      teacher: form.value.teacher,
      students_count: Number(form.value.students_count) || 0,
      date: form.value.date,
      start_time: form.value.start_time,
      end_time: form.value.end_time,
      status: form.value.status,
      notes: form.value.notes || '',
      equipment_list: equipmentWithQuantity,
      template_id: form.value.template_id,
      participant_type: form.value.participant_type || '',
      faculty: form.value.faculty || '',
      specialty: form.value.specialty || '',
      course: form.value.course || null
    };

    if (currentLesson.value) {
      // Редактирование — currentLesson.value.id гарантированно есть
      await lessonsApi.update(currentLesson.value.id, data);
      toast.success('Занятие обновлено');
    } else {
      // Создание или дублирование — POST без id
      await lessonsApi.create(data);
      if (data.status === 'Проведено' && data.equipment_list.length > 0) {
        toast.success('Занятие создано! Записи в учете времени добавлены автоматически.');
      } else {
        toast.success('Занятие создано');
      }
    }

    emit('save');
  } catch (error) {
    console.error('Ошибка сохранения:', error);
    toast.error(error?.response?.data?.message || 'Ошибка сохранения');
  } finally {
    loading.value = false;
  }
};

watch(() => props.visible, (val) => {
  toggleBodyScroll(val);

  if (!val) return;

  // Приоритет: сначала lesson (реальное редактирование), потом duplicateSource
  currentLesson.value = props.lesson ?? null;

  if (currentLesson.value) {
    // Режим редактирования — есть id
    fillForm(currentLesson.value);
  } else if (props.duplicateSource) {
    // Режим дублирования — заполняем форму из копии, currentLesson остаётся null
    fillForm(props.duplicateSource);
  } else {
    // Режим создания
    resetForm();
  }
}, { immediate: false });
defineExpose({ requestClose: close });

const handleKeydown = (e) => {
  if (e.key === 'Escape' && props.visible) {
    close();
  }
};

watch(() => props.visible, async visible => {
  if (!visible) return;
  await Promise.allSettled([
    props.templateOptions ? null : templatesStore.fetchAll(),
    props.equipmentOptions ? null : equipmentStore.fetchAll()
  ]);
}, { immediate: true });

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);

});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
  toggleBodyScroll(false);
});
</script>

<style scoped>
.template-picker {flex:1;position:relative;min-width:0}
.template-options {position:absolute;inset:100% 0 auto;z-index:50;max-height:220px;overflow:auto;padding:5px;background:white;border:1px solid var(--color-border);border-radius:8px;box-shadow:0 5px 14px #0001}
.template-options button {width:100%;text-align:left;padding:7px;border:0;background:white;overflow-wrap:anywhere}
.template-options button:hover,.template-options button:focus {background:var(--color-primary-light)}
.template-options small {display:block;color:var(--color-text-secondary)}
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
  display: flex;
  align-items: center;
  gap: 6px;
}

.form-group label .label-icon {
  width: 16px;
  height: 16px;
  stroke: #495057;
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

.form-text {
  font-size: 12px;
  color: #6c757d;
  margin-top: 4px;
}

.template-select-wrapper {
  display: flex;
  gap: 8px;
  align-items: center;
}

.template-select-wrapper button { min-height:39px; flex-shrink:0; }
.template-select-wrapper .form-control {
  flex: 1;
}

.info-icon {
  width: 14px;
  height: 14px;
  stroke: var(--color-primary);
  display: inline-block;
  vertical-align: middle;
}

.btn-outline-danger {
  background: transparent;
  color: #dc3545;
  border: 1px solid #dc3545;
  padding: 4px 12px;
  font-size: 13px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.btn-outline-danger:hover {
  background: #dc3545;
  color: white;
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

.btn-sm {
  padding: 4px 10px;
  font-size: 13px;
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

  .template-select-wrapper {
    flex-direction: row;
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
</style>