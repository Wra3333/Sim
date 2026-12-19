<template>
  <div class="app">
    <Sidebar />
    <div class="main">
      <div class="content-wrapper">
        <NoticeCenter />
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <div class="page-container" :key="$route.path">
              <component :is="Component" />
            </div>
          </transition>
        </router-view>
      </div>
    </div>
    <ToastContainer />
  </div>
</template>

<script setup>
import { onMounted } from 'vue';
import { useAuthStore } from '../../stores/auth.store';
import NoticeCenter from '../NoticeCenter.vue';
import Sidebar from './Sidebar.vue';
import ToastContainer from '../ToastContainer.vue';
import { useUrlSync } from '../../composables/useUrlSync';

const authStore = useAuthStore();
useUrlSync();

onMounted(async () => {
  await authStore.init();
});
</script>

<style scoped>
.app {
  display: flex;
  min-height: 100vh;
}

.main {
  flex: 1;
  margin-left: 0;
  min-width: 0;
  padding: var(--space-6);
  background: var(--color-bg);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  transition: margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.content-wrapper {
  flex: 1;
  min-width: 0;
}

.page-container {
  background: white;
  border-radius: 12px;
  padding: 24px;
  border: 1px solid var(--color-border);
  min-width: 0;
}

.fade-enter-active {
  transition: opacity 0.15s ease;
}

.fade-leave-active {
  transition: none;
}

.fade-enter-from {
  opacity: 0;
}

.fade-enter-to {
  opacity: 1;
}

/* ============================================
   📱 МОБИЛЬНАЯ ВЁРСТКА
   ============================================ */
@media (max-width: 768px) {
  .main {
    padding: 16px;
    padding-bottom: 80px;   /* ← отступ под нижнюю панель (64px + запас) */
  }

  .page-container {
    padding: 16px;
  }
}

@media (max-width: 480px) {
  .main {
    padding: 12px;
    padding-bottom: 74px;   /* ← панель 58px + запас */
  }

  .page-container {
    padding: 14px;
  }
}

/* Учёт безопасной зоны iPhone (notch) */
@supports (padding-bottom: env(safe-area-inset-bottom)) {
  @media (max-width: 768px) {
    .main {
      padding-bottom: calc(80px + env(safe-area-inset-bottom));
    }
  }

  @media (max-width: 480px) {
    .main {
      padding-bottom: calc(74px + env(safe-area-inset-bottom));
    }
  }
}
</style>