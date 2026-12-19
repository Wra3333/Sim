<template>
  <div v-if="tags.length" class="quick-tags" role="group" aria-label="Метатеги оборудования">
    <button type="button" :aria-pressed="!tag" @click="choose('', $event)">Все теги</button>
    <button v-for="item in tags.slice(0, 4)" :key="item" type="button" :aria-pressed="tag === item"
      @click="choose(tag === item ? '' : item, $event)">#{{ item }}</button>
    <select v-if="tags.length > 4" class="form-select form-select-sm" aria-label="Другие метатеги"
      :value="tags.slice(4).includes(tag) ? tag : ''" @change="choose($event.target.value, $event)">
      <option value="">Ещё теги ({{ tags.length - 4 }})</option>
      <option v-for="item in tags.slice(4)" :key="item" :value="item">#{{ item }}</option>
    </select>
  </div>
</template>
<script setup>
const emit = defineEmits(['change']);
function choose(value, event) {
  tag.value = value;
  emit('change', event);
}
import { computed, watch } from 'vue';
const props = defineProps({ items: { type: Array, required: true }, remoteTags: Array });
const tag = defineModel({ type: String });
const tags = computed(() => props.remoteTags ?? [...new Set(props.items.flatMap(eq => Array.isArray(eq.tags) ? eq.tags : []))].sort((a, b) => a.localeCompare(b, 'ru')));
watch(tags, values => { if (!values.includes(tag.value)) tag.value = ''; });
</script>

<style scoped>
.quick-tags { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px; }
.quick-tags button { max-width:100%; overflow-wrap:anywhere; background:white; border:1px solid var(--color-border); color:var(--color-text); border-radius:7px; padding:5px 9px; font-size:13px; }
.quick-tags button:hover, .quick-tags button[aria-pressed="true"] { color:#92221f; border-color:#edc8c5; background:#f9e9e7; }
.quick-tags select { width:auto; max-width:100%; }
</style>
