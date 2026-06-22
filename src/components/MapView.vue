<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import '@geoman-io/leaflet-geoman-free'
import {
  annotations,
  layers,
  selectedId,
  addAnnotation,
  updateAnnotationGeometry,
  selectAnnotation,
  openNewPanel,
} from '@/stores/annotationStore'
import type { Annotation, AnnotationType, TileLayerConfig } from '@/types'

// ── 底图配置 ──
const tileLayers: TileLayerConfig[] = [
  {
    id: 'gaode',
    name: '高德地图',
    url: 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    options: { subdomains: ['1', '2', '3', '4'], maxZoom: 18 },
    attribution: '© 高德地图',
  },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: { subdomains: ['a', 'b', 'c'], maxZoom: 19 },
    attribution: '© OpenStreetMap contributors',
  },
  {
    id: 'tianditu',
    name: '天地图',
    url: 'http://t{s}.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILECOL={x}&TILEROW={y}&TILEMATRIX={z}&tk=你的天地图key',
    options: { subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'], maxZoom: 18 },
    attribution: '© 天地图',
  },
]

const activeTileId = ref('gaode')

// ── DOM & Map ──
const mapContainer = ref<HTMLDivElement>()
let map: L.Map
let tileLayerGroup: L.LayerGroup
const leafletLayers = new Map<string, L.Layer>() // annotationId → leaflet layer

/** 初始化地图 */
function initMap() {
  if (!mapContainer.value) return

  map = L.map(mapContainer.value, {
    center: [35.8617, 104.1954], // 中国中心
    zoom: 5,
    zoomControl: false,
  })

  // 添加缩放控件到右下角
  L.control.zoom({ position: 'bottomright' }).addTo(map)

  // 添加比例尺
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map)

  // 初始化底图图层组
  tileLayerGroup = L.layerGroup().addTo(map)
  switchTileLayer('gaode')

  // 初始化 geoman 绘制工具
  initGeoman()

  // 地图点击取消选中
  map.on('click', () => {
    selectAnnotation(null)
  })
}

/** 切换底图 */
function switchTileLayer(id: string) {
  tileLayerGroup.clearLayers()
  const config = tileLayers.find((t) => t.id === id)
  if (!config) return
  L.tileLayer(config.url, {
    ...config.options,
    attribution: config.attribution,
  }).addTo(tileLayerGroup)
  activeTileId.value = id
}

/** 初始化 Geoman 绘制工具 */
function initGeoman() {
  // 配置中文
  map.pm.setLang('zh')

  // 添加绘制工具栏
  map.pm.addControls({
    position: 'topleft',
    drawMarker: true,
    drawPolyline: true,
    drawPolygon: true,
    drawRectangle: true,
    drawCircle: false,
    drawCircleMarker: false,
    editMode: true,
    dragMode: true,
    cutPolygon: false,
    removalMode: true,
    rotateMode: false,
  })

  // 监听绘制完成事件
  map.on('pm:create', (e: any) => {
    const layer = e.layer
    const type = mapDrawTypeToAnnotationType(e.shape)
    const geo = layer.toGeoJSON().geometry

    // 添加到数据层
    const ann = addAnnotation(geo, type)
    leafletLayers.set(ann.id, layer)

    // 绑定点击选中
    layer.on('click', (ev: L.LeafletEvent) => {
      L.DomEvent.stopPropagation(ev)
      selectAnnotation(ann.id)
    })

    // 打开编辑面板
    openNewPanel(ann)
  })

  // 监听编辑结束事件
  map.on('pm:update', (e: any) => {
    // 找到对应的标注 ID
    for (const [id, layer] of leafletLayers.entries()) {
      if (layer === e.layer) {
        const geo = (e.layer as any).toGeoJSON().geometry
        updateAnnotationGeometry(id, geo)
        break
      }
    }
  })

  // 监听删除事件
  map.on('pm:remove', (e: any) => {
    for (const [id, layer] of leafletLayers.entries()) {
      if (layer === e.layer) {
        leafletLayers.delete(id)
        // 实际删除在 annotationStore 中处理，这里只移除图层引用
        break
      }
    }
  })
}

