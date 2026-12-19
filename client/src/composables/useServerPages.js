import { computed, onBeforeUnmount, ref, toValue, watch } from 'vue';
import { useIntersectionObserver } from '@vueuse/core';

export function cleanPageFilters(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) =>
    value != null && value !== '' && (!Array.isArray(value) || value.length)));
}

export function useServerPages({ page, pageSize, filters, request, onResult }) {
  const items = ref([]);
  const total = ref(0);
  const loading = ref(true);
  const loadingMore = ref(false);
  const failed = ref(false);
  const sentinel = ref(null);
  const showAll = ref(page.value === 1);
  const limit = computed(() => showAll.value ? 24 : toValue(pageSize));
  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)));
  const showPagination = computed(() => total.value > toValue(pageSize));
  const nextPage = ref(1);
  const hasMore = computed(() => showAll.value && nextPage.value <= totalPages.value);
  let requestId = 0;
  let retryAppend = false;

  async function load(append = false) {
    if (append && (loading.value || loadingMore.value || !hasMore.value)) return;
    const id = ++requestId;
    const requestedPage = append ? nextPage.value : page.value;
    retryAppend = append;
    failed.value = false;
    loading.value = !append;
    loadingMore.value = append;
    try {
      const result = await request({ ...toValue(filters), page: requestedPage, limit: limit.value }, append);
      if (id !== requestId) return;
      total.value = result.total;
      if (requestedPage > totalPages.value) {
        if (!append) page.value = totalPages.value;
        return;
      }
      onResult?.(result, append);
      if (append) {
        const seen = new Set(items.value.map(item => item.id));
        items.value.push(...result.items.filter(item => !seen.has(item.id)));
      } else {
        items.value = result.items;
      }
      nextPage.value = requestedPage + 1;
    } catch {
      if (id !== requestId) return;
      if (!append) items.value = [];
      failed.value = true;
    } finally {
      if (id === requestId) {
        loading.value = false;
        loadingMore.value = false;
      }
    }
  }

  function toggleShowAll() {
    page.value = 1;
    showAll.value = !showAll.value;
  }

  watch(filters, () => { page.value = 1; }, { deep: true, flush: 'sync' });
  watch([filters, page, showAll, limit], () => load(), { deep: true });
  useIntersectionObserver(sentinel, ([entry]) => {
    if (entry?.isIntersecting && !failed.value) load(true);
  }, { rootMargin: '240px' });
  onBeforeUnmount(() => { requestId++; });

  return { items, total, loading, loadingMore, failed, sentinel, hasMore, showAll, totalPages,
    showPagination, toggleShowAll, load, retry: () => load(retryAppend) };
}
