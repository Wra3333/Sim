<template>
  <details class="notices" :class="{urgent:total > 0}" :open="defaultOpen">
    <summary>Уведомления <strong>{{ total }}</strong></summary>
    <p v-if="error" role="alert">Не удалось получить уведомления. <button @click="refresh">Повторить</button></p>
    <p v-else-if="!total">Нет проблем с оборудованием</p>
    <article v-for="entry in entries" :key="entry.kind + entry.id">
      <small>{{ entry.kind === 'lessons' ? 'Занятие · ' + entry.date : 'Шаблон' }}</small>
      <button v-if="!auth.isTechnician || entry.devices.length" class="notice-title"
        @click="navigate(auth.isTechnician ? 'equipment' : entry.kind, auth.isTechnician ? entry.devices[0].id : entry.id)">{{ entry.title }} ↗</button>
      <strong v-else>{{ entry.title }}</strong>
      <button class="device-link" v-for="device in entry.devices" :key="device.id" @click="navigate('equipment', device.id)">{{ device.name }} · {{ ['Списан','На списание'].includes(device.write_off_status) ? device.write_off_status : device.working_status }}</button>
      <button v-if="editable" class="btn btn-sm btn-outline-secondary mt-2" @click="edit(entry)">Исправить</button>
    </article>
    <button v-if="more" class="btn btn-sm btn-outline-secondary" @click="refresh(true)">Ещё занятия</button>
  </details>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { lessonsApi, templatesApi, equipmentApi } from '../api';
const props = defineProps({ defaultOpen: Boolean, kind: String, editable: Boolean });
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.store'
const auth = useAuthStore(), router = useRouter()
const emit = defineEmits(['edit','navigate']);
function navigate(kind,id) {
  emit('navigate')
  router.push({path:'/'+kind,query:{notice:String(id)}})
}
const entries = ref([]), total = ref(0), more = ref(false), error = ref(false);
let page = 0, loading = false;
async function refresh(append = false) {
  if (loading) return;
  loading = true;
  error.value = false;
  const next = append === true ? page + 1 : 1;
  try {
    const [lessons, templates, devices] = await Promise.all([
      props.kind !== 'templates' ? lessonsApi.attention('problem', next).then(r=>r.data) : {items:[],total:0},
      props.kind !== 'lessons' ? templatesApi.attention().then(r=>r.data) : [],
      equipmentApi.getAll({catalog:true,problemOnly:true}).then(r=>r.data)
    ]);
    const map = new Map(devices.map(d=>[Number(d.id),d]));
    const prepare = kind => item => ({...item,kind,devices:item.equipment_list.map(e=>map.get(Number(e.equipment_id))).filter(Boolean)});
    entries.value = [...(next === 1 ? templates.map(prepare('templates')) : entries.value), ...lessons.items.map(prepare('lessons'))];
    page = next;
    total.value = templates.length + lessons.total;
    more.value = page * 24 < lessons.total;
  } catch { error.value = true; } finally { loading = false; }
}
async function edit(entry) {
  try { emit('edit', entry.kind === 'templates' ? (await templatesApi.getById(entry.id)).data : entry); }
  catch { error.value = true; }
}
onMounted(refresh);
defineExpose({refresh});
</script>
<style scoped>
.notices {border:1px solid var(--color-border);border-radius:10px;background:white;padding:14px;margin-bottom:12px;font-size:14px;overflow-wrap:anywhere}
summary {font-weight:600;cursor:pointer}
summary strong {float:right;color:var(--color-primary);background:var(--color-primary-light);padding:1px 8px;border-radius:15px}
article,p {border-top:1px solid var(--color-border);padding:10px 0;margin:10px 0 0}
article strong {display:block;margin:4px 0}
.urgent summary {color:#b42320}
.urgent summary strong {background:#b42320;color:white;box-shadow:0 0 0 3px #b423201a}
.notice-title,.device-link {display:block;border:none;background:none;text-align:left;padding:4px 0;overflow-wrap:anywhere;max-width:100%}
.notice-title {font-weight:600;color:#213449}
.device-link {color:#a32a22;font-size:13px}
article button:hover {text-decoration:underline}
</style>
