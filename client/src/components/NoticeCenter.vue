<template>
  <div v-if="count || failed" class="notice-bar">
    <button type="button" class="signal" @click="open" aria-haspopup="dialog">
      <IconAlert width="17" height="17" /> Уведомления <b>{{ failed ? '!' : count }}</b>
    </button>
  </div>
  <Teleport to="body">
    <dialog ref="dialog" aria-label="Уведомления" @click.self="dialog.close()" @close="shown=false; refresh()">
      <button type="button" class="dismiss" aria-label="Закрыть" @click="dialog.close()">×</button>
      <AttentionPanel v-if="shown" default-open @navigate="dialog.close()" />
    </dialog>
  </Teleport>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { IconAlert } from './icons'
import { lessonsApi, templatesApi } from '../api'
import AttentionPanel from './AttentionPanel.vue'

const route = useRoute()
const dialog = ref(null), shown = ref(false), count = ref(0), failed = ref(false)
let timer, request = 0
function open() {
  shown.value = true
  dialog.value.showModal()
}
async function refresh() {
  if (document.hidden) return
  const current = ++request
  try {
    const [lessons,templates] = await Promise.all([lessonsApi.attention('problem',1,true),templatesApi.attention(true)])
    if (current !== request) return
    count.value = lessons.data.total + (templates.data.total ?? templates.data.length)
    failed.value = false
  } catch { if (current === request) failed.value = true }
}
watch(() => route.path, refresh)
onMounted(() => {
  refresh()
  timer = setInterval(refresh, 60000)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('paged-list-refresh',refresh)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange',refresh)
  window.removeEventListener('paged-list-refresh',refresh)
})
</script>
<style scoped>
.notice-bar {display:flex;justify-content:flex-end;margin-bottom:10px}
.signal {display:flex;align-items:center;gap:8px;border:0;border-radius:18px;background:#b42320;color:white;padding:6px 12px;font-size:13px;font-weight:600;box-shadow:0 0 0 3px #b423201a,0 2px 10px #b4232026}
.signal:hover {background:#921c19}
.signal b {background:white;color:#a31b18;border-radius:14px;padding:0 7px}
dialog {position:fixed;inset:0;margin:auto;width:min(490px,94vw);max-height:85dvh;padding:14px;border:none;border-radius:14px;overflow:auto;color:var(--color-text)}
dialog::backdrop {background:#15283966}
.dismiss {position:absolute;top:14px;right:12px;background:white;border:none;color:#485366;font-size:24px;width:36px}
dialog :deep(.notices) {padding:6px;border:0;margin:0}
dialog :deep(summary) {margin-right:40px}
</style>
