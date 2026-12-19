<template>
  <figure class="column-chart" :aria-label="title">
    <figcaption>{{ title }}</figcaption>
    <p v-if="!items.length" class="chart-empty">Нет данных за выбранный период</p>
    <div v-else class="chart-body">
      <div class="chart-scale" aria-hidden="true">
        <span v-for="tick in ticks" :key="tick">{{ formatCount(tick) }}</span>
      </div>
      <div class="chart-scroll" tabindex="0" role="group" :aria-label="title">
        <div class="chart-plot">
          <div class="chart-grid" aria-hidden="true">
            <span v-for="tick in ticks" :key="tick"></span>
          </div>
          <ul class="chart-columns" :class="{ 'chart-columns-compact': compact }">
            <li v-for="item in items" :key="item.id ?? item.label" class="chart-column">
              <div class="chart-column-area" :style="{ '--bar-height': (item.count / ticks[0]) * 100 + '%' }">
                <strong class="chart-value">{{ formatCount(item.count) }}</strong>
                <span class="chart-bar" aria-hidden="true"></span>
              </div>
              <span class="chart-label">{{ item.label }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </figure>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  title: { type: String, required: true },
  items: { type: Array, required: true },
  compact: Boolean
});

const formatCount = new Intl.NumberFormat('ru-RU').format;
const ticks = computed(() => {
  const target = Math.max(1, ...props.items.map(item => item.count)) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, target)));
  const step = [1, 2, 2.5, 5, 10]
    .map(multiplier => Math.ceil(multiplier * magnitude))
    .find(value => value >= target);
  return [4, 3, 2, 1, 0].map(multiplier => multiplier * step);
});
</script>

<style scoped>
.column-chart {
  --plot-height: 156px;
  --plot-top: 23px;
  min-width: 0;
  margin: 0;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.column-chart figcaption {
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 600;
}

.chart-empty {
  margin: 8px 0 0;
  color: #65717e;
  font-size: 13px;
}

.chart-body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
}

.chart-scale,
.chart-grid {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: var(--plot-height);
}

.chart-scale {
  margin-top: var(--plot-top);
  text-align: right;
  font-size: 11px;
  line-height: 0;
  color: #65717e;
  font-variant-numeric: tabular-nums;
}

.chart-scroll { overflow-x: auto; }
.chart-scroll:focus-visible { outline: 2px solid var(--color-primary); outline-offset: -2px; }

.chart-plot {
  position: relative;
  width: max-content;
  min-width: 100%;
  padding-top: var(--plot-top);
}

.chart-grid {
  position: absolute;
  inset: var(--plot-top) 0 auto;
  pointer-events: none;
}

.chart-grid span { border-top: 1px solid var(--color-border); }

.chart-columns {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chart-column {
  position: relative;
  flex: 1 1 116px;
  min-width: 116px;
  padding: 0 6px 6px;
  text-align: center;
}

.chart-columns-compact .chart-column {
  flex-basis: 64px;
  min-width: 64px;
}

.chart-column-area {
  position: relative;
  height: var(--plot-height);
}

.chart-value,
.chart-bar {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
}

.chart-value {
  bottom: calc(var(--bar-height) + 4px);
  color: var(--color-primary-dark);
  font-size: 12px;
  line-height: 1.25;
  white-space: nowrap;
}

.chart-bar {
  bottom: 0;
  width: min(44px, 70%);
  height: var(--bar-height);
  border-radius: 5px 5px 0 0;
  background: var(--color-primary);
}

.chart-label {
  display: block;
  max-width: 18ch;
  margin: 7px auto 0;
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
</style>
