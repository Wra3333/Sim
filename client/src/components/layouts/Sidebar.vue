<template>
  <!-- ТРИГГЕР (только десктоп) -->
  <div
    class="sidebar-trigger"
    @mouseenter="showSidebar"
  ></div>

  <aside
    class="sidebar"
    :class="{ 'sidebar-hidden': !sidebarVisible }"
    @mouseenter="showSidebar"
    @mouseleave="hideSidebar"
  >
    <!-- ============================== -->
    <!-- ДЕСКТОП                         -->
    <!-- ============================== -->
    <template v-if="!isMobile">
      <div class="logo">
        <router-link to="/" exact-active-class="active" class="logo-link">
          <IconLogo />
        </router-link>
      </div>

      <nav class="nav" @click="releaseLinkFocus">
        <router-link v-for="item in menu.filter(link => !hiddenLinks.includes(link.path))"
          :key="item.path" :to="item.path" class="nav-link" exact-active-class="active">
          <span class="icon"><component :is="item.icon" /></span>
          <span class="nav-text">{{ item.title }}</span>
        </router-link>
        <button class="nav-link customize" title="Настроить меню" aria-label="Настроить меню" type="button" @click="menuDialog.showModal()">
          <span class="icon"><IconMore /></span>
        </button>
      </nav>
      <Teleport to="body">
        <dialog ref="menuDialog" class="menu-settings" @click.self="menuDialog.close()">
          <section>
            <h3>Разделы меню</h3>
            <label v-for="item in menu" :key="item.path">
              <input type="checkbox" :checked="!hiddenLinks.includes(item.path)" @change="toggleLink(item.path)">
              {{ item.title }}
            </label>
            <footer><button class="btn btn-outline-secondary" @click="hiddenLinks=[]">Показать все</button>
              <button class="btn btn-primary" @click="menuDialog.close()">Готово</button></footer>
          </section>
        </dialog>
      </Teleport>

      <div class="user">
        <button class="avatar" type="button" title="Изменить фото" @click="avatarDialog.showModal()">
          <img v-if="avatar" :src="avatar" alt="Фото профиля" /><IconUser v-else />
        </button>

        <div class="user-info">
          <div class="name" :title="authStore.user?.name || 'Пользователь'">
            {{ truncate(authStore.user?.name || 'Пользователь', 18) }}
          </div>
          <div class="role" :title="authStore.user?.email || 'email@example.com'">
            {{ truncate(authStore.user?.email || 'email@example.com', 22) }}
          </div>
          <div class="role-badge">{{ roleLabel }}</div>
        </div>
        <div class="user-actions">
          <router-link
            v-if="authStore.isAdmin"
            to="/users"
            class="icon-btn"
            title="Создать пользователя"
          >
            <IconPlus />
          </router-link>
          <button
            class="icon-btn"
            @click="handleLogout"
            :disabled="loggingOut"
            title="Выйти"
          >
            <IconLogout />
          </button>
        </div>
      </div>

      <!-- 💡 ПОДСКАЗКА ПРО ESCAPE -->
      <div class="sidebar-hint">
        Нажмите <kbd>Esc</kbd>, чтобы закрепить
      </div>
    </template>

    <!-- ============================== -->
    <!-- МОБИЛКА — НИЖНЯЯ ПАНЕЛЬ         -->
    <!-- ============================== -->
    <template v-else>
      <nav class="bottom-bar">
        <router-link to="/equipment" class="bottom-link" active-class="active">
          <span class="icon"><IconEquipment /></span>
          <span class="nav-text">Оборудование</span>
        </router-link>

        <router-link to="/templates" class="bottom-link" active-class="active">
          <span class="icon"><IconTemplates /></span>
          <span class="nav-text">Шаблоны</span>
        </router-link>

        <router-link to="/lessons" class="bottom-link" active-class="active">
          <span class="icon"><IconLessons /></span>
          <span class="nav-text">Занятия</span>
        </router-link>

        <button
          class="bottom-link more-btn"
          :class="{ active: moreOpen }"
          @click="openMore"
          type="button"
        >
          <span class="icon"><IconMore /></span>
          <span class="nav-text">Ещё</span>
        </button>
      </nav>
    </template>
  </aside>

  <!-- ============================== -->
  <!-- ДИАЛОГОВОЕ ОКНО "ЕЩЁ"           -->
  <!-- ============================== -->
        <dialog ref="avatarDialog" class="photo-dialog" @click.self="avatarDialog.close()">
          <h3>Фото профиля</h3>
          <img v-if="avatar" :src="avatar" alt="Фото профиля">
          <p>Фото сохранится в этом браузере.</p>
          <input type="file" accept="image/png,image/jpeg,image/webp" @change="setPhoto">
          <p role="alert">{{ photoError }}</p>
          <button v-if="avatar" class="btn btn-outline-danger" @click="avatar = ''">Удалить фото</button>
          <button class="btn btn-primary" @click="avatarDialog.close()">Готово</button>
        </dialog>
  <SidebarMoreModal :avatar="avatar" @photo="avatarDialog.showModal()"
    :open="moreOpen"
    :logging-out="loggingOut"
    @close="closeMore"
    @logout="handleLogout"
  />
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import IconLogo from '../icons/IconLogo.vue';
import SidebarMoreModal from '../sidebar/SidebarMoreModal.vue';
import {
  IconDashboard,
  IconEquipment,
  IconRepairs,
  IconTemplates,
  IconLessons,
  IconAnalytics,
  IconBook,
  IconLogs,
  IconUser,
  IconPlus,
  IconLogout,
  IconMore
} from '../icons';

