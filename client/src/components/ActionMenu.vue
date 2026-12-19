<template>
  <button type="button" class="btn btn-outline-secondary action-trigger" :disabled="disabled"
    :popovertarget="id" :aria-label="label || 'Дополнительные действия'" @click.stop="positionMenu">
    <span v-if="label" class="action-label">{{ label }}</span><span v-else aria-hidden="true">···</span>
  </button>
  <Teleport to="body">
    <div :id="id" ref="panel" popover="auto" class="action-panel" style="display: none"
      @beforetoggle="updateVisibility" @toggle="alignMenu" @click.stop="closeAfterAction">
      <slot />
    </div>
  </Teleport>
</template>

<script setup>
import { ref, useId } from 'vue';

defineProps({ disabled: Boolean, label: String });
const id = useId();
const panel = ref(null);

let anchor;
function positionMenu(event) { anchor = event.currentTarget.getBoundingClientRect(); }
function updateVisibility(event) {
  event.currentTarget.style.display = event.newState === 'open' ? 'grid' : 'none';
}
function alignMenu(event) {
  if (event.newState !== "open" || !anchor) return;
  if (!panel.value?.matches(':popover-open')) return;
  const { width, height } = panel.value.getBoundingClientRect();
  const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8));
  const top = anchor.bottom + height + 12 <= window.innerHeight
    ? anchor.bottom + 4
    : Math.max(8, anchor.top - height - 4);
  panel.value.style.left = left + 'px';
  panel.value.style.top = top + 'px';
}

function closeAfterAction(event) {
  if (event.target.closest('button, a[href]')) panel.value.hidePopover();
}
</script>

<style scoped>
.action-trigger { min-width: 36px; min-height: 36px; justify-content: center; padding: 0 8px; font-size: 21px; line-height: 1; }
.action-label { font-size: 14px; }
.action-panel {
  position: fixed; inset: auto; margin: 0; padding: 4px; min-width: 168px;
  max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); overflow: auto;
  background: var(--color-white); color: var(--color-text);
  border: 1px solid var(--color-border); border-radius: 8px; box-shadow: var(--shadow-popover);
}
.action-panel:not(:popover-open) { display: none !important; }
.action-panel:popover-open { display: grid !important; gap: 2px; max-height: min(420px, calc(100dvh - 16px)); }
.action-panel :slotted(button), .action-panel :slotted(a) {
  display: flex; align-items: center; gap: 8px; text-align: start; min-height: 36px; width: auto; white-space: nowrap;
  padding: 6px 10px; border: 0; border-radius: 4px; background: transparent; color: inherit;
}
.action-panel :slotted(button:hover), .action-panel :slotted(a:hover) { background: var(--color-bg); }
.action-panel :slotted(.menu-danger) { color: var(--color-danger); }
</style>
