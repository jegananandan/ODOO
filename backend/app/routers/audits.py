from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity, create_notification

router = APIRouter(prefix="/audits", tags=["Asset Audits"])

@router.get("", response_model=List[schemas.AuditResponse])
def read_audits(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Only Admin and Asset Manager can see audits
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Operation permitted for Admin and Asset Managers only.")
        
    audits = db.query(models.AssetAudit).order_by(desc(models.AssetAudit.scheduled_date)).all()
    
    # We will build response list
    result = []
    for aud in audits:
        items_resp = []
        for item in aud.items:
            items_resp.append(
                schemas.AuditItemResponse(
                    id=item.id,
                    audit_id=item.audit_id,
                    asset_id=item.asset_id,
                    asset_num=item.asset.asset_num if item.asset else "",
                    asset_name=item.asset.name if item.asset else "",
                    status_verified=item.status_verified,
                    condition=item.condition,
                    location_verified=item.location_verified,
                    notes=item.notes,
                    discrepancy_found=item.discrepancy_found,
                    verified_by=item.verified_by,
                    verified_at=item.verified_at,
                    verifier_name=item.verifier.full_name if item.verifier else None
                )
            )
        result.append(
            schemas.AuditResponse(
                id=aud.id,
                title=aud.title,
                description=aud.description,
                scheduled_date=aud.scheduled_date,
                status=aud.status,
                created_at=aud.created_at,
                items=items_resp
            )
        )
    return result

@router.post("", response_model=schemas.AuditResponse)
def create_audit_cycle(
    audit_in: schemas.AuditCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    new_audit = models.AssetAudit(
        title=audit_in.title,
        description=audit_in.description,
        scheduled_date=audit_in.scheduled_date,
        status="Pending"
    )
    db.add(new_audit)
    db.commit()
    db.refresh(new_audit)
    
    # Create an AuditItem for each asset specified
    for asset_id in audit_in.asset_ids:
        asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
        if asset:
            item = models.AuditItem(
                audit_id=new_audit.id,
                asset_id=asset_id,
                discrepancy_found=False
            )
            db.add(item)
            
    db.commit()
    db.refresh(new_audit)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="CREATE_AUDIT",
        entity_type="AssetAudit",
        entity_id=new_audit.id,
        description=f"Scheduled asset audit cycle: {new_audit.title}."
    )
    
    # Return response
    items_resp = []
    for item in new_audit.items:
        items_resp.append(
            schemas.AuditItemResponse(
                id=item.id,
                audit_id=item.audit_id,
                asset_id=item.asset_id,
                asset_num=item.asset.asset_num if item.asset else "",
                asset_name=item.asset.name if item.asset else "",
                status_verified=item.status_verified,
                condition=item.condition,
                location_verified=item.location_verified,
                notes=item.notes,
                discrepancy_found=item.discrepancy_found,
                verified_by=item.verified_by,
                verified_at=item.verified_at,
                verifier_name=None
            )
        )
        
    return schemas.AuditResponse(
        id=new_audit.id,
        title=new_audit.title,
        description=new_audit.description,
        scheduled_date=new_audit.scheduled_date,
        status=new_audit.status,
        created_at=new_audit.created_at,
        items=items_resp
    )

@router.get("/{audit_id}", response_model=schemas.AuditResponse)
def read_audit(
    audit_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    aud = db.query(models.AssetAudit).filter(models.AssetAudit.id == audit_id).first()
    if not aud:
        raise HTTPException(status_code=404, detail="Audit cycle not found")
        
    items_resp = []
    for item in aud.items:
        items_resp.append(
            schemas.AuditItemResponse(
                id=item.id,
                audit_id=item.audit_id,
                asset_id=item.asset_id,
                asset_num=item.asset.asset_num if item.asset else "",
                asset_name=item.asset.name if item.asset else "",
                status_verified=item.status_verified,
                condition=item.condition,
                location_verified=item.location_verified,
                notes=item.notes,
                discrepancy_found=item.discrepancy_found,
                verified_by=item.verified_by,
                verified_at=item.verified_at,
                verifier_name=item.verifier.full_name if item.verifier else None
            )
        )
    return schemas.AuditResponse(
        id=aud.id,
        title=aud.title,
        description=aud.description,
        scheduled_date=aud.scheduled_date,
        status=aud.status,
        created_at=aud.created_at,
        items=items_resp
    )

@router.post("/items/{item_id}/verify", response_model=schemas.AuditItemResponse)
def verify_audit_item(
    item_id: str,
    verify_in: schemas.AuditItemVerify,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    item = db.query(models.AuditItem).filter(models.AuditItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Audit item not found")
        
    audit = item.audit
    if audit.status == "Completed":
        raise HTTPException(status_code=400, detail="Cannot verify items on a completed audit cycle.")
        
    # Set audit cycle status to In_Progress if it was Pending
    if audit.status == "Pending":
        audit.status = "In_Progress"
        
    asset = item.asset
    
    # Check discrepancies
    discrepancy = False
    if verify_in.status_verified != asset.status:
        discrepancy = True
    if verify_in.location_verified.lower() != asset.location.lower():
        discrepancy = True
        
    # Update audit item details
    item.status_verified = verify_in.status_verified
    item.condition = verify_in.condition
    item.location_verified = verify_in.location_verified
    item.notes = verify_in.notes
    item.discrepancy_found = discrepancy
    item.verified_by = manager_user.id
    item.verified_at = datetime.utcnow()
    
    # If the user verified it is damaged or lost, update the asset status directly
    if verify_in.condition in ["Damaged", "Lost"]:
        # Update asset status
        asset.status = "Lost" if verify_in.condition == "Lost" else "Under_Maintenance"
        
    db.commit()
    db.refresh(item)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="VERIFY_AUDIT_ITEM",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Verified asset {asset.asset_num} in audit '{audit.title}'. Discrepancy: {discrepancy}."
    )
    
    return schemas.AuditItemResponse(
        id=item.id,
        audit_id=item.audit_id,
        asset_id=item.asset_id,
        asset_num=asset.asset_num,
        asset_name=asset.name,
        status_verified=item.status_verified,
        condition=item.condition,
        location_verified=item.location_verified,
        notes=item.notes,
        discrepancy_found=item.discrepancy_found,
        verified_by=item.verified_by,
        verified_at=item.verified_at,
        verifier_name=manager_user.full_name
    )

@router.get("/{audit_id}/discrepancies", response_model=List[schemas.AuditItemResponse])
def get_discrepancies(
    audit_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    items = db.query(models.AuditItem).filter(
        models.AuditItem.audit_id == audit_id,
        models.AuditItem.discrepancy_found == True
    ).all()
    
    result = []
    for item in items:
        result.append(
            schemas.AuditItemResponse(
                id=item.id,
                audit_id=item.audit_id,
                asset_id=item.asset_id,
                asset_num=item.asset.asset_num if item.asset else "",
                asset_name=item.asset.name if item.asset else "",
                status_verified=item.status_verified,
                condition=item.condition,
                location_verified=item.location_verified,
                notes=item.notes,
                discrepancy_found=item.discrepancy_found,
                verified_by=item.verified_by,
                verified_at=item.verified_at,
                verifier_name=item.verifier.full_name if item.verifier else None
            )
        )
    return result

@router.post("/{audit_id}/complete", response_model=schemas.AuditResponse)
def complete_audit(
    audit_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    audit = db.query(models.AssetAudit).filter(models.AssetAudit.id == audit_id).first()
    if not audit:
        raise HTTPException(status_code=404, detail="Audit cycle not found")
        
    # Check if there are unverified items
    unverified = db.query(models.AuditItem).filter(
        models.AuditItem.audit_id == audit_id,
        models.AuditItem.verified_at.is_(None)
    ).first()
    if unverified:
        raise HTTPException(
            status_code=400,
            detail="Cannot complete audit cycle. There are unverified assets remaining."
        )
        
    audit.status = "Completed"
    db.commit()
    db.refresh(audit)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="COMPLETE_AUDIT",
        entity_type="AssetAudit",
        entity_id=audit.id,
        description=f"Completed asset audit cycle: {audit.title}."
    )
    
    items_resp = []
    for item in audit.items:
        items_resp.append(
            schemas.AuditItemResponse(
                id=item.id,
                audit_id=item.audit_id,
                asset_id=item.asset_id,
                asset_num=item.asset.asset_num if item.asset else "",
                asset_name=item.asset.name if item.asset else "",
                status_verified=item.status_verified,
                condition=item.condition,
                location_verified=item.location_verified,
                notes=item.notes,
                discrepancy_found=item.discrepancy_found,
                verified_by=item.verified_by,
                verified_at=item.verified_at,
                verifier_name=item.verifier.full_name if item.verifier else None
            )
        )
    return schemas.AuditResponse(
        id=audit.id,
        title=audit.title,
        description=audit.description,
        scheduled_date=audit.scheduled_date,
        status=audit.status,
        created_at=audit.created_at,
        items=items_resp
    )
