<template>
  <img class="center-logo" :src="logoUrl"
    alt="Аккредитационно-симуляционный центр" width="1401" height="396" />
</template>

<script setup>
import logoUrl from '../../assets/simulation-center-logo.svg?url&no-inline';
</script>

<style scoped>
.center-logo { display: block; width: 100%; height: auto; }
</style>
