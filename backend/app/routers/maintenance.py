from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity, create_notification

router = APIRouter(prefix="/maintenance", tags=["Maintenance Requests"])

@router.get("", response_model=List[schemas.MaintenanceResponse])
def read_maintenance_requests(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Admin and Asset Manager see all requests
    # Employees and Dept Heads see requests they created
    query = db.query(models.MaintenanceRequest)
    if current_user.role not in ["Admin", "Asset_Manager"]:
        query = query.filter(models.MaintenanceRequest.user_id == current_user.id)
        
    requests = query.order_by(desc(models.MaintenanceRequest.created_at)).all()
    result = []
    for r in requests:
        result.append(
            schemas.MaintenanceResponse(
                id=r.id,
                asset_id=r.asset_id,
                asset_name=r.asset.name if r.asset else None,
                asset_num=r.asset.asset_num if r.asset else None,
                user_id=r.user_id,
                user_name=r.user.full_name if r.user else None,
                description=r.description,
                priority=r.priority,
                status=r.status,
                technician_name=r.technician_name,
                resolved_at=r.resolved_at,
                notes=r.notes,
                cost=r.cost,
                created_at=r.created_at
            )
        )
    return result

@router.post("", response_model=schemas.MaintenanceResponse)
def create_maintenance_request(
    maint_in: schemas.MaintenanceCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    asset = db.query(models.Asset).filter(models.Asset.id == maint_in.asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    new_request = models.MaintenanceRequest(
        asset_id=maint_in.asset_id,
        user_id=current_user.id,
        description=maint_in.description,
        priority=maint_in.priority,
        status="Pending"
    )
    
    db.add(new_request)
    db.commit()
    db.refresh(new_request)
    
    log_activity(
        db=db,
        user_id=current_user.id,
        action="REQUEST_MAINTENANCE",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Created maintenance request for asset {asset.asset_num} ({maint_in.priority} priority)."
    )
    
    # Notify Asset Managers
    managers = db.query(models.User).filter(models.User.role.in_(["Admin", "Asset_Manager"])).all()
    for mgr in managers:
        create_notification(
            db=db,
            user_id=mgr.id,
            title="New Maintenance Request",
            message=f"A new {new_request.priority} priority request was raised for asset {asset.asset_num}.",
            notification_type="Maintenance"
        )
        
    return schemas.MaintenanceResponse(
        id=new_request.id,
        asset_id=new_request.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=new_request.user_id,
        user_name=current_user.full_name,
        description=new_request.description,
        priority=new_request.priority,
        status=new_request.status,
        technician_name=new_request.technician_name,
        resolved_at=new_request.resolved_at,
        notes=new_request.notes,
        cost=new_request.cost,
        created_at=new_request.created_at
    )

@router.put("/{request_id}/status", response_model=schemas.MaintenanceResponse)
def update_maintenance_status(
    request_id: str,
    update_in: schemas.MaintenanceUpdate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    request = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Maintenance request not found")
        
    old_status = request.status
    new_status = update_in.status or old_status
    
    # Valid transitions checklist
    allowed_statuses = ["Pending", "Approved", "Technician_Assigned", "In_Progress", "Resolved"]
    if new_status not in allowed_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status value. Must be one of: {allowed_statuses}")
        
    request.status = new_status
    
    if update_in.technician_name:
        request.technician_name = update_in.technician_name
    if update_in.notes:
        request.notes = update_in.notes
    if update_in.cost is not None:
        request.cost = update_in.cost
        
    asset = request.asset
    
    # Automatic asset status transitions
    if new_status in ["Approved", "Technician_Assigned", "In_Progress"]:
        asset.status = "Under_Maintenance"
    elif new_status == "Resolved":
        asset.status = "Available"
        request.resolved_at = datetime.utcnow()
        
    db.commit()
    db.refresh(request)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="UPDATE_MAINTENANCE",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Transitioned maintenance request for asset {asset.asset_num} from {old_status} to {new_status}."
    )
    
    # Send notification to the user who reported it
    create_notification(
        db=db,
        user_id=request.user_id,
        title="Maintenance Request Update",
        message=f"Your maintenance request for asset '{asset.name}' is now '{new_status}'.",
        notification_type="Maintenance"
    )
    
    return schemas.MaintenanceResponse(
        id=request.id,
        asset_id=request.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=request.user_id,
        user_name=request.user.full_name,
        description=request.description,
        priority=request.priority,
        status=request.status,
        technician_name=request.technician_name,
        resolved_at=request.resolved_at,
        notes=request.notes,
        cost=request.cost,
        created_at=request.created_at
    )
