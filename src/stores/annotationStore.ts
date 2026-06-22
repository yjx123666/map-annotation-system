import { reactive, ref } from 'vue'
import type { Annotation, MapLayer, EditPanelState, AnnotationStyle } from '@/types'

/** 生成唯一 ID */
function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/** 默认样式 */
const DEFAULT_STYLE: AnnotationStyle = {
  color: '#3388ff',
  weight: 3,
  opacity: 1.0,
  fillColor: '#3388ff',
  fillOpacity: 0.2,
}

// ── 标注数据 ──
export const annotations = reactive<Map<string, Annotation>>(new Map())
export const layers = reactive<Map<string, MapLayer>>(new Map())
export const activeLayerId = ref<string>('default')

// ── 编辑面板状态 ──
export const editPanel = reactive<EditPanelState>({
  visible: false,
  annotation: null,
  isNew: false,
})

// ── 选中的标注 ID ──
export const selectedId = ref<string | null>(null)

// ── 初始化默认图层 ──
function initDefaultLayer() {
  const id = 'default'
  layers.set(id, {
    id,
    name: '默认图层',
    visible: true,
    color: '#3388ff',
    annotations: [],
  })
}
initDefaultLayer()

// ── 操作方法 ──

/** 添加标注 */
export function addAnnotation(
  geo: GeoJSON.Geometry,
  type: Annotation['type'],
  name = '未命名标注',
): Annotation {
  const id = genId()
  const now = new Date().toISOString()
  const ann: Annotation = {
    id,
    name,
    description: '',
    type,
    geometry: geo,
    properties: {},
    style: { ...DEFAULT_STYLE },
    layerId: activeLayerId.value,
    createdAt: now,
    updatedAt: now,
  }
  annotations.set(id, ann)

  // 关联到图层
  const layer = layers.get(activeLayerId.value)
  if (layer) layer.annotations.push(id)

  return ann
}

/** 更新标注属性（非几何） */
export function updateAnnotation(id: string, patch: Partial<Annotation>) {
  const ann = annotations.get(id)
  if (!ann) return
  Object.assign(ann, patch, { updatedAt: new Date().toISOString() })
}

/** 更新标注几何 */
export function updateAnnotationGeometry(id: string, geo: GeoJSON.Geometry) {
  const ann = annotations.get(id)
  if (!ann) return
  ann.geometry = geo
  ann.updatedAt = new Date().toISOString()
}

/** 删除标注 */
export function deleteAnnotation(id: string) {
  const ann = annotations.get(id)
  if (!ann) return
  const layer = layers.get(ann.layerId)
  if (layer) {
    layer.annotations = layer.annotations.filter((a) => a !== id)
  }
  annotations.delete(id)
  if (selectedId.value === id) selectedId.value = null
}

/** 选中标注 */
export function selectAnnotation(id: string | null) {
  selectedId.value = id
  if (id) {
    const ann = annotations.get(id)
    if (ann) {
      editPanel.annotation = ann
      editPanel.isNew = false
      editPanel.visible = true
    }
  } else {
    editPanel.visible = false
    editPanel.annotation = null
  }
}

/** 打开新建面板 */
export function openNewPanel(ann: Annotation) {
  editPanel.annotation = ann
  editPanel.isNew = true
  editPanel.visible = true
  selectedId.value = ann.id
}

/** 关闭面板 */
export function closePanel() {
  editPanel.visible = false
  editPanel.annotation = null
  editPanel.isNew = false
}

/** 添加图层 */
export function addLayer(name: string): MapLayer {
  const id = genId()
  const layer: MapLayer = {
    id,
    name,
    visible: true,
    color: `hsl(${Math.random() * 360}, 70%, 50%)`,
    annotations: [],
  }
  layers.set(id, layer)
  return layer
}

/** 切换图层可见性 */
export function toggleLayerVisibility(id: string) {
  const layer = layers.get(id)
  if (layer) layer.visible = !layer.visible
}

/** 删除图层（连带标注） */
export function deleteLayer(id: string) {
  if (id === 'default') return // 不能删除默认图层
  const layer = layers.get(id)
  if (!layer) return
  // 删除该图层的所有标注
  for (const annId of layer.annotations) {
    annotations.delete(annId)
  }
  layers.delete(id)
  if (activeLayerId.value === id) activeLayerId.value = 'default'
}

/** 导出为 GeoJSON */
export function toGeoJSON(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = []
  annotations.forEach((ann) => {
    features.push({
      type: 'Feature',
      geometry: ann.geometry,
      properties: {
        id: ann.id,
        name: ann.name,
        description: ann.description,
        type: ann.type,
        style: ann.style,
        ...ann.properties,
      },
    })
  })
  return { type: 'FeatureCollection', features }
}
