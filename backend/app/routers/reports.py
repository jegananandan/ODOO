from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Dict, Any
from datetime import datetime, timedelta

from app.database import get_db
from app import models, schemas, security

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

@router.get("/kpis")
def get_kpis(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Only Admin and Managers can see reports
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    total_assets = db.query(models.Asset).count()
    allocated = db.query(models.Asset).filter(models.Asset.status == "Allocated").count()
    maintenance = db.query(models.Asset).filter(models.Asset.status == "Under_Maintenance").count()
    available = db.query(models.Asset).filter(models.Asset.status == "Available").count()
    
    total_value = db.query(func.sum(models.Asset.cost)).scalar() or 0.0
    pending_maint = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.status == "Pending").count()
    active_audits = db.query(models.AssetAudit).filter(models.AssetAudit.status.in_(["Pending", "In_Progress"])).count()
    
    return {
        "total_assets": total_assets,
        "allocated_assets": allocated,
        "maintenance_assets": maintenance,
        "available_assets": available,
        "total_value": float(total_value),
        "pending_maintenance": pending_maint,
        "active_audits": active_audits
    }

@router.get("/utilization")
def get_utilization(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    categories = db.query(models.AssetCategory).all()
    results = []
    
    for cat in categories:
        total = db.query(models.Asset).filter(models.Asset.category_id == cat.id).count()
        allocated = db.query(models.Asset).filter(
            models.Asset.category_id == cat.id,
            models.Asset.status == "Allocated"
        ).count()
        
        util_rate = (allocated / total * 100) if total > 0 else 0
        results.append({
            "category_name": cat.name,
            "category_code": cat.code,
            "total": total,
            "allocated": allocated,
            "utilization_rate": round(util_rate, 2)
        })
        
    return results

@router.get("/department")
def get_department_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    departments = db.query(models.Department).all()
    results = []
    
    # Also handle assets with no department assigned
    unassigned_count = db.query(models.Asset).filter(models.Asset.department_id.is_(None)).count()
    unassigned_cost = db.query(func.sum(models.Asset.cost)).filter(models.Asset.department_id.is_(None)).scalar() or 0.0
    
    for dept in departments:
        count = db.query(models.Asset).filter(models.Asset.department_id == dept.id).count()
        cost = db.query(func.sum(models.Asset.cost)).filter(models.Asset.department_id == dept.id).scalar() or 0.0
        
        results.append({
            "department_name": dept.name,
            "department_code": dept.code,
            "asset_count": count,
            "total_value": float(cost)
        })
        
    if unassigned_count > 0:
        results.append({
            "department_name": "Unassigned / General",
            "department_code": "NONE",
            "asset_count": unassigned_count,
            "total_value": float(unassigned_cost)
        })
        
    return results

@router.get("/maintenance")
def get_maintenance_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    total_maint = db.query(models.MaintenanceRequest).count()
    resolved = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.status == "Resolved").count()
    pending = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.status == "Pending").count()
    in_progress = db.query(models.MaintenanceRequest).filter(
        models.MaintenanceRequest.status.in_(["Approved", "Technician_Assigned", "In_Progress"])
    ).count()
    
    total_cost = db.query(func.sum(models.MaintenanceRequest.cost)).scalar() or 0.0
    
    # Priority breakdown
    priorities = ["Low", "Medium", "High", "Critical"]
    priority_counts = {}
    for p in priorities:
        priority_counts[p] = db.query(models.MaintenanceRequest).filter(models.MaintenanceRequest.priority == p).count()
        
    return {
        "total_requests": total_maint,
        "resolved_requests": resolved,
        "pending_requests": pending,
        "in_progress_requests": in_progress,
        "total_maintenance_cost": float(total_cost),
        "priority_breakdown": priority_counts
    }

@router.get("/bookings-heatmap")
def get_bookings_heatmap(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    if current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
        
    # Aggregate bookings by day of the week (0=Monday, 6=Sunday in Python/sqlite/postgres)
    bookings = db.query(models.ResourceBooking).filter(models.ResourceBooking.status == "Approved").all()
    
    # Create empty counts map
    days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    heatmap = {day: 0 for day in days}
    
    for b in bookings:
        day_name = b.start_time.strftime("%A")
        if day_name in heatmap:
            heatmap[day_name] += 1
            
    return [{"day": day, "booking_count": count} for day, count in heatmap.items()]

@router.get("/activity-logs", response_model=List[schemas.ActivityLogResponse])
def get_activity_logs(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.admin_required)
):
    logs = db.query(models.ActivityLog).order_by(desc(models.ActivityLog.created_at)).offset(skip).limit(limit).all()
    result = []
    for log in logs:
        result.append(
            schemas.ActivityLogResponse(
                id=log.id,
                user_id=log.user_id,
                user_name=log.user.full_name if log.user else "System",
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                description=log.description,
                ip_address=log.ip_address,
                created_at=log.created_at
            )
        )
    return result
