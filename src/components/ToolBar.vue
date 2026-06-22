<script setup lang="ts">
import { toGeoJSON, annotations } from '@/stores/annotationStore'

/** 导出 GeoJSON */
function exportGeoJSON() {
  const data = toGeoJSON()
  if (data.features.length === 0) {
    alert('没有标注数据可导出')
    return
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `annotations-${new Date().toISOString().slice(0, 10)}.geojson`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="toolbar">
    <div class="toolbar-left">
      <span class="logo">🗺️ 地图标注系统</span>
    </div>
    <div class="toolbar-right">
      <span class="count">共 {{ annotations.size }} 个标注</span>
      <button class="tool-btn" @click="exportGeoJSON" title="导出 GeoJSON">
        📥 导出
      </button>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  height: 48px;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  flex-shrink: 0;
  z-index: 1200;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo {
  font-size: 16px;
  font-weight: 700;
  color: #1a73e8;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.count {
  font-size: 13px;
  color: #888;
}

.tool-btn {
  padding: 6px 14px;
  background: #1a73e8;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.tool-btn:hover {
  background: #1557b0;
}

/* 深色模式 */
:global([data-theme='dark']) .toolbar {
  background: #1a1a1a;
  border-bottom-color: #333;
}

:global([data-theme='dark']) .logo {
  color: #4da6ff;
}

:global([data-theme='dark']) .count {
  color: #888;
}

:global([data-theme='dark']) .tool-btn {
  background: #1a73e8;
}

:global([data-theme='dark']) .tool-btn:hover {
  background: #4da6ff;
}
</style>
