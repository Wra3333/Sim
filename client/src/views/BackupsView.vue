<template>
  <section class="backup-panel">
    <h2>Резервные копии</h2>
    <p>Сохраните базу данных симуляционного центра в формате PostgreSQL (.dump). При скачивании ZIP можно добавить текущие файлы из каталога загрузок.</p>
    <div class="backup-overview">
      <section class="backup-tile">
        <h3>Последняя резервная копия</h3>
        <strong>{{ lastBackup }}</strong>
        <p v-if="latest" class="mb-0">{{ formatSize(latest.sizeBytes) }} · {{ archiveType(latest.kind) }} · {{ latest.hasUploads ? 'База и файлы' : 'Дамп базы' }}</p>
        <div class="backup-actions">
          <button type="button" class="btn btn-outline-secondary" :disabled="busy || !schedule?.lastBackupAt" @click="download()">Скачать последнюю</button>
          <button type="button" class="btn btn-primary" :disabled="busy" @click="createBackup">Создать на сервере</button>
        </div>
      </section>
      <section class="backup-tile">
        <h3>Автоматическое резервное копирование</h3>
        <form v-if="schedule" class="backup-schedule" @submit.prevent="saveSchedule">
          <label><input v-model="schedule.enabled" type="checkbox" /> {{ schedule.enabled ? 'Включено' : 'Выключено' }}</label>
          <label>Время · {{ schedule.timeZone }} <input v-model="schedule.time" type="time" class="form-control" required /></label>
          <label>Интервал в днях
            <input v-model.number="schedule.intervalDays" type="number" min="1" max="365" step="1" class="form-control" required />
          </label>
          <button type="submit" class="btn btn-outline-secondary" :disabled="saving">Сохранить расписание</button>
        </form>
      </section>
    </div>
    <label class="mt-3">
      <input v-model="includeUploads" type="checkbox" :disabled="busy" />
      Включить фотографии, инструкции и другие вложения в ZIP при скачивании
    </label>
    <form class="backup-actions backup-import mt-3" @dragover.prevent @drop.prevent="dropBackup" @submit.prevent="importBackup">
      <label for="backup-upload">Выберите или перетащите файл .dump или .zip</label>
      <input id="backup-upload" ref="uploadInput" class="form-control backup-file" type="file"
        accept=".dump,.zip,application/zip" :disabled="busy" @change="uploadFile = $event.target.files[0] || null" />
      <span v-if="uploadFile" class="backup-filename">{{ uploadFile.name }}</span>
      <button type="submit" class="btn btn-outline-primary" :disabled="busy || !uploadFile">Загрузить копию</button>
    </form>
    <p v-if="status" role="status" class="mt-3">{{ status }}</p>
    <h3 class="mt-4">История резервных копий</h3>
    <p v-if="schedule && !loading && !failed && !total">На сервере пока нет копий.</p>
    <div v-if="history.length" class="history-table">
      <table class="table align-middle">
        <thead><tr><th scope="col">Дата и время</th><th scope="col">Тип</th><th scope="col">Размер дампа</th><th scope="col">Действия</th></tr></thead>
        <tbody>
          <tr v-for="archive in history" :key="archive.name">
            <td>{{ formatDate(archive.createdAt) }}</td>
            <td>{{ archiveType(archive.kind) }}<div v-if="archive.hasUploads" class="small text-muted">С файлами</div></td>
            <td class="archive-size">{{ formatSize(archive.sizeBytes) }}</td>
            <td>
              <div class="backup-actions">
                <button type="button" class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download(archive)"><IconDownload class="btn-icon" /> Скачать</button>
                  <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="prepare('restore', archive)"><IconRestore class="btn-icon" /> Восстановить БД из бэкапа</button>
                  <button type="button" class="btn btn-outline-danger btn-sm" :disabled="busy" @click="prepare('remove', archive)"><IconTrash class="btn-icon" /> Удалить</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="showPagination" class="btn btn-outline-primary btn-sm my-2" @click="toggleShowAll">{{ showAll ? 'По страницам' : 'Показать все (' + total + ')' }}</button>
    <PageLoadError v-if="failed" :partial="history.length > 0" @retry="retry" />
    <div v-else-if="hasMore && !loading && !loadingMore" ref="sentinel" style="height:1px"></div>
    <span v-if="loadingMore" role="status">Загрузка…</span>
    <Pagination v-if="showPagination && !showAll" v-model:current-page="page" :total-pages="totalPages" :loading="loading" />
    <ConfirmModal
      v-model:visible="showConfirmation"
      :title="pending?.kind === 'restore' ? 'Восстановить БД из бэкапа' : 'Удалить резервную копию'"
      :message="confirmationMessage"
      :confirm-text="pending?.kind === 'restore' ? 'Восстановить' : 'Удалить'"
      @confirm="runPending"
    />
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useServerPages } from '../composables/useServerPages';
import PageLoadError from '../components/PageLoadError.vue';
import Pagination from '../components/Pagination.vue';
import api from '../api';
import { IconDownload, IconRestore, IconTrash } from '../components/icons';
import ConfirmModal from '../components/ConfirmModal.vue';

