<template>
  <section class="device">
    <header>
      <h3>Аналитика оборудования</h3>
      <ReportButton v-if="selected && metrics" kind="analytics" :filters="{equipmentIds:[selected.id]}" :items="[selected]" :total="1" />
    </header>
    <input v-model="search" class="form-control form-control-sm" maxlength="100"
      aria-label="Поиск оборудования" placeholder="Название или инвентарный номер"
      @focus="open = true" @input="open = true" @keydown.esc="open = false">
    <div v-if="open" class="results">
      <button v-for="item in items" :key="item.id" @click="select(item)">
        {{ item.name }} <small>{{ item.inventory_number }} {{ item.is_archived ? '· Архив' : '' }}</small>
      </button>
      <button v-if="items.length < total && !busy" @click="load(page+1)">Показать ещё</button>
      <small v-if="!busy && !items.length && !error">Совпадений нет</small>
    </div>
    <template v-else-if="selected">
      <strong>{{ selected.name }}</strong>
      <div>Инв. № {{ selected.inventory_number }} · {{ selected.working_status }} {{ selected.is_archived ? '· Архив' : '' }}</div>
      <small v-if="metrics?.manufacturer">{{ metrics.manufacturer }}</small>
      <dl v-if="metrics">
        <div v-for="(label,key) in labels" :key="key">
          <dt>{{ label }}</dt><dd>{{ Number(metrics[key]).toLocaleString('ru-RU',{maximumFractionDigits:2}) }}</dd>
        </div>
      </dl>
      <p v-else-if="!busy && !error">Проведённых занятий нет</p>
    </template>
    <small v-if="busy">Загрузка…</small>
    <small v-if="error" role="alert">{{ error }}</small>
  </section>
</template>
<script setup>
import { ref, watch } from 'vue';
import { equipmentApi, workTimeApi } from '../../api';
import ReportButton from '../ReportButton.vue';

const labels = {lessonCount:'Занятия', hours:'Наработка, ч', personHours:'Чел.-ч', people:'Участия'};
const items = ref([]), selected = ref(null), metrics = ref(null);
const search = ref(''), open = ref(true), busy = ref(false), error = ref('');
const total = ref(0), page = ref(0);
let revision = 0;
watch(search, (_, previous, cleanup) => {
  revision++;
  items.value = [];
  total.value = 0;
  busy.value = true;
  error.value = '';
  const timer = setTimeout(() => load(1), 220);
  cleanup(() => clearTimeout(timer));
}, {immediate:true});

async function load(next) {
  const id = ++revision;
  busy.value = true;
  error.value = '';
  try {
    const {data} = await equipmentApi.page({projection:'options',search:search.value.trim(),page:next,limit:24});
    if (revision !== id) return;
    items.value.push(...data.items);
    total.value = data.total;
    page.value = next;
  } catch {
    if (revision === id) error.value = 'Не удалось загрузить оборудование';
  } finally {
    if (revision === id) busy.value = false;
  }
}
async function select(item) {
  const id = ++revision;
  selected.value = item;
  metrics.value = null;
  busy.value = true;
  error.value = '';
  open.value = false;
  try {
    const {data} = await workTimeApi.analytics({equipmentIds:[item.id],page:1,limit:1,summary:false});
    if (revision === id) metrics.value = data.items[0];
  } catch {
    if (revision === id) error.value = 'Не удалось загрузить показатели';
  } finally {
    if (revision === id) busy.value = false;
  }
}
</script>
<style scoped>
.device {padding:0 14px 10px;font-size:13px}
header,button {display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
h3 {font-size:15px;margin:0}
input {margin:8px 0}
.results button {width:100%;background:white;border:0;border-bottom:1px solid #edf0f4;padding:8px 4px;text-align:left;color:inherit}
.results button:hover {background:#fff5f4}
small,dt {color:#586878}
dl {display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0}
dl div {background:#f6f8fa;padding:8px;border-radius:8px}
dt {font-size:12px;font-weight:500}
dd {font-size:18px;font-weight:650;margin:0}
</style>