const authStore = useAuthStore();
import { useStorage } from '@vueuse/core'
const menuDialog = ref(null)
const hiddenLinks = useStorage(computed(() => 'sidebar-hidden-' + authStore.user?.id), [])
const menu = computed(() => [
  ['/', 'Дашборд', IconDashboard], ['/equipment','Оборудование',IconEquipment],
  ['/repairs','Неисправности',IconRepairs], ['/lessons','Занятия',IconLessons],
  ['/templates','Шаблоны',IconTemplates], ['/analytics','Аналитика',IconAnalytics],
  ['/docs','Документация',IconBook],
  ...(authStore.isAdmin ? [['/logs','Журнал',IconLogs],['/backups','Резервные копии',IconLogs],['/users','Пользователи',IconUser]] : [])
].map(([path,title,icon]) => ({path,title,icon})))
function toggleLink(path) {
  hiddenLinks.value = hiddenLinks.value.includes(path) ? hiddenLinks.value.filter(p=>p!==path) : [...hiddenLinks.value,path]
}
const avatarDialog = ref(null), photoError = ref('');
const avatar = ref(localStorage.getItem('avatar-' + authStore.user?.id) || '');
async function setPhoto(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  photoError.value = '';
  try {
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10485760) throw Error();
    const image = await createImageBitmap(file);
    const size = Math.min(image.width,image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,256,256);
    image.close();
    avatar.value = canvas.toDataURL('image/jpeg',0.88);
  } catch { photoError.value = 'Выберите PNG, JPEG или WebP до 10 МБ.'; }
}
watch(avatar, value => {
  try { localStorage.setItem('avatar-' + authStore.user.id,value); }
  catch { photoError.value = 'Не удалось сохранить фото в браузере.'; }
});
const router = useRouter();
const route = useRoute();
const uiStore = useUiStore();

const loggingOut = ref(false);
const moreOpen = ref(false);
const isMobile = ref(window.innerWidth <= 768);

const sidebarVisible = computed(() => uiStore.sidebar.visible);

const showSidebar = () => uiStore.showSidebar();
const hideSidebar = () => uiStore.hideSidebar();
const toggleSidebar = () => uiStore.toggleSidebar();