/** Geoman shape → AnnotationType */
function mapDrawTypeToAnnotationType(shape: string): AnnotationType {
  const map: Record<string, AnnotationType> = {
    Marker: 'marker',
    Line: 'polyline',
    Polyline: 'polyline',
    Polygon: 'polygon',
    Rectangle: 'rectangle',
    Circle: 'circle',
  }
  return map[shape] || 'marker'
}

/** 根据 Annotation 数据创建 Leaflet 图层 */
function createLeafletLayer(ann: Annotation): L.Layer {
  const geoJsonFeature: GeoJSON.Feature = {
    type: 'Feature',
    geometry: ann.geometry,
    properties: {},
  }

  const layer = L.geoJSON(geoJsonFeature, {
    style: {
      color: ann.style.color,
      weight: ann.style.weight,
      opacity: ann.style.opacity,
      fillColor: ann.style.fillColor,
      fillOpacity: ann.style.fillOpacity,
    },
    pointToLayer: (_feature, latlng) => {
      return L.marker(latlng)
    },
  })

  return layer
}

/** 同步标注数据到地图 */
function syncAnnotationsToMap() {
  // 移除不再存在的图层
  for (const [id, layer] of leafletLayers.entries()) {
    if (!annotations.has(id)) {
      map.removeLayer(layer)
      leafletLayers.delete(id)
    }
  }

  // 添加/更新图层
  annotations.forEach((ann, id) => {
    const mapLayer = layers.get(ann.layerId)
    const visible = mapLayer?.visible ?? true

    if (leafletLayers.has(id)) {
      // 已存在，更新可见性
      const layer = leafletLayers.get(id)!
      if (visible && !map.hasLayer(layer)) {
        map.addLayer(layer)
      } else if (!visible && map.hasLayer(layer)) {
        map.removeLayer(layer)
      }
    } else {
      // 新增
      const layer = createLeafletLayer(ann)
      leafletLayers.set(id, layer)
      if (visible) {
        layer.addTo(map)
      }
      // 绑定点击
      layer.on('click', (ev: L.LeafletEvent) => {
        L.DomEvent.stopPropagation(ev)
        selectAnnotation(id)
      })
    }
  })
}

/** 高亮选中的标注 */
function highlightSelected() {
  for (const [id, layer] of leafletLayers.entries()) {
    if (layer instanceof L.GeoJSON) {
      const isSelected = id === selectedId.value
      layer.setStyle({
        weight: isSelected ? 5 : 3,
        color: isSelected ? '#ff6b35' : (annotations.get(id)?.style.color ?? '#3388ff'),
      })
    }
  }
}

// ── 生命周期 ──
onMounted(() => {
  initMap()
})

onUnmounted(() => {
  map?.remove()
})

// ── 监听数据变化 ──
watch(
  () => [annotations.size, layers],
  () => syncAnnotationsToMap(),
  { deep: true },
)

watch(selectedId, () => highlightSelected())
</script>

<template>
  <div class="map-container" ref="mapContainer">
    <!-- 底图切换按钮组 -->
    <div class="tile-switcher">
      <button
        v-for="tile in tileLayers"
        :key="tile.id"
        :class="['tile-btn', { active: activeTileId === tile.id }]"
        @click.stop="switchTileLayer(tile.id)"
      >
        {{ tile.name }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.map-container {
  width: 100%;
  height: 100%;
  position: relative;
}

.tile-switcher {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1000;
  display: flex;
  gap: 4px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 8px;
  padding: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.tile-btn {
  padding: 6px 14px;
  border: none;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: #555;
  transition: all 0.2s;
}

.tile-btn:hover {
  background: #e8f0fe;
}

.tile-btn.active {
  background: #1a73e8;
  color: #fff;
}

/* 深色模式 */
:global([data-theme='dark']) .tile-switcher {
  background: rgba(30, 30, 30, 0.92);
}

:global([data-theme='dark']) .tile-btn {
  color: #aaa;
}

:global([data-theme='dark']) .tile-btn:hover {
  background: #333;
}

:global([data-theme='dark']) .tile-btn.active {
  background: #1a73e8;
  color: #fff;
}
</style>
