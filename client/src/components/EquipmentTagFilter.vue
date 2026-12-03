<template>
  <select v-if="tags.length" v-model="tag" class="form-select form-select-sm mb-2" aria-label="Метатег оборудования">
    <option value="">Все метатеги оборудования</option>
    <option v-for="item in tags" :key="item" :value="item">#{{ item }}</option>
  </select>
</template>
<script setup>
import { computed, watch } from 'vue';
const props = defineProps({ items: { type: Array, required: true } });
const tag = defineModel({ type: String });
const tags = computed(() => [...new Set(props.items.flatMap(eq => Array.isArray(eq.tags) ? eq.tags : []))].sort((a, b) => a.localeCompare(b, 'ru')));
watch(tags, values => { if (!values.includes(tag.value)) tag.value = ''; });
</script>
