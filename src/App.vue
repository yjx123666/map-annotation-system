<script setup lang="ts">
import MapView from '@/components/MapView.vue'
import ToolBar from '@/components/ToolBar.vue'
import PropertyPanel from '@/components/PropertyPanel.vue'
import LayerPanel from '@/components/LayerPanel.vue'
</script>

<template>
  <div class="app">
    <ToolBar />
    <div class="main">
      <MapView />
      <LayerPanel />
      <PropertyPanel />
    </div>
  </div>
</template>

<style scoped>
.app {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.main {
  flex: 1;
  position: relative;
  overflow: hidden;
}
</style>
