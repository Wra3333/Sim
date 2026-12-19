import { onBeforeUnmount, onMounted } from 'vue';

const interactive = 'input, textarea, select, button, a[href], summary, [contenteditable], [role="button"], [role="combobox"], [role="option"], [role="tab"]';

export function useFormShortcut({ open, close, visible, canOpen, blocked }) {
  const toggle = () => {
    if (blocked()) return false;
    if (visible.value) {
      close();
      return true;
    } else if (canOpen.value) {
      open();
      return true;
    }
    return false;
  };

  const onKeydown = event => {
    if (event.key !== 'Enter' || event.defaultPrevented || event.repeat || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest(interactive)) return;
    if (toggle()) event.preventDefault();
  };

  onMounted(() => document.addEventListener('keydown', onKeydown));
  onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
  return toggle;
}
