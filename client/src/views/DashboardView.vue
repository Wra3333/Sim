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


        <div class="toolbar-right">
          <button
            class="btn btn-outline-secondary btn-sm btn-mobile-icon"
            aria-label="Обновить" @click="loadData"
            title="Обновить"
          >
            <IconRefresh class="btn-icon" />
            <span v-if="!isMobile" class="btn-text">Обновить</span>
          </button>
          <button class="btn btn-outline-secondary settings-toggle" type="button" title="Настроить панели"
            aria-label="Настроить панели" :aria-expanded="settingsOpen" aria-controls="dashboard-settings"
            @click="settingsOpen = !settingsOpen">⋯</button>
        </div>
      </div>

      <!-- ========================================== -->
      <!-- СТАТИСТИКА -->
      <!-- ========================================== -->
      <DashboardGrid :technician="authStore.isTechnician" :settings-open="settingsOpen" :role-name="roleNames[authStore.role]" :widgets="widgets" :user-id="authStore.user.id" :key="authStore.user.id">
        <template v-for="item in summaries" :key="item.id" #[item.id]>
          <router-link class="metric-link" :to="item.path">
            <span class="stat-icon"><component :is="item.icon" /></span>
            <div class="stat-info">
              <div class="stat-value">{{ item.value ?? '—' }}</div>
              <div class="stat-label">{{ item.title }}</div>
            </div>
            <IconChevronRight class="stat-arrow" />
          </router-link>
        </template>
        <template #repairs><div class="panel-content requests-panel">
            <div class="section-header">
              <h3>
                <IconAlert class="h-icon" />
                Активные заявки
              </h3>
              <router-link to="/repairs" class="section-link">
                Все заявки ({{ stats.repairsActive }}) →
              </router-link>
            </div>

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
          </div></template>
        <template #upcoming><div class="panel-content upcoming-panel">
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
                class="recent-item quick-lesson" v-swipe="canManageLessons && busyLesson === null && {left:['Провести', () => changeLesson(lesson,true)], right:['Отменить', () => changeLesson(lesson,false)]}"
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
                    <span v-if="lesson.equipmentCount" class="equipment-count">
                      <IconEquipment class="meta-icon" />
                      {{ lesson.equipmentCount }} ед.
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
                <span>Всего запланировано: {{ stats.lessonsPlanned }}</span>
              </div>
            </template>
          </div></template>
        <template #health><section class="panel-content dashboard-activity">
            <h3>Состояние оборудования</h3>
            <div class="health-content">
              <div class="health-ring" :style="{ '--healthy': stats.equipmentHealth + '%' }"
                role="img" :aria-label="'Исправно ' + stats.equipmentHealth + '%'">
                <strong>{{ (stats.equipmentHealth || 0).toLocaleString('ru-RU') }}%</strong>
              </div>
              <div>
                <p><strong>{{ stats.equipmentOk }}</strong> исправных</p>
                <details><summary>{{ stats.equipmentWarn }} в остальных состояниях</summary>
                  <ul><li v-for="[label, count] in otherStates" :key="label">{{ label }} · {{ count }}</li></ul>
                </details>
              </div>
            </div>
          </section></template>
        <template #totals><section class="activity-summary">
            <h3>Учебная деятельность</h3>
            <dl class="dashboard-totals">
              <div><dt>Проведено</dt><dd>{{ stats.lessonsCompleted }}</dd></div>
              <div><dt>Запланировано</dt><dd>{{ stats.lessonsPlanned }}</dd></div>
              <div><dt>Человеко-часы</dt><dd>{{ personHours }}</dd></div>
            </dl>
          </section></template>
        <template #metrics>
          <section class="activity-summary">
            <h3><router-link to="/analytics">Аналитика</router-link> · Проведённые занятия</h3>
            <dl class="dashboard-totals">
              <div><dt>Длительность, ч</dt><dd>{{ stats.hours?.toLocaleString('ru-RU',{maximumFractionDigits:1}) ?? '—' }}</dd></div>
              <div><dt>Участий</dt><dd>{{ stats.participants?.toLocaleString('ru-RU') ?? '—' }}</dd></div>
              <div><dt>Чел.-ч на занятие</dt><dd>{{ stats.lessonsCompleted ? (dashboard.personHours / stats.lessonsCompleted).toLocaleString('ru-RU',{maximumFractionDigits:1}) : '—' }}</dd></div>
            </dl>
          </section>
        </template>
        <template #device><DeviceSummary /></template>
        <template #reports>
          <section class="activity-summary report-panel">
            <h3>Отчёты · Word и Excel</h3>
            <div class="d-flex flex-wrap gap-2">
              <ReportButton v-for="(label,kind) in reportTypes" :key="kind" :kind="kind" :kind-label="label" :filters="{}">{{ label }}</ReportButton>
            </div>
            <div v-if="canExcel" class="d-flex flex-wrap gap-2 align-items-center mt-2">
              <strong class="small">Оборудование</strong>
              <input hidden type="file" accept=".xlsx,.xls" ref="fileInput" @change="handleImportExcel">
              <button class="btn btn-sm btn-outline-secondary" @click="fileInput.click()">Импорт Excel</button>
              <button class="btn btn-sm btn-outline-secondary" @click="exportModalOpen = true">Экспорт Excel</button>
            </div>
          </section>
        </template>
        <template #notifications><AttentionPanel default-open /></template>
      </DashboardGrid>
      <Teleport to="body">
        <ExportModal v-if="canExcel && exportModalOpen" :fields="exportFields" :labels="exportFieldLabels"
          @close="closeExportModal" @export="handleExportExcel" />
      </Teleport>
    </template>
    <ConfirmModal v-model:visible="show" :title="config.title" :message="config.message"
      :confirm-text="config.confirmText" :cancel-text="config.cancelText"
      :confirm-variant="config.confirmVariant" @confirm="onConfirm" @cancel="onCancel" />
  </div>
