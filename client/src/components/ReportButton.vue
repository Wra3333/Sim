<template>
  <button type="button" class="btn btn-sm btn-outline-secondary" @click="open"><slot>Отчёт</slot></button>
  <Teleport to="body">
    <dialog ref="dialog" @click.self="dialog.close()">
      <header><h3>Скачать отчёт</h3><button type="button" class="btn-close" aria-label="Закрыть" @click="dialog.close()"></button></header>
      <p v-if="total == null">{{ kindLabel }} · Все записи за весь период</p>
      <label v-else>Включить в отчёт
        <select v-model="id" class="form-select mt-1">
          <option :value="null">Все по текущим фильтрам ({{ total }})</option>
          <optgroup label="Одна запись из показанных">
            <option v-for="row in items" :key="row.id" :value="row.id">№{{ row.id }} · {{ row.title || row.name || row.equipment?.name }} {{ row.date || row.inventory_number || row.detection_date?.slice(0,10) }}</option>
          </optgroup>
        </select>
      </label>
      <p v-if="error" role="alert">{{ error }}</p>
      <footer><button v-for="format in ['xlsx','docx']" :key="format" class="btn btn-primary" :disabled="busy || total === 0" @click="download(format)">{{ format==='xlsx'?'Excel (.xlsx)':'Word (.docx)' }}</button></footer>
      <small v-if="busy">Формируем отчёт…</small>
    </dialog>
  </Teleport>
</template>
<script setup>
import { ref } from 'vue';
import api from '../api';
const props = defineProps({kindLabel:String,kind:String,filters:Object,items:Array,total:Number});
const dialog=ref(null),id=ref(null),busy=ref(false),error=ref('');
function open() {
  id.value = null;
  error.value = '';
  dialog.value.showModal();
}
async function download(format) {
  busy.value = true;
  error.value = '';
  try {
    const {data} = await api.post('/reports', {kind:props.kind,filters:props.filters,format,id:id.value ?? undefined},{responseType:'blob'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(data);
    link.download=props.kind+'-'+(id.value || 'report')+'.'+format;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    dialog.value.close();
  } catch { error.value='Не удалось сформировать отчёт. Проверьте фильтры и повторите попытку.'; }
  finally { busy.value=false; }
}
</script>
<style scoped>
dialog {margin:auto;width:min(470px,94vw);border:none;border-radius:14px;padding:22px;color:var(--color-text)}
dialog::backdrop {background:#15283966}
header,footer {display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center}
h3 {font-size:18px;margin:0}
label {display:block;margin:18px 0}
footer button {flex:1}
</style>
