<template>
  <div class="dashboard">
    <!-- СКЕЛЕТОН -->
    <DashboardSkeleton v-if="loading" />

    <!-- КОНТЕНТ -->
    <template v-else>
      <!-- ========================================== -->
      <!-- TOOLBAR -->
      <!-- ========================================== -->
      <div class="toolbar">
        <div class="toolbar-left">
          <h2>
            <IconDashboard class="title-icon" />
            <span class="title-text">Панель управления</span>
          </h2>
        </div>

        <!-- Кнопка «Обновить» — только desktop -->
        <div v-if="!isMobile" class="toolbar-right">
          <button
            class="btn btn-outline-secondary btn-sm btn-mobile-icon"
            @click="loadData"
            title="Обновить"
          >
            <IconRefresh class="btn-icon" />
            <span class="btn-text">Обновить</span>
          </button>
        </div>
      </div>

      <!-- ========================================== -->
      <!-- СТАТИСТИКА -->
      <!-- ========================================== -->
      <div class="stats-grid">
        <div class="stat-card" @click="goTo('/equipment')">
          <div class="stat-icon"><IconEquipment /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.equipment }}</div>
            <div class="stat-label">Оборудование</div>
            <div class="stat-detail">
              <span class="detail-badge ok">{{ stats.equipmentOk }} исправных</span>
              <span class="detail-badge warn">{{ stats.equipmentWarn }} остальных</span>
            </div>
            <div class="equipment-health">
              <div class="equipment-health-label">
                <span>Общая исправность</span>
                <strong>{{ stats.equipmentHealth.toLocaleString('ru-RU') }}%</strong>
              </div>
              <div class="equipment-health-track" role="progressbar" aria-label="Общая исправность оборудования" :aria-valuenow="stats.equipmentHealth" aria-valuemin="0" aria-valuemax="100">
                <div class="equipment-health-fill" :style="{ width: stats.equipmentHealth + '%' }"></div>
              </div>
            </div>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>

        <div class="stat-card" @click="goTo('/repairs')">
          <div class="stat-icon"><IconRepairs /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.repairsActive }}</div>
            <div class="stat-label">Активные заявки</div>
            <div class="stat-detail">
              <span class="detail-badge resolved">{{ stats.repairsResolved }} устранено</span>
              <span class="detail-badge active">{{ stats.repairs }} всего</span>
            </div>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>

        <div class="stat-card" @click="goTo('/lessons')">
          <div class="stat-icon"><IconLessons /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.lessonsCompleted }}</div>
            <div class="stat-label">Проведено занятий</div>
            <div class="stat-detail">
              <span class="detail-badge planned">{{ stats.lessonsPlanned }} запланировано</span>
              <span class="detail-badge completed">{{ stats.lessonsToday }} сегодня</span>
            </div>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>

        <div class="stat-card" @click="goTo('/templates')">
          <div class="stat-icon"><IconTemplates /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.templatesActive }}</div>
            <div class="stat-label">Активные шаблоны</div>
            <div class="stat-detail">
              <span class="detail-badge used">{{ stats.templateEquipment }} ед. оборудования</span>
              <span class="detail-badge students">{{ stats.templates }} всего</span>
            </div>
          </div>
          <IconChevronRight class="stat-arrow" />
        </div>
      </div>

      <!-- ========================================== -->
      <!-- ДВЕ КОЛОНКИ: ЗАЯВКИ + ЗАНЯТИЯ -->
      <!-- ========================================== -->
      <div class="two-columns">
        <!-- ЛЕВАЯ КОЛОНКА: ЗАЯВКИ -->
        <div class="column">
          <div class="recent">
            <div class="section-header">
              <h3>
                <IconAlert class="h-icon" />
                Активные заявки
              </h3>
              <router-link to="/repairs" class="section-link">
                Все заявки →
              </router-link>
            </div>

            <button v-if="stats.repairsActive > 5" class="btn btn-outline-primary btn-sm" @click="activeRepairsExpanded = !activeRepairsExpanded">{{ activeRepairsExpanded ? 'Свернуть' : 'Показать все (' + stats.repairsActive + ')' }}</button>
            <div v-if="activeRepairs.length === 0" class="empty-state">
              <IconCheck class="empty-icon" />
              <span>Нет активных заявок</span>
            </div>

            <div v-else class="recent-list">
              <div
                v-for="repair in activeRepairs"
                :key="repair.id"
                class="recent-item"
              >
                <span class="badge badge-warning">
                  <IconAlert class="badge-icon" />
                </span>
                <div class="item-content">
                  <span class="item-title">{{ repair.equipment?.name || 'Оборудование' }}</span>
                  <span class="item-desc">{{ repair.nature_of_malfunction?.slice(0, 40) }}...</span>
                  <span class="item-meta">
                    <IconUser class="meta-icon" />
                    {{ repair.detected_by }}
                    <IconCalendar class="meta-icon" />
                    {{ formatDate(repair.created_at) }}
                  </span>
                </div>
                <span class="text-muted">{{ formatTime(repair.created_at) }}</span>
              </div>
            </div>
          </div>

          <div class="recent" style="margin-top: 16px;">
            <div class="section-header">
              <h3>
                <IconCheck class="h-icon" />
                Устранённые заявки
              </h3>
              <router-link to="/repairs" class="section-link">
                Все заявки →
              </router-link>
            </div>

            <button v-if="stats.repairsResolved > 5" class="btn btn-outline-primary btn-sm" @click="resolvedRepairsExpanded = !resolvedRepairsExpanded">{{ resolvedRepairsExpanded ? 'Свернуть' : 'Показать все (' + stats.repairsResolved + ')' }}</button>
            <div v-if="resolvedRepairs.length === 0" class="empty-state">
              <IconList class="empty-icon" />
              <span>Нет устранённых заявок</span>
            </div>

            <div v-else class="recent-list">
              <div
                v-for="repair in resolvedRepairs"
                :key="repair.id"
                class="recent-item"
              >
                <span class="badge badge-success">
                  <IconCheck class="badge-icon" />
                </span>
                <div class="item-content">
                  <span class="item-title">{{ repair.equipment?.name || 'Оборудование' }}</span>
                  <span class="item-desc">{{ repair.nature_of_malfunction?.slice(0, 40) }}...</span>
                  <span class="item-meta">
                    <IconUser class="meta-icon" />
                    {{ repair.resolved_by || '—' }}
                    <IconCalendar class="meta-icon" />
                    {{ formatDate(repair.resolution_date) }}
                  </span>
                </div>
                <span class="text-muted">{{ formatTime(repair.resolution_date) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ПРАВАЯ КОЛОНКА: ЗАНЯТИЯ -->
        <div class="column">
          <div class="recent">
            <div class="section-header">
              <h3>
                <IconLessons class="h-icon" />
                Ближайшие занятия
              </h3>
              <router-link to="/lessons" class="section-link">
                Все занятия →
              </router-link>
            </div>

            <div v-if="upcomingLessons.length === 0" class="empty-state">
              <IconList class="empty-icon" />
              <span>Нет запланированных занятий</span>
            </div>

            <template v-else>
              <div class="recent-list upcoming-scroll" tabindex="0" role="region" aria-label="Список ближайших занятий">
              <div
                v-for="lesson in upcomingLessons"
                :key="lesson.id"
                class="recent-item quick-lesson"
              >
                <span class="badge badge-lesson" :class="isOverdue(lesson) ? 'badge-warning' : getStatusClass(lesson.status)">
                  {{ isOverdue(lesson) ? 'Просрочено' : lesson.status }}
                </span>
                <div class="item-content">
                  <span class="item-title">{{ lesson.title }}</span>
                  <span class="item-desc">
                    <IconUser class="meta-icon" />
                    {{ lesson.teacher }};
                    {{ lesson.group }}
                  </span>
                  <span class="item-meta">
                    <IconCalendar class="meta-icon" />
                    {{ formatDate(lesson.date) }}
                    <IconClock class="meta-icon" />
                    {{ String(lesson.start_time || '').slice(0, 5) }}–{{ String(lesson.end_time || '').slice(0, 5) }}
                    <span v-if="lesson.equipment_list?.length" class="equipment-count">
                      <IconEquipment class="meta-icon" />
                      {{ lesson.equipment_list.length }} ед.
                    </span>
                  </span>
                </div>
                <div v-if="canManageLessons" class="quick-actions">
                    <button type="button" class="btn quick-complete" :disabled="busyLesson !== null" @click.stop="changeLesson(lesson, true)"><IconCheck class="quick-icon" /> Провести</button>
                    <button type="button" class="btn quick-cancel" :disabled="busyLesson !== null" @click.stop="changeLesson(lesson, false)"><svg class="quick-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg> Отменить</button>
                </div>
              </div>
              </div>
              <div class="upcoming-footer">
                <span>Всего запланировано: {{ upcomingLessons.length }}</span>
              </div>
            </template>
          </div>
        </div>
      </div>
    </template>
    <ConfirmModal v-model:visible="show" :title="config.title" :message="config.message"
      :confirm-text="config.confirmText" :cancel-text="config.cancelText"
      :confirm-variant="config.confirmVariant" @confirm="onConfirm" @cancel="onCancel" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useAuthStore } from '../stores/auth.store';
import { useConfirm } from '../composables/useConfirm';
import ConfirmModal from '../components/ConfirmModal.vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useEquipmentStore, useRepairsStore, useLessonsStore, useTemplatesStore } from '../stores';
import { useFormatters } from '../composables/useFormatters';
import { useStatusClasses } from '../composables/useStatusClasses';
import { useToastStore } from '../stores/toastStore';
import DashboardSkeleton from '../components/dashboard/DashboardSkeleton.vue';
import {
  IconEquipment,
  IconRepairs,
  IconLessons,
  IconTemplates,
  IconClock,
  IconAlert,
  IconCheck,
  IconList,
  IconChevronRight,
  IconUser,
  IconCalendar,
  IconDashboard,
  IconRefresh
} from '../components/icons';

// ============================================
// ROUTER
// ============================================
const router = useRouter();

const goTo = (path) => {
  router.push(path);
};

// ============================================
// STORE
// ============================================
const equipmentStore = useEquipmentStore();
const repairsStore = useRepairsStore();
const lessonsStore = useLessonsStore();
const templatesStore = useTemplatesStore();
const toast = useToastStore();

const { allEquipment: equipmentItems } = storeToRefs(equipmentStore);
const { items: repairsItems } = storeToRefs(repairsStore);
const { items: lessonsItems } = storeToRefs(lessonsStore);
const { items: templatesItems } = storeToRefs(templatesStore);

// ============================================
// КОМПОЗАБЛЫ
// ============================================
const { formatDate, formatTime } = useFormatters();
const { getStatusClass } = useStatusClasses();

// ============================================
// СОСТОЯНИЕ
// ============================================
const loading = ref(true);

// ============================================
// MOBILE (≤ 1275px)
// ============================================
const isMobile = ref(false);
let mediaQuery = null;

const updateIsMobile = (e) => { isMobile.value = e.matches; };

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(max-width: 1275px)');
    isMobile.value = mediaQuery.matches;
    mediaQuery.addEventListener('change', updateIsMobile);
  }
});

