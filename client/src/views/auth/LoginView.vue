<template>
  <div class="auth-page">
    <div class="auth-card">
      <div class="auth-header">
        <div class="auth-logo">
          <IconLogo class="logo-icon" />
        </div>
        <h1>Вход в систему</h1>
        <p class="subtitle">Введите свои учетные данные</p>
      </div>

      <div v-if="error" class="error-message">
        <IconAlert class="error-icon" />
        {{ error }}
      </div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label>
            <IconUser class="label-icon" />
            Email
          </label>
          <input
            v-model="email"
            type="email"
            class="form-control"
            placeholder="example@mail.ru"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="login-password">
            <IconLock class="label-icon" />
            Пароль
          </label>
          <div class="password-field">
            <input
              id="login-password"
              v-model="password"
              :type="passwordVisible ? 'text' : 'password'"
              class="form-control"
              placeholder="Введите пароль"
              required
              autocomplete="current-password"
              spellcheck="false"
            />
            <button
              type="button"
              class="password-toggle"
              :aria-label="passwordVisible ? 'Скрыть пароль' : 'Показать пароль'"
              :title="passwordVisible ? 'Скрыть пароль' : 'Показать пароль'"
              aria-controls="login-password"
              @click="passwordVisible = !passwordVisible"
            >
              <IconEyeOff v-if="passwordVisible" aria-hidden="true" />
              <IconEye v-else aria-hidden="true" />
            </button>
          </div>
        </div>

        <button type="submit" class="btn btn-primary" :disabled="loading">
          <IconLogout class="btn-icon" />
          {{ loading ? 'Вход...' : 'Войти' }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/auth.store';
import {
  IconLogo,
  IconUser,
  IconLock,
  IconEye,
  IconEyeOff,
  IconAlert,
  IconLogout
} from '../../components/icons';

const router = useRouter();
const authStore = useAuthStore();

const email = ref('');
const password = ref('');
const passwordVisible = ref(false);
const loading = ref(false);
const error = ref('');

const handleSubmit = async () => {
  if (!email.value || !password.value) {
    error.value = 'Заполните все поля';
    return;
  }

  loading.value = true;
  error.value = '';

  const result = await authStore.login(email.value, password.value);
  loading.value = false;

  if (result.success) {
    await new Promise(resolve => setTimeout(resolve, 200));
    router.push('/');
  } else {
    error.value = result.error;
  }
};
</script>

<style scoped>
.auth-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding-inline: 16px;
  background: var(--color-bg);
}

.auth-card {
  background: white;
  padding: 45px clamp(20px, 9vw, 65px) 100px;
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
  width: 100%;
  max-width: 720px;
  border: 1px solid var(--color-border);
  border-top: 4px solid var(--color-primary);
}

.auth-header {
  text-align: center;
  margin-bottom: 28px;
}

.auth-logo .logo-icon { max-width: 300px; }

.auth-logo {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}

.auth-header h1 {
  font-size: 22px;
  font-weight: 600;
  margin-bottom: 4px;
  color: #1a1a1a;
}

.auth-header .subtitle {
  color: #6c757d;
  font-size: 14px;
  margin: 0;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fce4ec;
  color: #c62828;
  padding: 10px 14px;
  border-radius: 8px;
  margin-bottom: 16px;
  font-size: 14px;
  border: 1px solid #ef9a9a;
}

.error-message .error-icon {
  width: 18px;
  height: 18px;
  stroke: currentColor;
  flex-shrink: 0;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 500;
  color: #495057;
  margin-bottom: 4px;
}

.form-group label .label-icon {
  width: 16px;
  height: 16px;
  stroke: #6c757d;
}

.form-control {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #dce1e8;
  border-radius: 8px;
  font-size: 14px;
  transition: all 0.2s;
  background: #fafbfc;
}

.form-control:focus {
  border-color: var(--color-primary);
  outline: none;
  box-shadow: 0 0 0 3px rgba(var(--color-primary-rgb), 0.12);
  background: white;
}

.form-control::placeholder {
  color: #adb5bd;
}

.password-field {
  position: relative;
}

.password-field .form-control {
  padding-inline-end: 50px;
}

.password-field .form-control::-ms-reveal {
  display: none;
}

.password-toggle {
  position: absolute;
  inset-block: 1px;
  inset-inline-end: 1px;
  display: grid;
  place-items: center;
  width: 44px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #495057;
  cursor: pointer;
}

.password-toggle svg {
  width: 18px;
  height: 18px;
}

.password-toggle:hover,
.password-toggle:focus-visible {
  color: var(--color-primary);
}

.password-toggle:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -3px;
}

.btn {
  width: 100%;
  padding: 10px 16px;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.btn .btn-icon {
  width: 18px;
  height: 18px;
  stroke: currentColor;
}

.btn-primary {
  background: var(--color-primary);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-dark);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
