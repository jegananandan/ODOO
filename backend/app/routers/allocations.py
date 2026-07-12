from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity

router = APIRouter(prefix="/allocations", tags=["Asset Allocations"])

@router.get("", response_model=List[schemas.AllocationResponse])
def read_allocations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Admin & managers view all. Employees and Dept Heads view their own.
    query = db.query(models.AssetAllocation)
    if current_user.role not in ["Admin", "Asset_Manager"]:
        if current_user.role == "Department_Head":
            # Show department allocations or user's allocations
            query = query.filter(
                (models.AssetAllocation.department_id == current_user.department_id) |
                (models.AssetAllocation.user_id == current_user.id)
            )
        else:
            query = query.filter(models.AssetAllocation.user_id == current_user.id)
            
    allocs = query.order_by(desc(models.AssetAllocation.allocated_at)).all()
    result = []
    for a in allocs:
        result.append(
            schemas.AllocationResponse(
                id=a.id,
                asset_id=a.asset_id,
                asset_name=a.asset.name if a.asset else None,
                asset_num=a.asset.asset_num if a.asset else None,
                user_id=a.user_id,
                user_name=a.user.full_name if a.user else None,
                department_id=a.department_id,
                department_name=a.department.name if a.department else None,
                allocated_by=a.allocated_by,
                allocator_name=a.allocator.full_name if a.allocator else None,
                allocated_at=a.allocated_at,
                expected_return_date=a.expected_return_date,
                returned_at=a.returned_at,
                notes=a.notes,
                status=a.status
            )
        )
    return result

@router.post("", response_model=schemas.AllocationResponse)
def allocate_asset(
    alloc_in: schemas.AllocationCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset = db.query(models.Asset).filter(models.Asset.id == alloc_in.asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Prevent double allocation
    if asset.status != "Available":
        raise HTTPException(
            status_code=400,
            detail=f"Asset cannot be allocated. Current status: '{asset.status}'."
        )
        
    # Check that at least User ID or Department ID is provided
    if not alloc_in.user_id and not alloc_in.department_id:
        raise HTTPException(
            status_code=400,
            detail="Either user_id or department_id must be provided for allocation."
        )
        
    # Create the allocation record
    new_alloc = models.AssetAllocation(
        asset_id=alloc_in.asset_id,
        user_id=alloc_in.user_id,
        department_id=alloc_in.department_id,
        allocated_by=manager_user.id,
        expected_return_date=alloc_in.expected_return_date,
        notes=alloc_in.notes,
        status="Active"
    )
    
    # Update asset status
    asset.status = "Allocated"
    if alloc_in.department_id:
        asset.department_id = alloc_in.department_id
        
    db.add(new_alloc)
    db.commit()
    db.refresh(new_alloc)
    
    # Log activity
    target_desc = f"user {new_alloc.user.full_name}" if new_alloc.user_id else f"department {new_alloc.department.name}"
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="ALLOCATE_ASSET",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Allocated asset {asset.asset_num} ({asset.name}) to {target_desc}."
    )
    
    return schemas.AllocationResponse(
        id=new_alloc.id,
        asset_id=new_alloc.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=new_alloc.user_id,
        user_name=new_alloc.user.full_name if new_alloc.user else None,
        department_id=new_alloc.department_id,
        department_name=new_alloc.department.name if new_alloc.department else None,
        allocated_by=new_alloc.allocated_by,
        allocator_name=manager_user.full_name,
        allocated_at=new_alloc.allocated_at,
        expected_return_date=new_alloc.expected_return_date,
        returned_at=new_alloc.returned_at,
        notes=new_alloc.notes,
        status=new_alloc.status
    )

@router.post("/{alloc_id}/return", response_model=schemas.AllocationResponse)
def return_asset(
    alloc_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    alloc = db.query(models.AssetAllocation).filter(models.AssetAllocation.id == alloc_id).first()
    if not alloc:
        raise HTTPException(status_code=404, detail="Allocation record not found")
        
    if alloc.status == "Returned":
        raise HTTPException(status_code=400, detail="Asset has already been returned")
        
    # Close allocation
    alloc.returned_at = datetime.utcnow()
    alloc.status = "Returned"
    
    # Set asset back to Available
    asset = alloc.asset
    asset.status = "Available"
    
    db.commit()
    db.refresh(alloc)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="RETURN_ASSET",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Asset {asset.asset_num} ({asset.name}) returned by manager."
    )
    
    return schemas.AllocationResponse(
        id=alloc.id,
        asset_id=alloc.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=alloc.user_id,
        user_name=alloc.user.full_name if alloc.user else None,
        department_id=alloc.department_id,
        department_name=alloc.department.name if alloc.department else None,
        allocated_by=alloc.allocated_by,
        allocator_name=alloc.allocator.full_name if alloc.allocator else None,
        allocated_at=alloc.allocated_at,
        expected_return_date=alloc.expected_return_date,
        returned_at=alloc.returned_at,
        notes=alloc.notes,
        status=alloc.status
    )

@router.post("/transfer", response_model=schemas.AllocationResponse)
def transfer_asset(
    transfer_in: schemas.AssetTransfer,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    asset = db.query(models.Asset).filter(models.Asset.id == transfer_in.asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Check if there is an active allocation
    active_alloc = db.query(models.AssetAllocation).filter(
        models.AssetAllocation.asset_id == transfer_in.asset_id,
        models.AssetAllocation.status.in_(["Active", "Overdue"])
    ).first()
    
    now = datetime.utcnow()
    if active_alloc:
        # Close old allocation
        active_alloc.returned_at = now
        active_alloc.status = "Returned"
        
    # Create new allocation
    new_alloc = models.AssetAllocation(
        asset_id=transfer_in.asset_id,
        user_id=transfer_in.target_user_id,
        department_id=transfer_in.target_department_id,
        allocated_by=manager_user.id,
        allocated_at=now,
        notes=transfer_in.notes or "Transferred directly from previous allocation",
        status="Active"
    )
    
    # Update asset department if target department is defined
    if transfer_in.target_department_id:
        asset.department_id = transfer_in.target_department_id
        
    # Ensure asset status is Allocated
    asset.status = "Allocated"
    
    db.add(new_alloc)
    db.commit()
    db.refresh(new_alloc)
    
    target_desc = f"user {new_alloc.user.full_name}" if new_alloc.user_id else f"department {new_alloc.department.name}"
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="TRANSFER_ASSET",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Transferred asset {asset.asset_num} ({asset.name}) to {target_desc}."
    )
    
    return schemas.AllocationResponse(
        id=new_alloc.id,
        asset_id=new_alloc.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=new_alloc.user_id,
        user_name=new_alloc.user.full_name if new_alloc.user else None,
        department_id=new_alloc.department_id,
        department_name=new_alloc.department.name if new_alloc.department else None,
        allocated_by=new_alloc.allocated_by,
        allocator_name=manager_user.full_name,
        allocated_at=new_alloc.allocated_at,
        expected_return_date=new_alloc.expected_return_date,
        returned_at=new_alloc.returned_at,
        notes=new_alloc.notes,
        status=new_alloc.status
    )