const busy = ref(false);
const status = ref('');
const schedule = ref(null);
const saving = ref(false);
const includeUploads = ref(false);
const uploadInput = ref(null);
const uploadFile = ref(null);
const latest = ref(null);
const pending = ref(null);
const showConfirmation = ref(false);
const confirmationMessage = computed(() => {
  if (!pending.value) return '';
  const date = formatDate(pending.value.archive.createdAt);
  return pending.value.kind === 'restore'
    ? 'Восстановить базу из копии от ' + date + '? Текущие данные будут заменены. Перед восстановлением сервер сохранит отдельную копию.' +
      (pending.value.archive.hasUploads ? ' Файлы из архива будут восстановлены с заменой совпадающих файлов.' : '')
    : 'Удалить с сервера копию от ' + date + '?';
});
const dateFormatter = computed(() => new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: schedule.value?.timeZone
}));
const sizeFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const formatDate = date => dateFormatter.value.format(new Date(date));
function formatSize(bytes) {
  const megabytes = bytes / 1000000;
  return megabytes > 0 && megabytes < 0.01 ? '< 0,01 МБ' : sizeFormatter.format(megabytes) + ' МБ';
}
function archiveType(kind) {
  if (kind === 'manual') return 'Ручная';
  if (kind === 'imported') return 'Загружена с компьютера';
  if (kind === 'before-restore') return 'Перед восстановлением';
  return 'По расписанию';
}
function prepare(kind, archive) {
  pending.value = { kind, archive };
  showConfirmation.value = true;
}
async function runPending() {
  if (busy.value || !pending.value) return;
  const { kind, archive } = pending.value;
  const url = '/backups/' + encodeURIComponent(archive.name);
  busy.value = true;
  status.value = kind === 'restore' ? 'Восстанавливаем базу данных…' : 'Удаляем копию…';
  try {
    if (kind === 'restore') {
      await api.post(url + '/restore', {}, { timeout: 0 });
      status.value = 'База данных восстановлена из выбранного бэкапа.';
    } else {
      await api.delete(url);
      status.value = 'Резервная копия удалена.';
    }
  } catch (error) {
    status.value = error.response?.data?.message || 'Не удалось выполнить операцию.';
  } finally {
    await refresh().catch(() => {});
    busy.value = false;
    pending.value = null;
  }
}
const lastBackup = computed(() => {
  if (!schedule.value) return 'Дата пока недоступна';
  if (!schedule.value.lastBackupAt) return 'Копий пока нет';
  return formatDate(schedule.value.lastBackupAt);
});
const page = ref(1);
const { items: history, total, loading, loadingMore, failed, sentinel, hasMore, showAll, totalPages, showPagination, toggleShowAll, load, retry } = useServerPages({
  page, pageSize: 8, filters: ref({}),
  async request(params) {
    const { data } = await api.get('/backups', { params });
    return { ...data, items: data.archives.map(item => ({ ...item, id: item.name })) };
  },
  onResult(data) {
    latest.value = data.latest;
    if (schedule.value) schedule.value.lastBackupAt = data.lastBackupAt;
    else schedule.value = { ...data, archives: undefined, items: undefined };
  }
});
const refresh = () => load();
async function checkLatest() {
  if (document.hidden || busy.value || loading.value || loadingMore.value) return;
  const { data } = await api.get('/backups', { params: { page: 1, limit: 1 } });
  if (data.total !== total.value || data.latest?.name !== latest.value?.name) await refresh();
}

let statusTimer;
onMounted(() => {
  refresh().catch(() => { status.value = 'Не удалось загрузить состояние резервного копирования.'; });
  statusTimer = setInterval(() => { checkLatest().catch(() => {}); }, 60000);
});
onUnmounted(() => clearInterval(statusTimer));

async function saveSchedule() {
  saving.value = true;
  try {
    const { enabled, time, intervalDays } = schedule.value;
    await api.put('/backups/schedule', { enabled, time, intervalDays });
    status.value = 'Расписание сохранено.';
  } catch (error) {
    status.value = error.response?.data?.message || 'Не удалось сохранить расписание.';
  } finally {
    saving.value = false;
  }
}

