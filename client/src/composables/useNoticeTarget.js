import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToastStore } from '../stores/toastStore'

export function useNoticeTarget(path, api, open, allowed = () => true) {
  const route = useRoute(), router = useRouter(), toast = useToastStore()
  onMounted(() => {
    watch(() => route.query.notice, async (raw, _, cleanup) => {
      if (!raw || route.path !== path || !allowed()) return
      const id = Number(raw)
      if (!Number.isSafeInteger(id) || id <= 0) return
      let active = true
      cleanup(() => { active = false })
      try {
        const { data } = await api.getById(id)
        if (active) open(data)
      } catch {
        if (active) toast.error('Не удалось открыть запись из уведомления')
      } finally {
        if (active) {
          const query = { ...route.query }
          delete query.notice
          await router.replace({query})
        }
      }
    }, { immediate:true })
  })
}
