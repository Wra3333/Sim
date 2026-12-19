<template>
  <EquipmentMultiSelect remote :remote-total="total" :tag-filter="tagFilter" :equipment-options="items" :remote-tags="tags" :select-matching-ids="selectMatchingIds"
    @search="searchOptions" @next-page="nextPage" />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import EquipmentMultiSelect from './EquipmentMultiSelect.vue';
import { equipmentApi } from '../api';
import { useToastStore } from '../stores/toastStore';

const props = defineProps({ tagFilter: Boolean });
const toast = useToastStore();
const items = ref([]);
const tags = ref([]);
let timer;
let controller;
let query = {};
let page = 1;
const total = ref(0);
let busy = false;

function searchOptions(search, tag) {
  clearTimeout(timer);
  controller?.abort();
  busy = false;
  page = 1;
  query = { search: search.trim().slice(0, 100), tags: tag ? [tag] : [] };
  items.value = [];
  timer = setTimeout(() => nextPage(), 160);
}

async function nextPage() {
  if (busy || (page > 1 && items.value.length >= total.value)) return;
  busy = true;
  const request = controller = new AbortController();
  try {
    const { data } = await equipmentApi.page({ ...query, projection: 'options', page, limit: 24 }, request.signal);
    if (request.signal.aborted) return;
    items.value.push(...data.items);
    total.value = data.total;
    page++;
  } catch {
    if (!request.signal.aborted) toast.error('Не удалось загрузить оборудование');
  } finally {
    if (!request.signal.aborted) busy = false;
  }
}

async function selectMatchingIds(search, tag) {
  const ids = [];
  try {
    for (let page = 1; ; page++) {
      const { data } = await equipmentApi.page({
        search: search.trim().slice(0, 100), tags: tag ? [tag] : [], projection: 'ids', page, limit: 100
      });
      ids.push(...data.items.map(item => item.id));
      if (!data.items.length || page * 100 >= data.total) return ids;
    }
  } catch {
    toast.error('Не удалось выбрать оборудование');
    return null;
  }
}

onMounted(async () => {
  if (!props.tagFilter) return;
  try {
    const { data } = await equipmentApi.getTags();
    tags.value = data;
  } catch {
    toast.error('Не удалось загрузить метатеги оборудования');
  }
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  controller?.abort();
});
</script>
