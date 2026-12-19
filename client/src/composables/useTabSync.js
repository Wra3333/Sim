// src/composables/useTabSync.js
import { onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { tabSync } from '../utils/tabSync';

export function useTabSync() {
  const router = useRouter();
  const authStore = useAuthStore();
  const paginatedRoutes = new Set(['/', '/lessons', '/templates', '/repairs', '/analytics', '/logs']);
  const refreshPagedList = () => window.dispatchEvent(new Event('paged-list-refresh'));

  const refreshEquipmentPage = () => {
    window.dispatchEvent(new Event('equipment-list-refresh'));
  };

  let unsubscribe = null;
  let lastRefresh = Date.now();
  const MIN_REFRESH_INTERVAL = 30000; // 30 секунд

  // ============================================
  //  ОБРАБОТКА СООБЩЕНИЙ ИЗ ДРУГИХ ВКЛАДОК
  // ============================================
  const handleMessage = async (msg) => {
    const { type } = msg;
    if (!type) return;

    if (router.currentRoute.value.path === '/equipment' && /^(equipment|repair):/.test(type)) {
      refreshEquipmentPage();
      return;
    }

    if (paginatedRoutes.has(router.currentRoute.value.path) && /^(equipment|repair|lesson|template):/.test(type)) {
      refreshPagedList();
      return;
    }

    switch (type) {
      // ---------- АВТОРИЗАЦИЯ ----------
      case 'auth:login':
        if (!authStore.isAuthenticated) {
          await authStore.init();
        }
        break;

      case 'auth:logout':
        if (authStore.isAuthenticated) {
          authStore.token = null;
          authStore.user = null;
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          router.push('/login');
        }
        break;
    }
  };

  // ============================================
  //  ОБНОВЛЕНИЕ ПРИ ВОЗВРАТЕ ВО ВКЛАДКУ
  // ============================================
  const refreshOnReturn = async () => {
    if (document.visibilityState !== 'visible') return;

    const now = Date.now();
    if (now - lastRefresh < MIN_REFRESH_INTERVAL) return;
    lastRefresh = now;

    if (!authStore.isAuthenticated) return;
    if (router.currentRoute.value.path === '/equipment') {
      refreshEquipmentPage();
      return;
    }

    if (paginatedRoutes.has(router.currentRoute.value.path)) {
      refreshPagedList();
      return;
    }


  };

  // ============================================
  //  FALLBACK: storage event (для logout и app_state)
  // ============================================
  const handleStorage = (e) => {
    // Logout в другой вкладке
    if (e.key === 'accessToken' && !e.newValue) {
      if (authStore.isAuthenticated) {
        authStore.token = null;
        authStore.user = null;
        router.push('/login');
      }
    }
  };

  // ============================================
  //  LIFECYCLE
  // ============================================
  onMounted(() => {
    tabSync.init();
    unsubscribe = tabSync.subscribe(handleMessage);

    document.addEventListener('visibilitychange', refreshOnReturn);
    window.addEventListener('focus', refreshOnReturn);
    window.addEventListener('storage', handleStorage);
  });

  onBeforeUnmount(() => {
    if (unsubscribe) unsubscribe();

    document.removeEventListener('visibilitychange', refreshOnReturn);
    window.removeEventListener('focus', refreshOnReturn);
    window.removeEventListener('storage', handleStorage);
  });
}