const openMore = () => { moreOpen.value = true; };
const closeMore = () => { moreOpen.value = false; };

const releaseLinkFocus = event => {
  if (event.detail > 0 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    event.target.closest('a[href]')?.blur();
  }
};

const roleLabel = computed(() => {
  const labels = {
    admin: 'Администратор',
    methodist: 'Методист',
    lab_assistant: 'Лаборант',
    technician: 'Техник'
  };
  return labels[authStore.role] || '';
});

const truncate = (str, max) => {
  if (!str) return '';
  return str.length <= max ? str : str.slice(0, max) + '...';
};

const handleLogout = async () => {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    await authStore.logout();
  } catch (e) {
    console.error('❌ [Sidebar] Ошибка logout:', e);
  } finally {
    loggingOut.value = false;
    closeMore();
    router.push('/login');
  }
};

const handleResize = () => {
  isMobile.value = window.innerWidth <= 768;
  if (!isMobile.value) closeMore();
};

// Закрываем модалку при смене маршрута
watch(() => route.fullPath, () => { moreOpen.value = false; });

// 💡 Escape закрепляет сайдбар (он перестаёт скрываться при уходе мыши)
const handleKeydown = (e) => {
  if (e.key === 'Escape') {
    if (moreOpen.value) {
      e.preventDefault();
      closeMore();
    } else if (!isMobile.value) {
      e.preventDefault();
      toggleSidebar(); // <-- ЗАКРЕПЛЕНИЕ САЙДБАРА
    }
  }
};

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleResize);
  if (isMobile.value) uiStore.showSidebar();
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
/* ============================================
   ТРИГГЕР (десктоп)
   ============================================ */
.sidebar-trigger {
  position: fixed;
  top: 0;
  left: 0;
  width: 16px;
  height: 100vh;
  z-index: 999;
  cursor: pointer;
  background: transparent;
  transition: background 0.2s;
}
.sidebar-trigger:hover { background: rgba(var(--color-primary-rgb), 0.08); }

/* ============================================
   САЙДБАР (десктоп)
   ============================================ */
.sidebar {
  width: 260px;
  height: 100vh;
  height: 100dvh;
  align-self: flex-start;
  background: var(--color-white);
  color: var(--color-text);
  display: flex;
  flex-direction: column;
  padding: 24px 16px;
  flex-shrink: 0;
  /* Плавный переход для ширины, паддингов и прозрачности */
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              padding 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              opacity 0.2s ease-in-out;
  box-shadow: 2px 0 12px rgba(38, 51, 66, 0.08);
  overflow: hidden; /* Обрезаем всё, что не влезает */
  position: sticky;
  top: 0;
  z-index: 10;
}

.sidebar-hidden {
  width: 0;
  padding: 24px 0; /* Убираем горизонтальные паддинги */
  box-shadow: none;
  opacity: 0;
}

/* Скрываем контент внутри при закрытии, чтобы он не "дергался" */
.sidebar-hidden > * {
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.1s ease-out, visibility 0.1s;
}

/* Фиксируем внутренние блоки, чтобы они не сжимались */
.logo,
.nav,
.user,
.sidebar-hint {
  min-width: 228px; /* 260 (ширина) - 32 (паддинги) */
  flex-shrink: 0;
}

/* Лого */
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 0 16px 0;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 20px;
}
.logo-link {
  display: block;
  width: 100%;
  padding: 12px 9px;
  border-radius: 10px;
  background: #ffffff;
  text-decoration: none;
}