</template>

<script setup>
import { vSwipe } from '../composables/swipe'
import AttentionPanel from '../components/AttentionPanel.vue';
import DeviceSummary from '../components/dashboard/DeviceSummary.vue';
import ExportModal from '../components/equipment/ExportModal.vue';
import { useEquipmentExcel } from '../composables/useEquipmentExcel';
import ReportButton from '../components/ReportButton.vue';
import DashboardGrid from '../components/dashboard/DashboardGrid.vue';
import api from '../api';
import { IconAnalytics, IconLogs, IconUsers, IconRestore } from '../components/icons';
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useAuthStore } from '../stores/auth.store';
import { useConfirm } from '../composables/useConfirm';
import ConfirmModal from '../components/ConfirmModal.vue';
import { useRouter } from 'vue-router';
import { useLessonsStore } from '../stores';
import { lessonsApi, workTimeApi } from '../api';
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
const lessonsStore = useLessonsStore();
const toast = useToastStore();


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
const settingsOpen = ref(false);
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
const dashboard = ref({ stats: {}, otherStates: [], personHours: 0, activeRepairs: [], upcoming: [] });
const stats = computed(() => dashboard.value.stats);
const otherStates = computed(() => dashboard.value.otherStates);
const personHours = computed(() => dashboard.value.personHours.toLocaleString('ru-RU', { maximumFractionDigits: 2 }));
const activeRepairs = computed(() => dashboard.value.activeRepairs);
const upcomingLessons = computed(() => dashboard.value.upcoming);
const authStore = useAuthStore();
const backupCount = ref(null);
const summaries = computed(() => [
  {id:'equipment',title:'Оборудование',path:'/equipment',icon:IconEquipment,value:stats.value.equipment},
  {id:'requests',title:'Активные заявки',path:'/repairs',icon:IconRepairs,value:stats.value.repairsActive},
  {id:'lessons',title:'Проведено занятий',path:'/lessons',icon:IconLessons,value:stats.value.lessonsCompleted},
  {id:'templates',title:'Активные шаблоны',path:'/templates',icon:IconTemplates,value:stats.value.templatesActive},
  {id:'analytics',title:'Аналитика · чел.-ч',path:'/analytics',icon:IconAnalytics,value:personHours.value},
  ...(authStore.isAdmin ? [
    {id:'logs',title:'Записи журнала',path:'/logs',icon:IconLogs,value:stats.value.logs},
    {id:'backups',title:'Резервные копии',path:'/backups',icon:IconRestore,value:backupCount.value},
    {id:'users',title:'Пользователи',path:'/users',icon:IconUsers,value:stats.value.users}
  ] : [])
]);
const reportTypes = { analytics:'Аналитика', lessons:'Занятия', templates:'Шаблоны', repairs:'Неисправности' };
const canExcel = computed(() => authStore.hasRole('admin','methodist','technician'));
const { fileInput, exportModalOpen, exportFields, exportFieldLabels, handleImportExcel, closeExportModal, handleExportExcel } = useEquipmentExcel(() => loadData());
const roleNames = {admin:'Администратор', methodist:'Методист', technician:'Техник', lab_assistant:'Лаборант'};
const widgets = computed(() => {
  const technician = authStore.isTechnician;
  const order = ['notifications', technician ? 'repairs' : 'upcoming',
    'requests', 'lessons', 'templates', 'equipment', 'health', 'reports', 'totals', 'device'];
  if (!technician) order.push('repairs');
  return [
  {id:'device',title:'Аналитика оборудования',height:5,mobileHeight:6},
  ...summaries.value.map(({id,title}) => ({id,title,small:true})),
  {id:'repairs',title:'Список заявок',height:Math.max(3, 1 + Math.ceil(activeRepairs.value.length * 1.25))},
  {id:'upcoming',title:'Ближайшие занятия',height:Math.max(3, 1 + Math.ceil(upcomingLessons.value.length * 1.3))},
  {id:'health',title:'Состояние оборудования',height:3,mobileHeight:4},
  {id:'totals',title:'Учебная деятельность',height:2,minHeight:2,mobileHeight:3},
  {id:'metrics',title:'Сводка аналитики',height:2,minHeight:2,mobileHeight:3},
  {id:'reports',title:'Отчёты',height:canExcel.value ? 3 : 2,minHeight:2,mobileHeight:canExcel.value ? 4 : 3},
  {id:'notifications',title:'Уведомления',height:3}
  ].map(item => ({
    ...item,
    hiddenByDefault: !order.includes(item.id)
  })).sort((a,b) => orderRank(a) - orderRank(b));
  function orderRank(item) {
    return item.hiddenByDefault ? order.length : order.indexOf(item.id);
  }
});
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
    const { data: current } = await lessonsApi.getById(lesson.id);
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
    const current = new Date();
    const day = [current.getFullYear(), String(current.getMonth() + 1).padStart(2, '0'),
      String(current.getDate()).padStart(2, '0')].join('-');
    const { data } = await workTimeApi.dashboard({ day, time: current.toTimeString().slice(0, 8) });
    dashboard.value = data;
    if (authStore.isAdmin) {
      backupCount.value = await api.get('/backups', {params:{page:1,limit:1}})
        .then(r=>r.data.total).catch(()=>null);
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
    toast.error(error?.response?.data?.message || 'Ошибка загрузки данных');
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  window.addEventListener('paged-list-refresh', loadData);
  loadData();
});
onBeforeUnmount(() => window.removeEventListener('paged-list-refresh', loadData));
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
  stroke: currentColor;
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

