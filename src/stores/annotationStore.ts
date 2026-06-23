/**
 * 标注状态管理（接入后端 API）
 *
 * 数据流：
 *   用户操作 → 调用 API → 更新本地 reactive 数据 → Vue 自动更新页面
 */

import { reactive, ref } from 'vue'
import { annotationApi, type ApiAnnotation } from '@/api/annotations'
import type { Annotation, MapLayer, EditPanelState, AnnotationStyle } from '@/types'

/** 默认样式 */
const DEFAULT_STYLE: AnnotationStyle = {
  color: '#3388ff',
  weight: 3,
  opacity: 1.0,
  fillColor: '#3388ff',
  fillOpacity: 0.2,
}

// ── 响应式数据 ──
export const annotations = reactive<Map<string, Annotation>>(new Map())
export const layers = reactive<Map<string, MapLayer>>(new Map())
export const activeLayerId = ref<string>('default')
export const selectedId = ref<string | null>(null)
export const loading = ref(false)

// ── 编辑面板状态 ──
export const editPanel = reactive<EditPanelState>({
  visible: false,
  annotation: null,
  isNew: false,
})

// ── 初始化默认图层 ──
layers.set('default', {
  id: 'default',
  name: '默认图层',
  visible: true,
  color: '#3388ff',
  annotations: [],
})

// ── 辅助函数 ──

/** API 数据 → 本地 Annotation 格式 */
function fromApi(item: ApiAnnotation): Annotation {
  return {
    id: String(item.id),
    name: item.name,
    description: item.description,
    type: item.type as Annotation['type'],
    geometry: item.geometry,
    properties: item.properties || {},
    style: (item.style || DEFAULT_STYLE) as AnnotationStyle,
    layerId: item.layerId || 'default',
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

// ── 数据加载 ──

/** 从后端加载所有标注 */
export async function loadAnnotations() {
  loading.value = true
  try {
    const { items } = await annotationApi.list({ limit: 1000 })
    annotations.clear()
    // 重建图层关联
    layers.forEach((l) => (l.annotations = []))

    for (const item of items) {
      const ann = fromApi(item)
      annotations.set(ann.id, ann)

      // 确保图层存在
      if (!layers.has(ann.layerId)) {
        layers.set(ann.layerId, {
          id: ann.layerId,
          name: ann.layerId,
          visible: true,
          color: `hsl(${Math.random() * 360}, 70%, 50%)`,
          annotations: [],
        })
      }
      layers.get(ann.layerId)!.annotations.push(ann.id)
    }
  } catch (err) {
    console.error('加载标注失败:', err)
  } finally {
    loading.value = false
  }
}

// ── 标注操作 ──

/** 创建标注（前端绘制完成时调用） */
export async function addAnnotation(
  geo: GeoJSON.Geometry,
  type: Annotation['type'],
  name = '未命名标注',
): Promise<Annotation> {
  try {
    const created = await annotationApi.create({
      name,
      description: '',
      type,
      geometry: geo,
      style: DEFAULT_STYLE,
      layerId: activeLayerId.value,
    })
    const ann = fromApi(created)
    annotations.set(ann.id, ann)

    const layer = layers.get(activeLayerId.value)
    if (layer) layer.annotations.push(ann.id)

    return ann
  } catch (err) {
    console.error('创建标注失败:', err)
    throw err
  }
}

/** 更新标注属性 */
export async function updateAnnotation(id: string, patch: Partial<Annotation>) {
  const ann = annotations.get(id)
  if (!ann) return

  // 乐观更新：先更新本地，再同步后端
  const prev = { ...ann }
  Object.assign(ann, patch)

  try {
    await annotationApi.update(Number(id), {
      name: patch.name,
      description: patch.description,
      style: patch.style as Record<string, unknown>,
      properties: patch.properties,
    })
    ann.updatedAt = new Date().toISOString()
  } catch (err) {
    // 回滚
    Object.assign(ann, prev)
    console.error('更新标注失败:', err)
  }
}

/** 更新标注几何（编辑形状后调用） */
export async function updateAnnotationGeometry(id: string, geo: GeoJSON.Geometry) {
  const ann = annotations.get(id)
  if (!ann) return

  const prevGeo = ann.geometry
  ann.geometry = geo

  try {
    await annotationApi.update(Number(id), { geometry: geo })
    ann.updatedAt = new Date().toISOString()
  } catch (err) {
    ann.geometry = prevGeo
    console.error('更新几何失败:', err)
  }
}

/** 删除标注 */
export async function deleteAnnotation(id: string) {
  const ann = annotations.get(id)
  if (!ann) return

  const layer = layers.get(ann.layerId)
  const prevLayerAnns = layer ? [...layer.annotations] : []

  // 乐观删除
  annotations.delete(id)
  if (layer) layer.annotations = layer.annotations.filter((a) => a !== id)
  if (selectedId.value === id) selectedId.value = null

  try {
    await annotationApi.remove(Number(id))
  } catch (err) {
    // 回滚
    annotations.set(id, ann)
    if (layer) layer.annotations = prevLayerAnns
    console.error('删除标注失败:', err)
  }
}

// ── 选中 & 面板 ──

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

export function openNewPanel(ann: Annotation) {
  editPanel.annotation = ann
  editPanel.isNew = true
  editPanel.visible = true
  selectedId.value = ann.id
}

export function closePanel() {
  editPanel.visible = false
  editPanel.annotation = null
  editPanel.isNew = false
}

// ── 图层操作 ──

let layerCounter = 0

export function addLayer(name: string): MapLayer {
  layerCounter++
  const id = `layer_${Date.now()}_${layerCounter}`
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

export function toggleLayerVisibility(id: string) {
  const layer = layers.get(id)
  if (layer) layer.visible = !layer.visible
}

export function deleteLayer(id: string) {
  if (id === 'default') return
  const layer = layers.get(id)
  if (!layer) return
  for (const annId of layer.annotations) {
    annotations.delete(annId)
  }
  layers.delete(id)
  if (activeLayerId.value === id) activeLayerId.value = 'default'
}

/** 导出 GeoJSON（从后端获取） */
export async function exportGeoJSON(): Promise<GeoJSON.FeatureCollection> {
  return annotationApi.export()
}

/** 本地导出（兼容旧代码） */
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