onBeforeUnmount(() => {
  if (mediaQuery) mediaQuery.removeEventListener('change', updateIsMobile);
});

// ============================================
// СТАТИСТИКА
// ============================================
const stats = computed(() => {
  // Весь справочник, включая архив. Исправные списанные устройства не считаем исправными.
  const equipment = equipmentItems.value || [];
  const equipmentOk = equipment.filter(e => e.working_status === 'Исправен' && e.write_off_status !== 'Списан').length;
  const equipmentWarn = equipment.length - equipmentOk;
  const equipmentHealth = equipment.length ? Math.round(equipmentOk / equipment.length * 1000) / 10 : 0;
  const repairs = repairsItems.value || [];
  const lessons = lessonsItems.value || [];
  const templates = templatesItems.value || [];
  const activeTemplates = templates.filter(t => t.is_active === true);
  const localDate = new Date(now.value);
  const today = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`;

  return {
    equipment: equipment.length,
    equipmentOk,
    equipmentWarn,
    equipmentHealth,

    repairs: repairs.length,
    repairsResolved: repairs.filter(r => r.is_resolved).length,
    repairsActive: repairs.filter(r => !r.is_resolved).length,

    lessons: lessons.length,
    lessonsPlanned: lessons.filter(l => l.status === 'Запланировано').length,
    lessonsCompleted: lessons.filter(l => l.status === 'Проведено').length,
    lessonsCancelled: lessons.filter(l => l.status === 'Отменено').length,

    lessonsToday: lessons.filter(l => String(l.date || '').slice(0, 10) === today && l.status !== 'Отменено').length,
    templates: templates.length,
    templatesActive: activeTemplates.length,
    templateEquipment: new Set(activeTemplates.flatMap(t => Array.isArray(t.equipment_list) ? t.equipment_list : [])
      .filter(e => e?.equipment_id != null).map(e => String(e.equipment_id))).size
  };
});

const activeRepairsExpanded = ref(false);
const activeRepairs = computed(() =>
  repairsItems.value
    .filter(r => !r.is_resolved)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, activeRepairsExpanded.value ? undefined : 5)
);

const resolvedRepairsExpanded = ref(false);
const resolvedRepairs = computed(() =>
  repairsItems.value
    .filter(r => r.is_resolved)
    .sort((a, b) => new Date(b.resolution_date) - new Date(a.resolution_date))
    .slice(0, resolvedRepairsExpanded.value ? undefined : 5)
);

const authStore = useAuthStore();
const canManageLessons = computed(() => authStore.hasRole('admin', 'methodist', 'lab_assistant'));
const { show, config, confirm, onConfirm, onCancel } = useConfirm();
const busyLesson = ref(null);
const now = ref(Date.now());
let clockTimer;
onMounted(() => { clockTimer = setInterval(() => { now.value = Date.now(); }, 30000); });
onBeforeUnmount(() => clearInterval(clockTimer));

const lessonTime = (lesson, field = 'start_time') => {
  const date = String(lesson.date || '').slice(0, 10);
  const time = String(lesson[field] || '00:00').slice(0, 8);
  const timestamp = new Date(`${date}T${time}`).getTime();
  return Number.isFinite(timestamp) ? timestamp : Infinity;
};
const isOverdue = lesson => lessonTime(lesson, 'end_time') < now.value;
const upcomingLessons = computed(() => lessonsItems.value
  .filter(l => l.status === 'Запланировано')
  .sort((a, b) => {
    const overdueA = isOverdue(a), overdueB = isOverdue(b);
    if (overdueA !== overdueB) return overdueA ? -1 : 1;
    // Просроченные: ближайшие к текущему времени; будущие: по возрастанию.
    return overdueA ? lessonTime(b) - lessonTime(a) : lessonTime(a) - lessonTime(b);
  })
  );

const changeLesson = async (lesson, complete) => {
  if (!canManageLessons.value || busyLesson.value !== null || lesson.status !== 'Запланировано') return;
  busyLesson.value = lesson.id;
  try {
    const confirmed = await confirm({
      title: complete ? 'Провести занятие?' : 'Отменить занятие?',
      message: complete ? `Подтвердите, что занятие «${lesson.title}» фактически проведено.` : `Отменить занятие «${lesson.title}»? Оно останется в журнале.`,
      confirmText: complete ? 'Да, провести' : 'Да, отменить',
      confirmVariant: complete ? 'success' : 'danger'
    });
    if (!confirmed) return;
    await lessonsStore.fetchAll();
    const current = lessonsItems.value.find(l => String(l.id) === String(lesson.id));
    if (!current || current.status !== 'Запланировано') {
      toast.warning('Статус занятия уже изменился.');
      return;
    }
    if (complete) await lessonsStore.complete(lesson.id);
    else await lessonsStore.update(lesson.id, { status: 'Отменено' });
    toast.success(complete ? 'Занятие проведено' : 'Занятие отменено');
    await loadData();
  } catch (error) {
    toast.error(error?.response?.data?.message || 'Не удалось выполнить действие');
    try { await loadData(); } catch { /* Ошибка загрузки обработана в loadData */ }
  } finally { busyLesson.value = null; }
};


// ============================================
// ЗАГРУЗКА
// ============================================
const loadData = async () => {
  loading.value = true;
  try {
    await Promise.all([
      equipmentStore.fetchAll(),
      repairsStore.fetchAll(),
      lessonsStore.fetchAll(),
      templatesStore.fetchAll()
    ]);
  } catch (error) {
    console.error('Error loading dashboard:', error);
    toast.error(error?.response?.data?.message || 'Ошибка загрузки данных');
  } finally {
    loading.value = false;
  }
};

onMounted(loadData);
</script>

<style scoped>
.dashboard { padding: 0; }

/* ==========================================
   TOOLBAR
   ========================================== */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}

.toolbar-left h2 {
  font-size: 24px;
  font-weight: 600;
  margin: 0;
  color: #212529;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.toolbar-left h2 .title-icon {
  width: 24px;
  height: 24px;
  stroke: #212529;
  flex-shrink: 0;
}

.toolbar-left h2 .title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolbar-right {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

/* ==========================================
   КНОПКИ
   ========================================== */
.btn {
  padding: 6px 16px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-size: 14px;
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

.btn-outline-secondary {
  background: transparent;
  color: #6c757d;
  border: 1px solid #6c757d;
}

.btn-outline-secondary:hover {
  background: #6c757d;
  color: white;
}

.btn-sm {
  padding: 4px 12px;
  font-size: 13px;
}

/* ==========================================
   СТАТИСТИКА
   ========================================== */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: white;
  padding: 16px 20px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 16px;
  border: 1px solid #e8ecf1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  transition: all 0.2s;
  cursor: pointer;
  position: relative;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(45, 125, 210, 0.10);
  border-color: #b8c8d8;
}

.stat-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4a6a8a;
  flex-shrink: 0;
  background: #f0f4f8;
  border-radius: 10px;
}

.stat-icon svg {
  width: 24px;
  height: 24px;
  stroke: currentColor;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 26px;
  font-weight: 700;
  color: #1a1a1a;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: #7a8a9a;
}

.stat-detail {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.detail-badge {
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 12px;
  background: #f0f4f8;
  color: #5a6a7a;
}

.detail-badge.ok { background: #dcfce7; color: #166534; font-weight: 600; }
.detail-badge.resolved { background: #e8f0ea; color: #3a6a4a; }
.detail-badge.warn { background: #fee2e2; color: #991b1b; font-weight: 600; }
.detail-badge.neutral { background: #e9edf2; color: #475569; }
.detail-badge.active { background: #f0ece8; color: #8a6a3a; }
.detail-badge.primary { background: #e8ecf8; color: #3a5a8a; }
.detail-badge.planned { background: #e8ecf8; color: #3a5a8a; }
.detail-badge.completed { background: #e8f0ea; color: #3a6a4a; }
.detail-badge.used { background: #e8ecf8; color: #3a5a8a; }
.detail-badge.students { background: #f0f0f8; color: #5a5a8a; }

.stat-arrow {
  width: 18px;
  height: 18px;
  stroke: #c0c8d0;
  flex-shrink: 0;
  opacity: 0.5;
}

.stat-card:hover .stat-arrow {
  opacity: 0.8;
  stroke: #6a8aaa;
}

/* ==========================================
   ДВЕ КОЛОНКИ
   ========================================== */
.two-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.column {
  display: flex;
  flex-direction: column;
  gap: 0;
}

/* ==========================================
   КАРТОЧКИ
   ========================================== */
.recent {
  background: white;
  padding: 16px 20px;
  border-radius: 12px;
  border: 1px solid #e8ecf1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.recent h3 {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: #1a1a1a;
  display: flex;
  align-items: center;
  gap: 8px;
}

.recent h3 .h-icon {
  width: 18px;
  height: 18px;
  stroke: #4a6a8a;
}

.section-link {
  font-size: 13px;
  color: #4a7aaa !important;
  text-decoration: none;
  font-weight: 500;
}

.section-link:hover {
  color: #3a5a8a !important;
  text-decoration: underline;
}

/* ==========================================
   СПИСКИ
   ========================================== */
.recent-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  border-bottom: 1px solid #f0f2f5;
}

.recent-item:last-child { border-bottom: none; }

.item-content {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-weight: 500;
  font-size: 14px;
  color: #1a1a1a;
  display: block;
}

.item-desc {
  font-size: 13px;
  color: #6a7a8a;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.item-meta {
  font-size: 12px;
  color: #8a9aaa;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.item-meta .meta-icon {
  width: 12px;
  height: 12px;
  stroke: #8a9aaa;
}

.equipment-count {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: #f0f4f8;
  padding: 0 8px;
  border-radius: 10px;
  font-size: 11px;
  color: #5a6a7a;
}

.text-muted {
  font-size: 12px;
  color: #8a9aaa;
  white-space: nowrap;
  flex-shrink: 0;
}

/* ==========================================
   БЕЙДЖИ
   ========================================== */
.badge {
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.badge .badge-icon {
  width: 12px;
  height: 12px;
  stroke: currentColor;
}

.badge-lesson {
  min-width: 100px;
  justify-content: center;
}

.badge-success { background: #e8f0ea; color: #3a6a4a; }
.badge-warning { background: #f0ece8; color: #8a6a3a; }
.badge-danger { background: #f0e8e8; color: #8a3a3a; }
.badge-secondary { background: #f0f2f5; color: #6a7a8a; }
.badge-primary { background: #e8ecf8; color: #3a5a8a; }

/* ==========================================
   ПУСТЫЕ СОСТОЯНИЯ
   ========================================== */
.empty-state {
  padding: 16px;
  text-align: center;
  color: #6a7a8a;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.empty-state .empty-icon {
  width: 28px;
  height: 28px;
  stroke: #c0c8d0;
}

/* ==========================================
   ПЛАВНОЕ СЖАТИЕ (десктоп)
   ========================================== */
@media (max-width: 1600px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  .two-columns {
    grid-template-columns: 1fr;
  }

  .stat-card {
    padding: 14px 16px;
  }
}

/* ==========================================
   МОБИЛЬНАЯ ВЁРСТКА (≤ 1275px)
   ========================================== */
@media (max-width: 1275px) {
  .toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    margin-bottom: 14px;
  }

  .toolbar-left {
    justify-content: flex-start;
    gap: 8px;
    flex-wrap: wrap;
  }

  .toolbar-left h2 {
    font-size: 20px;
    gap: 6px;
  }

  .toolbar-left h2 .title-icon {
    width: 22px;
    height: 22px;
  }

  /* Статистика: 2 колонки */
  .stats-grid {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 16px;
  }

  .stat-card {
    flex-direction: row;
    align-items: center;
    padding: 12px 14px;
    gap: 10px;
    border-radius: 10px;
  }

  .stat-icon {
    width: 36px;
    height: 36px;
    border-radius: 8px;
  }

  .stat-icon svg {
    width: 18px;
    height: 18px;
  }

  .stat-value {
    font-size: 20px;
    line-height: 1.1;
  }

  .stat-label {
    font-size: 12px;
    line-height: 1.2;
  }

  .stat-detail {
    gap: 4px;
    margin-top: 3px;
  }

  .detail-badge {
    font-size: 9.5px;
    padding: 1px 7px;
    border-radius: 8px;
  }

  .stat-arrow {
    position: static;
    width: 14px;
    height: 14px;
    opacity: 0.6;
  }

  /* Карточки со списками */
  .recent {
    padding: 12px 14px;
    border-radius: 10px;
  }

  .recent h3 {
    font-size: 13px;
    gap: 6px;
  }

  .recent h3 .h-icon {
    width: 14px;
    height: 14px;
  }

  .section-header {
    margin-bottom: 8px;
  }

  .section-link {
    font-size: 11px;
  }

  .two-columns { gap: 12px; }

  /* Элементы списков */
  .recent-item {
    padding: 6px 4px;
    gap: 6px;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .item-title {
    font-size: 12.5px;
    line-height: 1.25;
  }

  .item-desc {
    font-size: 11px;
    line-height: 1.25;
  }

  .item-meta {
    font-size: 10px;
    gap: 3px;
    margin-top: 2px;
  }

  .item-meta .meta-icon {
    width: 10px;
    height: 10px;
  }

  .text-muted {
    font-size: 10px;
    white-space: normal;
    margin-left: auto;
  }

  /* Бейджи */
  .badge {
    font-size: 9.5px;
    padding: 1px 6px;
    gap: 3px;
    border-radius: 8px;
  }

  .badge .badge-icon {
    width: 10px;
    height: 10px;
  }

  .badge-lesson {
    min-width: 70px;
    font-size: 9.5px;
  }

  .equipment-count {
    font-size: 9.5px;
    padding: 0 5px;
    border-radius: 8px;
  }

  /* Пустые состояния */
  .empty-state {
    padding: 10px;
    font-size: 12px;
    gap: 4px;
  }

  .empty-state .empty-icon {
    width: 20px;
    height: 20px;
  }
}

/* ==========================================
   ОЧЕНЬ УЗКИЕ ЭКРАНЫ (≤ 768px)
   ========================================== */
@media (max-width: 768px) {
  .toolbar-left h2 {
    font-size: 18px;
  }

  .toolbar-left h2 .title-text {
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
  }

  .stats-grid {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .stat-card {
    padding: 10px 12px;
    gap: 8px;
  }

  .stat-icon {
    width: 32px;
    height: 32px;
    border-radius: 8px;
  }

  .stat-icon svg {
    width: 16px;
    height: 16px;
  }

  .stat-value {
    font-size: 18px;
  }

  .stat-label {
    font-size: 11px;
  }

  .detail-badge {
    font-size: 9px;
    padding: 1px 6px;
  }

  .stat-arrow {
    width: 12px;
    height: 12px;
  }

  .recent {
    padding: 10px;
  }

  .recent-item {
    padding: 5px 2px;
    gap: 5px;
  }

  .item-title {
    font-size: 12px;
  }

  .item-desc {
    font-size: 10.5px;
  }

  .item-meta {
    font-size: 9.5px;
  }

  .badge {
    font-size: 9px;
    padding: 1px 5px;
  }

  .badge-lesson {
    min-width: 64px;
  }
}

/* ==========================================
   УЗКИЕ ЭКРАНЫ (≤ 480px)
   ========================================== */
@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 6px;
  }

  .toolbar-left h2 {
    font-size: 16px;
  }

  .stat-card {
    padding: 8px 10px;
    gap: 10px;
  }

  .stat-icon {
    width: 28px;
    height: 28px;
  }

  .stat-icon svg {
    width: 14px;
    height: 14px;
  }

  .stat-value {
    font-size: 16px;
  }

  .stat-label {
    font-size: 10.5px;
  }

  .recent {
    padding: 8px;
  }

  .recent-item {
    padding: 4px 2px;
    gap: 4px;
  }

  .item-title {
    font-size: 11.5px;
  }

  .item-desc {
    font-size: 10px;
  }

  .item-meta {
    font-size: 9px;
  }

  .badge {
    font-size: 8.5px;
    padding: 1px 4px;
  }
}

/* Компактный список с независимой вертикальной прокруткой */
.upcoming-scroll {
  max-height: 460px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #c2ced9 transparent;
  padding-right: 6px;
}
.upcoming-scroll:focus-visible { outline: 2px solid #8eabc5; outline-offset: 2px; }
.quick-lesson { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 7px 4px; }
.quick-lesson .badge-lesson { min-width: 0; }
.quick-lesson .item-title { font-size: 13px; line-height: 1.25; overflow-wrap: anywhere; }
.quick-lesson .item-desc, .quick-lesson .item-meta { font-size: 11px; line-height: 1.3; }
.quick-actions { display: flex; flex-direction: column; gap: 4px; margin: 0; }
.quick-actions .btn { padding: 4px 9px; min-height: 26px; font-size: 11px; font-weight: 600; line-height: 1.3; border-radius: 5px; justify-content: center; gap: 5px; white-space: nowrap; }
.quick-actions .quick-icon { width: 13px; height: 13px; flex-shrink: 0; stroke: currentColor; }
.quick-actions .quick-complete { background: #007bba; color: #fff; border-color: #007bba; }
.quick-actions .quick-complete:hover:not(:disabled) { background: #005f91; border-color: #005f91; }
.quick-actions .quick-cancel { background: #fff; color: #007bba; border-color: #007bba; }
.quick-actions .quick-cancel:hover:not(:disabled) { background: #e3eff9; color: #005f91; border-color: #005f91; }
.quick-actions .btn:focus-visible { outline: 2px solid #007bba; outline-offset: 2px; }
.quick-actions .btn:active:not(:disabled) { transform: translateY(1px); }
.quick-actions .btn:disabled { opacity: .5; cursor: not-allowed; }
.upcoming-footer { padding: 8px 4px 0; font-size: 12px; color: #6a7a8a; border-top: 1px solid #f0f2f5; }
@media (max-width: 600px) {
  .upcoming-scroll { max-height: 360px; }
  .quick-lesson { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 8px; }
  .quick-lesson .badge-lesson { grid-column: 1 / -1; justify-self: start; }
  .quick-actions .btn { padding: 5px 8px; }
}
/* Общая исправность оборудования */
.stat-card:first-child .detail-badge.ok { background: #e3eff9; color: #005580; }
.stat-card:first-child .detail-badge.warn { background: #fff3cd; color: #856404; }
.equipment-health { margin-top: 7px; }
.equipment-health-label { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; color: #64748b; margin-bottom: 4px; }
.equipment-health-label strong { color: #005580; font-weight: 600; white-space: nowrap; }
.equipment-health-track { height: 6px; background: #e5edf4; border-radius: 6px; overflow: hidden; }
.equipment-health-fill { height: 100%; background: #007bba; border-radius: inherit; transition: width .25s ease; }
@media (max-width: 1275px) { .equipment-health-label { font-size: 10px; } .equipment-health-track { height: 5px; } }
</style>
