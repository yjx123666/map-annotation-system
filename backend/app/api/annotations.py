"""标注 API 路由"""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..schemas.annotation import (
    AnnotationCreate,
    AnnotationUpdate,
    AnnotationResponse,
    AnnotationListResponse,
)
from ..services.annotation_service import AnnotationService

router = APIRouter(prefix="/api/annotations", tags=["标注"])


@router.post("", response_model=AnnotationResponse, status_code=201)
def create_annotation(data: AnnotationCreate, db: Session = Depends(get_db)):
    """创建标注"""
    ann = AnnotationService.create(db, data)
    return AnnotationService.to_dict(ann)


@router.get("", response_model=AnnotationListResponse)
def list_annotations(
    layer_id: Optional[str] = Query(None, alias="layerId"),
    type: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    """查询标注列表"""
    items, total = AnnotationService.get_all(db, layer_id, type, skip, limit)
    return {
        "total": total,
        "items": [AnnotationService.to_dict(a) for a in items],
    }


@router.get("/export")
def export_geojson(
    layer_id: Optional[str] = Query(None, alias="layerId"),
    db: Session = Depends(get_db),
):
    """导出 GeoJSON FeatureCollection"""
    return AnnotationService.export_geojson(db, layer_id)


@router.get("/{annotation_id}", response_model=AnnotationResponse)
def get_annotation(annotation_id: int, db: Session = Depends(get_db)):
    """查询单个标注"""
    ann = AnnotationService.get_by_id(db, annotation_id)
    if not ann:
        raise HTTPException(status_code=404, detail="标注不存在")
    return AnnotationService.to_dict(ann)


@router.put("/{annotation_id}", response_model=AnnotationResponse)
def update_annotation(
    annotation_id: int,
    data: AnnotationUpdate,
    db: Session = Depends(get_db),
):
    """更新标注"""
    ann = AnnotationService.update(db, annotation_id, data)
    if not ann:
        raise HTTPException(status_code=404, detail="标注不存在")
    return AnnotationService.to_dict(ann)


@router.delete("/{annotation_id}", status_code=204)
def delete_annotation(annotation_id: int, db: Session = Depends(get_db)):
    """删除标注"""
    success = AnnotationService.delete(db, annotation_id)
    if not success:
        raise HTTPException(status_code=404, detail="标注不存在")
    return None