.metric-link {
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

.metric-link:hover {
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
  color: var(--color-brand-icon);
  flex-shrink: 0;
  background: var(--color-primary-bg);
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
.detail-badge.primary { background: var(--color-primary-bg); color: #3a5a8a; }
.detail-badge.planned { background: var(--color-primary-bg); color: #3a5a8a; }
.detail-badge.completed { background: #e8f0ea; color: #3a6a4a; }
.detail-badge.used { background: var(--color-primary-bg); color: #3a5a8a; }
.detail-badge.students { background: #f0f0f8; color: #5a5a8a; }

.stat-arrow {
  width: 18px;
  height: 18px;
  stroke: #c0c8d0;
  flex-shrink: 0;
  opacity: 0.5;
}

.metric-link:hover .stat-arrow {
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
.panel-content {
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

.panel-content h3 {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: #1a1a1a;
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-content h3 .h-icon {
  width: 18px;
  height: 18px;
  stroke: var(--color-brand-icon);
}

.section-link {
  font-size: 13px;
  color: var(--color-primary) !important;
  text-decoration: none;
  font-weight: 500;
}

.section-link:hover {
  color: var(--color-primary-dark) !important;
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
.badge-primary { background: var(--color-primary-bg); color: #3a5a8a; }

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

  .metric-link {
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

  .metric-link {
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
  .panel-content {
    padding: 12px 14px;
    border-radius: 10px;
  }

  .panel-content h3 {
    font-size: 13px;
    gap: 6px;
  }

  .panel-content h3 .h-icon {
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

  .metric-link {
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

  .panel-content {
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

  .metric-link {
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

  .panel-content {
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
.quick-actions .quick-complete { background: var(--color-primary); color: #fff; border-color: var(--color-primary); }
.quick-actions .quick-complete:hover:not(:disabled) { background: var(--color-primary-dark); border-color: var(--color-primary-dark); }
.quick-actions .quick-cancel { background: #fff; color: var(--color-primary); border-color: var(--color-primary); }
.quick-actions .quick-cancel:hover:not(:disabled) { background: #e3eff9; color: var(--color-primary-dark); border-color: var(--color-primary-dark); }
.quick-actions .btn:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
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
.metric-link:first-child .detail-badge.ok { background: #e3eff9; color: var(--color-primary-dark); }
.metric-link:first-child .detail-badge.warn { background: #fff3cd; color: #856404; }
.equipment-health { margin-top: 7px; }
.equipment-health-label { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; color: #64748b; margin-bottom: 4px; }
.equipment-health-label strong { color: var(--color-primary-dark); font-weight: 600; white-space: nowrap; }
.equipment-health-track { height: 6px; background: #e5edf4; border-radius: 6px; overflow: hidden; }
.equipment-health-fill { height: 100%; background: var(--color-primary); border-radius: inherit; transition: width .25s ease; }
@media (max-width: 1275px) { .equipment-health-label { font-size: 10px; } .equipment-health-track { height: 5px; } }

.dashboard-activity { margin-top: 12px; }
.dashboard-activity h3 { font-size: 16px; margin-bottom: 12px; }
.health-content { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
.health-content p { margin-bottom: 4px; }
.health-content summary { cursor: pointer; }
.health-ring { flex: 0 0 88px; width: 88px; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center;
  background: conic-gradient(var(--color-success) var(--healthy), #eadcb9 0); }
.health-ring strong { display: grid; place-items: center; width: 68px; aspect-ratio: 1; border-radius: 50%; background: white; }

.activity-summary { padding: 0 14px; }
.activity-summary h3 { font-size: 15px; margin: 0 0 5px; line-height: 20px; }
.activity-summary .dashboard-totals { grid-template-columns: repeat(3,minmax(0,1fr)); line-height: 1.3; }
@container (max-width: 375px) {
  .activity-summary { padding: 0 8px; }
  .activity-summary dt { font-size: 11px; overflow-wrap: anywhere; }
  .activity-summary dd { font-size: 16px; }
}
.dashboard-totals { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); margin: 0; }
.dashboard-totals dt { font-size: 12px; color: var(--color-text-secondary); }
.dashboard-totals dd { font-size: 20px; margin: 0; font-weight: 650; }

.dashboard .metric-link, .dashboard .panel-content, .dashboard :deep(.notices) {border:0;box-shadow:none;margin:0;padding:6px 14px 12px}
.dashboard .metric-link {height:100%;text-decoration:none;color:inherit;gap:10px;min-height:0}
.dashboard .metric-link:hover {background:var(--color-primary-light);transform:none}
.dashboard .stat-value {font-size:clamp(18px,1.55vw,24px)}
.dashboard .stat-label {white-space:normal;line-height:1.2}
.dashboard .upcoming-panel {display:flex; flex-direction:column; height:100%; min-height:0}
.dashboard .upcoming-scroll {max-height:none; min-height:0; flex:1; overflow-y:auto; padding:0}
.dashboard .quick-lesson {padding:8px 0}
.dashboard .quick-lesson .item-content {min-width:0}
.dashboard .quick-lesson .badge-lesson {justify-self:start}
@container (max-width: 520px) {
  .dashboard .quick-lesson {grid-template-columns:minmax(0,1fr);gap:6px}
  .dashboard .quick-actions {flex-direction:row;flex-wrap:wrap}
  .dashboard .quick-actions .btn {flex:1;min-height:38px}
}
.dashboard .section-header {flex-wrap:wrap}

.dashboard .toolbar {flex-flow:row nowrap;align-items:center;gap:6px}
.dashboard .toolbar-right {display:flex;gap:6px;flex-shrink:0}
.dashboard .toolbar-right button {min-width:36px;min-height:36px;padding:4px 9px}
.settings-toggle {font-size:21px;line-height:1}
.settings-toggle[aria-expanded=true] {background:#f9e9e7;color:#92221f}
.report-panel :deep(button.btn) {padding:3px 8px;min-height:30px;height:auto;font-size:13px}
@media(max-width:480px){.dashboard .toolbar-left h2 {font-size:17px}.dashboard .toolbar-left .title-icon {display:none}}

.dashboard .requests-panel {display:flex;flex-direction:column;height:100%}
.requests-panel .recent-list {min-height:0;overflow:auto}
.dashboard .panel-content .empty-state {padding:6px;flex:1;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center}
.dashboard .panel-content .empty-icon {width:22px;height:22px;flex:none}
.dashboard .recent-item {flex-shrink:0}
.dashboard .item-content {min-width:0;overflow-wrap:anywhere}
.dashboard .item-meta {flex-wrap:wrap}
.dashboard .metric-link {border-radius:0;padding:0 12px 8px}
.dashboard .metric-link:hover {box-shadow:none}
.dashboard .stat-label {display:block;line-height:1.25}
@container (max-width: 265px) {
  .dashboard .metric-link {padding:0 8px 6px;gap:7px}
  .dashboard .stat-icon {width:30px;height:30px}
  .dashboard .stat-icon svg {width:18px;height:18px}
  .dashboard .stat-arrow {display:none}
  .dashboard .stat-value {font-size:18px}
  .dashboard .stat-label {font-size:12px}
}
@container (max-width: 345px) {
  .dashboard .dashboard-totals {grid-template-columns:1fr;gap:4px}
  .dashboard-totals > div {display:flex;align-items:baseline;justify-content:space-between;gap:6px}
  .dashboard .health-content {justify-content:center}
}
@container (max-width: 180px) {
  .dashboard .metric-link {padding:0 6px 6px;text-align:center}
  .dashboard .stat-icon {display:none}
  .dashboard .stat-value {font-size:17px}
}
</style>
