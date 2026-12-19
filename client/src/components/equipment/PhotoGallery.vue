<template>
  <div class="photo-gallery" role="group" aria-label="Фотографии оборудования" tabindex="0"
       @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)"
       v-swipe="photos.length > 1 && {left:['Следующее',()=>step(1)],right:['Предыдущее',()=>step(-1)]}">
    <img :src="getPhotoUrl(photos[index])" :alt="item.name + ' · фото ' + (index+1)" draggable="false">
    <div v-if="photos.length>1" class="controls">
      <button type="button" aria-label="Предыдущее фото" @click="step(-1)">‹</button>
      <span aria-live="polite">{{ index+1 }} / {{ photos.length }}</span>
      <button type="button" aria-label="Следующее фото" @click="step(1)">›</button>
    </div>
  </div>
</template>
<script setup>
import {computed,ref} from 'vue'
import {getPhotoUrl} from '../../config'
import {vSwipe} from '../../composables/swipe'
const props=defineProps({item:{type:Object,required:true}})
const photos=computed(()=>[props.item.photo,...(props.item.extra_photos||[])].filter(Boolean))
const index=ref(0)
function step(delta){index.value=(index.value+delta+photos.value.length)%photos.value.length}
</script>
<style scoped>
.photo-gallery {align-self:start;min-width:0}
img {width:100%;height:clamp(180px,33vh,340px);object-fit:contain;border-radius:10px;background:#f8fafc}
.controls {display:flex;align-items:center;justify-content:center;gap:18px;padding:6px 0;font-size:13px}
button {border:1px solid var(--color-border);border-radius:50%;background:white;color:var(--color-primary);width:40px;height:40px;font-size:24px;line-height:1}
</style>
