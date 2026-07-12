import os
from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, asc
from typing import List, Optional
from datetime import date, datetime
import qrcode
import io
import shutil

from app.database import get_db
from app import models, schemas, security
from app.config import settings
from app.utils import log_activity

router = APIRouter(prefix="/assets", tags=["Assets"])

def generate_asset_number(db: Session) -> str:
    current_year = date.today().year
    prefix = f"AST-{current_year}-"
    
    # Find assets created in the current year
    count = db.query(models.Asset).filter(models.Asset.asset_num.like(f"{prefix}%")).count()
    
    # Loop to prevent unique constraint failures in case of deletions/concurrency
    sequence = count + 1
    while True:
        asset_num = f"{prefix}{sequence:04d}"
        exists = db.query(models.Asset).filter(models.Asset.asset_num == asset_num).first()
        if not exists:
            return asset_num
        sequence += 1

@router.get("", response_model=List[schemas.AssetResponse])
def read_assets(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    category_id: Optional[str] = None,
    department_id: Optional[str] = None,
    sort_by: str = "asset_num",
    sort_order: str = "asc",
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.Asset)
    
    # Apply filters
    if search:
        query = query.filter(
            or_(
                models.Asset.name.ilike(f"%{search}%"),
                models.Asset.asset_num.ilike(f"%{search}%"),
                models.Asset.location.ilike(f"%{search}%")
            )
        )
    if status_filter:
        query = query.filter(models.Asset.status == status_filter)
    if category_id:
        query = query.filter(models.Asset.category_id == category_id)
    if department_id:
        query = query.filter(models.Asset.department_id == department_id)
        
    # Apply sorting
    sort_column = getattr(models.Asset, sort_by, models.Asset.asset_num)
    if sort_order == "desc":
        query = query.order_by(desc(sort_column))
    else:
        query = query.order_by(asc(sort_column))
        
    assets = query.offset(skip).limit(limit).all()
    
    result = []
    for asset in assets:
        result.append(
            schemas.AssetResponse(
                id=asset.id,
                asset_num=asset.asset_num,
                name=asset.name,
                description=asset.description,
                category_id=asset.category_id,
                category_name=asset.category.name if asset.category else None,
                cost=asset.cost,
                purchase_date=asset.purchase_date,
                warranty_expiry=asset.warranty_expiry,
                department_id=asset.department_id,
                department_name=asset.department.name if asset.department else None,
                location=asset.location,
                qr_code_url=asset.qr_code_url,
                image_url=asset.image_url,
                status=asset.status,
                created_at=asset.created_at
            )
        )
    return result

@router.post("", response_model=schemas.AssetResponse)
def create_asset(
    asset_in: schemas.AssetCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset_num = generate_asset_number(db)
    
    new_asset = models.Asset(
        asset_num=asset_num,
        name=asset_in.name,
        description=asset_in.description,
        category_id=asset_in.category_id,
        cost=asset_in.cost,
        purchase_date=asset_in.purchase_date,
        warranty_expiry=asset_in.warranty_expiry,
        department_id=asset_in.department_id,
        location=asset_in.location,
        status="Available"
    )
    
    # Store standard URL endpoint for QR code
    new_asset.qr_code_url = f"/api/assets/{new_asset.id}/qrcode"
    
    db.add(new_asset)
    db.commit()
    db.refresh(new_asset)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="CREATE_ASSET",
        entity_type="Asset",
        entity_id=new_asset.id,
        description=f"Registered asset {new_asset.name} ({new_asset.asset_num})."
    )
    
    return schemas.AssetResponse(
        id=new_asset.id,
        asset_num=new_asset.asset_num,
        name=new_asset.name,
        description=new_asset.description,
        category_id=new_asset.category_id,
        category_name=new_asset.category.name if new_asset.category else None,
        cost=new_asset.cost,
        purchase_date=new_asset.purchase_date,
        warranty_expiry=new_asset.warranty_expiry,
        department_id=new_asset.department_id,
        department_name=new_asset.department.name if new_asset.department else None,
        location=new_asset.location,
        qr_code_url=new_asset.qr_code_url,
        image_url=new_asset.image_url,
        status=new_asset.status,
        created_at=new_asset.created_at
    )

@router.get("/{asset_id}", response_model=schemas.AssetResponse)
def read_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    return schemas.AssetResponse(
        id=asset.id,
        asset_num=asset.asset_num,
        name=asset.name,
        description=asset.description,
        category_id=asset.category_id,
        category_name=asset.category.name if asset.category else None,
        cost=asset.cost,
        purchase_date=asset.purchase_date,
        warranty_expiry=asset.warranty_expiry,
        department_id=asset.department_id,
        department_name=asset.department.name if asset.department else None,
        location=asset.location,
        qr_code_url=asset.qr_code_url,
        image_url=asset.image_url,
        status=asset.status,
        created_at=asset.created_at
    )