/* Навигация */
.nav {
  flex: 1;
  display: flex;
  flex-flow: column nowrap;
  min-height: 0;
  gap: 2px;
  overflow: auto;
  overscroll-behavior-y: contain;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  color: var(--color-text-secondary);
  text-decoration: none;
  transition: background 0.2s, color 0.2s, box-shadow 0.2s;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  width: 100%;
}
.nav-link:hover { background: var(--color-bg); color: var(--color-text); }
.nav-link.active {
  background: var(--color-primary-light);
  color: var(--color-primary-dark);
}
.nav-link .icon {
  width: 24px; height: 24px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.nav-link .icon, .bottom-link .icon { color: var(--color-brand-icon); }
.nav-link .icon :deep(svg) { stroke: currentColor; width: 20px; height: 20px; }
.nav-link:focus-visible, .bottom-link:focus-visible { outline-offset: -2px; }
.nav-link.active .icon { color: var(--color-primary); }
.nav-link.active .icon :deep(svg) { stroke-width: 2.5px; }

/* Пользователь */
.user {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid var(--color-border);
  margin-top: auto;
  min-height: 60px;
}
.avatar {
  width: 54px; height: 54px;
  background: var(--color-bg);
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; color: var(--color-text);
}
.avatar :deep(svg) { stroke: currentColor; width: 20px; height: 20px; }

.user-info { flex: 1; min-width: 0; overflow: hidden; }
.name {
  font-size: 14px; font-weight: 600; color: var(--color-text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  max-width: 120px;
}
.role {
  font-size: 12px; color: var(--color-text-secondary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  max-width: 120px;
}
.role-badge {
  font-size: 10px; color: var(--color-text-secondary);
  background: var(--color-bg);
  padding: 1px 6px; border-radius: 6px;
  display: inline-block; margin-top: 2px;
  text-transform: uppercase; letter-spacing: 0.3px;
}
.user-actions { display: flex; gap: 4px; flex-shrink: 0; align-items: center; }

.icon-btn {
  background: var(--color-bg);
  border: none;
  color: var(--color-text-secondary);
  width: 32px; height: 32px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
  display: flex; align-items: center; justify-content: center;
  padding: 0;
  text-decoration: none;
}
.icon-btn:hover:not(:disabled) { background: var(--color-primary-light); color: var(--color-primary-dark); }
.icon-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.icon-btn :deep(svg) { stroke: currentColor; width: 18px; height: 18px; }

/* Скрываем нижнюю панель на десктопе */
.bottom-bar { display: none; }

/* ============================================
   ПОДСКАЗКА ДЛЯ КЛАВИШИ ESCAPE
   ============================================ */
.sidebar-hint {
  margin-top: 16px;
  padding: 10px 12px;
  background: var(--color-bg);
  border-radius: 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
  text-align: center;
  line-height: 1.4;
  border: 1px solid var(--color-border);
  white-space: nowrap;
}

.sidebar-hint kbd {
  display: inline-block;
  padding: 2px 6px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 11px;
  font-weight: 600;
  color: #1f2937;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  border-bottom-width: 2px;
  border-radius: 4px;
  box-shadow: 0 1px 1px rgba(0, 0, 0, 0.1);
  margin: 0 2px;
  line-height: 1;
}

/* ============================================
   📱 МОБИЛЬНАЯ ВЕРСИЯ
   ============================================ */
@media (max-width: 768px) {
  .sidebar-trigger { display: none; }

  .sidebar {
    position: fixed;
    bottom: 0; left: 0; right: 0; top: auto;
    width: 100%;
    min-height: 0;
    height: 64px;
    padding: 0;
    flex-direction: row;
    align-items: center;
    justify-content: space-around;
    transform: none;
    box-shadow: 0 -2px 12px rgba(38, 51, 66, 0.08);
    border-top: 1px solid var(--color-border);
    z-index: 1000;
    overflow: hidden;
    opacity: 1; /* Сбрасываем прозрачность с десктопа */
  }
  .sidebar-hidden {
    width: 100%;
    height: 64px;
    padding: 0;
    transform: none;
    box-shadow: 0 -2px 12px rgba(38, 51, 66, 0.08);
    overflow: hidden;
    opacity: 1; /* На мобилках панель всегда видима */
  }
  .sidebar-hidden > * {
    opacity: 1;
    visibility: visible;
  }

  .sidebar-hint {
    display: none; /* Скрываем подсказку на мобилках */
  }

  .logo, .nav, .user {
    min-width: 0; /* Сбрасываем фиксированную ширину для мобилок */
  }

  .bottom-bar {
    display: flex;
    flex-direction: row;
    flex: 1;
    height: 100%;
    align-items: center;
    justify-content: space-around;
    width: 100%;
    min-width: 0; /* Сбрасываем фиксированную ширину */
  }

  .bottom-link {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 2px;
    padding: 6px 2px;
    height: 100%;
    background: transparent;
    border: none;
    cursor: pointer;
    font-family: inherit;
    color: var(--color-text-secondary);
    text-decoration: none;
    font-size: 10px;
    font-weight: 500;
    text-align: center;
    line-height: 1.1;
    position: relative;
    transition: background 0.2s, color 0.2s;
    min-width: 0;
  }
  .bottom-link:hover { background: var(--color-bg); color: var(--color-text); }
  .bottom-link.active { background: var(--color-primary-light); color: var(--color-primary-dark); }
  .bottom-link.active::before {
    content: '';
    position: absolute;
    top: 0; left: 50%;
    transform: translateX(-50%);
    width: 24px; height: 3px;
    background: var(--color-primary);
    border-radius: 0 0 3px 3px;
  }
  .bottom-link .icon {
    width: 22px; height: 22px;
    display: flex; align-items: center; justify-content: center;
  }
  .bottom-link .icon :deep(svg) { stroke: currentColor; width: 20px; height: 20px; }
  .bottom-link.active .icon :deep(svg) { stroke-width: 2.5px; }
  .bottom-link .nav-text {
    font-size: 10px;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }
}

/* ============================================
   📱 ОЧЕНЬ УЗКИЕ ЭКРАНЫ
   ============================================ */
@media (max-width: 480px) {
  .sidebar,
  .sidebar-hidden { height: 58px; }

  .bottom-link { font-size: 9px; padding: 4px 1px; }
  .bottom-link .icon { width: 20px; height: 20px; }
  .bottom-link .icon :deep(svg) { width: 18px; height: 18px; }
  .bottom-link .nav-text { font-size: 9px; }
  .bottom-link.active::before { width: 20px; height: 2px; }
}

/* ============================================
   БЕЗОПАСНАЯ ЗОНА iPhone (notch)
   ============================================ */
@supports (padding-bottom: env(safe-area-inset-bottom)) {
  @media (max-width: 768px) {
    .sidebar {
      height: calc(64px + env(safe-area-inset-bottom));
      padding-bottom: env(safe-area-inset-bottom);
    }
  }
}

.user .avatar {width:56px;height:56px;overflow:hidden;border:1px solid var(--color-border);padding:0}
.avatar img {width:100%;height:100%;object-fit:cover}
.photo-dialog {margin:auto;padding:20px;border:0;border-radius:14px;width:min(92vw,400px);color:var(--color-text)}
.photo-dialog::backdrop {background:#142a4266}
.photo-dialog img {display:block;width:140px;border-radius:50%;margin:14px auto}
.photo-dialog input {max-width:100%}
.photo-dialog button {margin:5px}

.nav-link.customize {justify-content:center;align-self:center;flex:none;width:46px;height:30px;padding:0;margin:5px auto;border:1px solid var(--color-border);border-radius:16px;background:var(--color-bg)}
.nav-link.customize .icon {transform:rotate(90deg)}
.nav-link.customize:hover {background:var(--color-primary-light);border-color:var(--color-primary)}
.menu-settings {margin:auto;padding:0;border:0;border-radius:14px;width:min(360px,94vw);max-height:88dvh;color:var(--color-text)}
.menu-settings::backdrop {background:#15283966}
.menu-settings section {padding:20px}
.menu-settings h3 {font-size:18px}
.menu-settings label,.menu-settings footer {display:flex;align-items:center;gap:10px;padding-block:6px}
.menu-settings footer {margin-top:12px;justify-content:space-between}
</style>
