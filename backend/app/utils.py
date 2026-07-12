from sqlalchemy.orm import Session
from datetime import datetime
from app.models import ActivityLog, Notification, AssetAllocation, AssetAudit, Asset
import logging

logger = logging.getLogger("AssetFlow")

def log_activity(
    db: Session,
    user_id: str,
    action: str,
    entity_type: str,
    entity_id: str,
    description: str,
    ip_address: str = None
):
    try:
        log = ActivityLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            description=description,
            ip_address=ip_address
        )
        db.add(log)
        db.commit()
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to log activity: {e}")

def create_notification(
    db: Session,
    user_id: str,
    title: str,
    message: str,
    notification_type: str  # Overdue, Maintenance, Booking, Audit
):
    try:
        notif = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=notification_type,
            status="Unread"
        )
        db.add(notif)
        db.commit()
        return notif
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to create notification: {e}")
        return None

def check_overdue_allocations(db: Session):
    """
    Checks for allocations that have passed their expected return date,
    updates their status to Overdue and triggers notifications.
    """
    now = datetime.utcnow()
    overdue_allocations = db.query(AssetAllocation).filter(
        AssetAllocation.status == "Active",
        AssetAllocation.expected_return_date < now,
        AssetAllocation.returned_at.is_(None)
    ).all()
    
    for alloc in overdue_allocations:
        alloc.status = "Overdue"
        # Find user who holds the asset
        if alloc.user_id:
            create_notification(
                db=db,
                user_id=alloc.user_id,
                title="Asset Return Overdue",
                message=f"The asset '{alloc.asset.name}' ({alloc.asset.asset_num}) is overdue. Please return it immediately.",
                notification_type="Overdue"
            )
    if overdue_allocations:
        db.commit()
