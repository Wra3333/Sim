<template>
  <section ref="container" class="workspace">
    <div v-if="settingsOpen" class="settings" id="dashboard-settings">
      <p>Перемещайте панели за верхнюю ручку, меняйте размер за нижний угол.</p>
      <div class="choices">
        <label v-for="item in widgets" :key="item.id">
          <input type="checkbox" :checked="!hidden.includes(item.id)" @change="toggle(item.id)">
          {{ item.title }}
        </label>
      </div>
      <button type="button" class="btn btn-outline-secondary btn-sm" @click="reset">Восстановить раскладку «{{ roleName }}»</button>
    </div>
    <div :key="revision" ref="root" class="grid-stack">
      <div v-for="item in visible" :key="item.id" :gs-id="item.id" class="grid-stack-item"
        :gs-x="layout[item.id]?.x" :gs-y="layout[item.id]?.y"
        :gs-min-w="item.small ? 1 : Math.min(columns, 2)" :gs-min-h="item.minHeight || (item.small ? 2 : 3)"
        :gs-w="layout[item.id]?.w || defaultWidth(item)"
        :gs-h="layout[item.id]?.h || (width < 520 && item.mobileHeight) || item.height || 2">
        <div class="grid-stack-item-content widget">
          <div class="grip" role="button" tabindex="0" :aria-label="'Переместить ' + item.title + '. Стрелки для перемещения, Shift и стрелки для размера'"
              @keydown="adjust($event,item.id)" :title="'Переместить: ' + item.title"><span></span></div>
          <div class="widget-body"><slot :name="item.id" /></div>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useElementSize, useStorage } from '@vueuse/core';
import { GridStack } from 'gridstack';
import 'gridstack/dist/gridstack.min.css';

const props = defineProps({ widgets:Array, technician:Boolean, settingsOpen:Boolean, roleName:String, userId:[Number,String] });
const container = ref(null), root = ref(null);
const { width } = useElementSize(container);
const columns = computed(() => width.value >= 1280 ? 8 : width.value >= 720 ? 4 : width.value >= 300 ? 2 : 1);
function defaultWidth(item) {
  if (!item.small) return columns.value === 8 ? 4 : Math.min(columns.value, 2)
  return 1
}
const storageKey = 'dashboard-v2-' + props.userId;
const previous = useStorage('dashboard-v1-' + props.userId, null);
const legacy = typeof previous.value === 'string' ? (() => {
  try { return JSON.parse(previous.value); } catch { return null; }
})() : previous.value;
const hidden = useStorage(storageKey + '-hidden', [
  ...(legacy?.hidden || []), ...(legacy?.stats === false ? props.widgets.filter(w=>w.small).map(w=>w.id) : [])
]);
const layouts = useStorage(storageKey + '-layouts', {});
const defaults = () => props.widgets.filter(w => w.hiddenByDefault).map(w => w.id)
if (!legacy && !Object.keys(layouts.value).length && !localStorage.getItem(storageKey+'-custom')) {
  hidden.value = defaults()
}
const layout = computed(() => {
  const saved = layouts.value[columns.value]
  if (saved || columns.value !== 8) return saved || {}
  if (layouts.value[4]) {
    return Object.fromEntries(Object.entries(layouts.value[4]).map(([id,p]) =>
      [id, {...p, x:p.x * 2, w:p.w * 2}]))
  }
  const technician = props.technician
  const positions = {
    notifications: { x:0, y:0, w:4, h:3 },
    [technician ? 'repairs' : 'upcoming']: { x:0, y:3, w:4 },
    health: { x:4, y:2, w:2, h:3 },
    reports: { x:6, y:2, w:2, h:3 },
    totals: { x:4, y:5, w:4, h:2 },
    device: { x:4, y:7, w:4, h:5 }
  }
  const counters = ['requests','lessons','templates','equipment']
  counters.forEach((id,i) => {
    positions[id] = { x:4+i, y:0, w:1, h:2 }
  })
  if (!technician) positions.repairs = { x:4, y:12, w:4 }
  return positions
});
const visible = computed(() => props.widgets.filter(w => !hidden.value.includes(w.id)));
const revision = ref(0);
let grid;
function dispose() {
  grid?.destroy(false);
  grid = null;
}
function save() {
  const positions = {};
  for (const { id,x,y,w,h } of grid.engine.nodes) positions[id] = {x,y,w,h};
  layouts.value[columns.value] = positions;
}
function adjust(event,id) {
  const direction = { ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1] }[event.key];
  if (!direction || !grid) return;
  event.preventDefault();
  const node = grid.engine.nodes.find(n=>n.id === id);
  if (!node) return;
  const [dx,dy] = direction;
  grid.update(node.el,event.shiftKey
    ? {w:Math.max(1,node.w+dx), h:Math.max(node.minH || 1,node.h+dy)}
    : {x:Math.max(0,node.x+dx), y:Math.max(0,node.y+dy)});
}
function toggle(id) {
  dispose();
  localStorage.setItem(storageKey+'-custom','1');
  hidden.value = hidden.value.includes(id) ? hidden.value.filter(key=>key!==id) : [...hidden.value,id];
  revision.value++;
}
function reset() {
  dispose();
  layouts.value = {};
  hidden.value = defaults();
  revision.value++;
}
watch(columns, () => { dispose(); revision.value++; }, {flush:'sync'});
watch(root, el => {
  if (!el) return;
  grid = GridStack.init({
    column:columns.value, cellHeight:62, margin:6, handle:'.grip',
    animate:true, alwaysShowResizeHandle:true, resizable:{handles:'se'},
    draggable:{handle:'.grip',scroll:true}
  },el);
  grid.on('change',save);
}, {flush:'post'});
onBeforeUnmount(dispose);
</script>
<style scoped>
.workspace { min-width:0; }
.settings {margin:0 0 10px;font-size:14px}
.settings {padding:12px 16px;border:1px solid var(--color-border);border-radius:10px;background:#f8fafc}
.settings p {margin:12px 0;color:var(--color-text-secondary)}
.choices {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px;margin-bottom:14px}
.choices label {display:flex;align-items:center;gap:7px}
.widget {background:white;border:1px solid var(--color-border);border-radius:12px;box-shadow:0 2px 6px #192d4410;display:flex;flex-direction:column;overflow:hidden!important}
.grip {cursor:grab;display:grid;place-items:center;flex:0 0 19px;touch-action:none;user-select:none}
.grip span {width:36px;height:5px;border-block:1px solid #b6c1cb}
.grip:hover span {border-color:var(--color-primary)}
.grip:active {cursor:grabbing}
.widget-body {container-type:inline-size;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;padding-bottom:7px}
.grid-stack :deep(.ui-resizable-se){touch-action:none;opacity:.55}
.grid-stack :deep(.grid-stack-placeholder > .placeholder-content){background:var(--color-primary-light);border-radius:12px}
@media(max-width:768px){.grip{flex-basis:26px}.choices label{min-height:34px}}
@container (max-width:360px) {
  .widget-body :deep(.section-header), .widget-body :deep(.recent-item), .widget-body :deep(.health-content) {flex-wrap:wrap;gap:6px}
  .widget-body :deep(.recent-item .item-content) {min-width:0}
}
</style>