function dropBackup(event) {
  if (busy.value) return;
  const file = event.dataTransfer?.files[0];
  if (!file) return;
  if (!/\.(dump|zip)$/i.test(file.name)) {
    status.value = 'Выберите файл .dump или .zip.';
    return;
  }
  uploadFile.value = file;
  if (uploadInput.value) uploadInput.value.value = '';
}
async function importBackup() {
  if (busy.value || !uploadFile.value) return;
  busy.value = true;
  status.value = 'Загружаем резервную копию…';
  try {
    await api.post('/backups/import', uploadFile.value, {
      headers: { 'Content-Type': 'application/octet-stream' }, timeout: 0
    });
    uploadInput.value.value = "";
    uploadFile.value = null;
    status.value = 'Копия загружена. Восстановить её можно из истории.';
    await refresh().catch(() => {});
  } catch (error) {
    status.value = error.response?.status === 413
      ? 'Файл превышает допустимый размер (1 ГБ).'
      : error.response?.data?.message || 'Не удалось загрузить резервную копию.';
  } finally {
    busy.value = false;
  }
}

async function createBackup() {
  if (busy.value) return;
  busy.value = true;
  status.value = 'Создаём резервную копию на сервере…';
  try {
    await api.post('/backups', { serverOnly: true }, { timeout: 0 });
    status.value = 'Резервная копия создана на сервере.';
    await refresh().catch(() => {});
  } catch (error) {
    status.value = error.response?.data?.message || 'Не удалось создать резервную копию.';
  } finally {
    busy.value = false;
  }
}

async function download(archive) {
  if (busy.value) return;
  busy.value = true;
  status.value = '';
  const dumpName = archive?.name || 'simulation-center-' + new Date().toISOString().replace(/[:.]/g, '-') + '.dump';
  const withFiles = includeUploads.value;
  const name = withFiles ? dumpName.replace(/\.dump$/, '-with-files.zip') : dumpName;
  try {
    const handle = window.showSaveFilePicker && await window.showSaveFilePicker({
      suggestedName: name, startIn: 'desktop',
      types: [withFiles
        ? { description: 'ZIP с базой и файлами', accept: { 'application/zip': ['.zip'] } }
        : { description: 'Архив PostgreSQL', accept: { 'application/octet-stream': ['.dump'] } }]
    });
    const url = archive ? '/backups/' + encodeURIComponent(archive.name) + '/download' : '/backups/latest';
    const responseOptions = handle
      ? { adapter: 'fetch', responseType: 'stream', timeout: 0 }
      : { responseType: 'blob', timeout: 0 };
    const { data } = await api.post(url, { includeUploads: withFiles }, responseOptions);
    if (handle) {
      const output = await handle.createWritable();
      await data.pipeTo(output);
      status.value = 'Резервная копия сохранена.';
    } else {
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.value = 'Архив передан в загрузки браузера.';
    }
  } catch (error) {
    if (error.name !== 'AbortError') {
      status.value = 'Не удалось сохранить резервную копию.';
      const body = error.response?.data;
      if (body) {
        try { status.value = (await new Response(body).json()).message || status.value; } catch {}
      }
    }
  } finally { busy.value = false; }
}
</script>

<style scoped>
.backup-panel { background: #fff; border: 1px solid #dce3eb; border-radius: 10px; padding: 24px;  }
h2 { color: var(--color-primary-dark); font-size: 1.45rem; margin-bottom: 14px; }
p { color: #4b6072; }
.backup-schedule, .backup-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; }
.backup-schedule > label:first-child { flex-basis: 100%; }
.history-table { overflow-x: auto; }
.archive-size { white-space: nowrap; }
h3 { color: var(--color-primary-dark); font-size: 1.15rem; }
.backup-actions.backup-import { align-items: center; }
.backup-import .backup-file { width: min(100%, 360px); }
@media (max-width: 767px) {
  .backup-actions.backup-import { gap: 8px; }
  .backup-import label { flex-basis: 100%; }
}

.backup-panel { border: 0; padding: 0; }
.backup-overview { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr)); gap: 12px; }
.backup-tile { display: grid; align-content: start; gap: 8px; padding: 16px; border: 1px solid var(--color-border); border-radius: 12px; }
.backup-tile h3 { margin: 0; }
.backup-import { border: 1px dashed var(--color-outline); border-radius: 8px; padding: 12px; }
.backup-filename { overflow-wrap: anywhere; }
.backup-actions .btn-icon {width:16px;height:16px}
</style>