@router.put("/{asset_id}", response_model=schemas.AssetResponse)
def update_asset(
    asset_id: str,
    asset_in: schemas.AssetUpdate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    update_data = asset_in.dict(exclude_unset=True)
    
    # If transitioning status, log it
    old_status = asset.status
    if "status" in update_data and update_data["status"] != old_status:
        log_activity(
            db=db,
            user_id=manager_user.id,
            action="CHANGE_ASSET_STATUS",
            entity_type="Asset",
            entity_id=asset.id,
            description=f"Changed asset status of {asset.asset_num} from {old_status} to {update_data['status']}."
        )
        
    for key, value in update_data.items():
        setattr(asset, key, value)
        
    db.commit()
    db.refresh(asset)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="UPDATE_ASSET",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Updated details for asset {asset.asset_num}."
    )
    
    return schemas.AssetResponse(
        id=asset.id,
        asset_num=asset.asset_num,
        name=asset.name,
        description=asset.description,
        category_id=asset.category_id,
        category_name=asset.category.name if asset.category else None,
        cost=asset.cost,
        purchase_date=asset.purchase_date,
        warranty_expiry=asset.warranty_expiry,
        department_id=asset.department_id,
        department_name=asset.department.name if asset.department else None,
        location=asset.location,
        qr_code_url=asset.qr_code_url,
        image_url=asset.image_url,
        status=asset.status,
        created_at=asset.created_at
    )

@router.delete("/{asset_id}")
def delete_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Prevent deletion if asset is allocated
    if asset.status in ["Allocated", "Under_Maintenance"]:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete asset in state '{asset.status}'. Return or resolve maintenance first."
        )
        
    db.delete(asset)
    db.commit()
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="DELETE_ASSET",
        entity_type="Asset",
        entity_id=asset_id,
        description=f"Deleted asset {asset.asset_num}."
    )
    
    return {"detail": "Asset successfully deleted"}

@router.post("/{asset_id}/image", response_model=schemas.AssetResponse)
def upload_image(
    asset_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")
        
    # Save the file
    extension = os.path.splitext(file.filename)[1]
    filename = f"{asset_id}{extension}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    asset.image_url = f"/uploads/{filename}"
    db.commit()
    db.refresh(asset)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="UPLOAD_ASSET_IMAGE",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Uploaded image for asset {asset.asset_num}."
    )
    
    return schemas.AssetResponse(
        id=asset.id,
        asset_num=asset.asset_num,
        name=asset.name,
        description=asset.description,
        category_id=asset.category_id,
        category_name=asset.category.name if asset.category else None,
        cost=asset.cost,
        purchase_date=asset.purchase_date,
        warranty_expiry=asset.warranty_expiry,
        department_id=asset.department_id,
        department_name=asset.department.name if asset.department else None,
        location=asset.location,
        qr_code_url=asset.qr_code_url,
        image_url=asset.image_url,
        status=asset.status,
        created_at=asset.created_at
    )

@router.get("/{asset_id}/qrcode")
def get_qrcode(asset_id: str, db: Session = Depends(get_db)):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Generate QR code pointing to frontend url detail
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(f"http://localhost:5173/assets/{asset_id}")
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    
    return StreamingResponse(buf, media_type="image/png")

@router.get("/{asset_id}/history")
def get_asset_history(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Fetch Allocations
    allocs = db.query(models.AssetAllocation).filter(models.AssetAllocation.asset_id == asset_id).order_by(desc(models.AssetAllocation.allocated_at)).all()
    # Fetch Maintenance
    maint = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.asset_id == asset_id).order_by(desc(models.MaintenanceRequest.created_at)).all()
    # Fetch Audit logs from ActivityLog
    logs = db.query(models.ActivityLog).filter(models.ActivityLog.entity_id == asset_id, models.ActivityLog.entity_type == "Asset").order_by(desc(models.ActivityLog.created_at)).all()
    
    return {
        "allocations": [
            {
                "id": a.id,
                "user_name": a.user.full_name if a.user else None,
                "department_name": a.department.name if a.department else None,
                "allocated_at": a.allocated_at,
                "expected_return_date": a.expected_return_date,
                "returned_at": a.returned_at,
                "status": a.status,
                "notes": a.notes
            } for a in allocs
        ],
        "maintenance": [
            {
                "id": m.id,
                "user_name": m.user.full_name,
                "description": m.description,
                "priority": m.priority,
                "status": m.status,
                "technician_name": m.technician_name,
                "cost": m.cost,
                "created_at": m.created_at,
                "resolved_at": m.resolved_at
            } for m in maint
        ],
        "activity_logs": [
            {
                "id": l.id,
                "user_name": l.user.full_name if l.user else "System",
                "action": l.action,
                "description": l.description,
                "created_at": l.created_at
            } for l in logs
        ]
    }
