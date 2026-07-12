from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, desc
from typing import List
from datetime import datetime

from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity, create_notification

router = APIRouter(prefix="/bookings", tags=["Resource Bookings"])

@router.get("", response_model=List[schemas.BookingResponse])
def read_bookings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Admin and Asset Manager can see all bookings
    # Employees and Dept Heads can see their own
    query = db.query(models.ResourceBooking)
    if current_user.role not in ["Admin", "Asset_Manager"]:
        query = query.filter(models.ResourceBooking.user_id == current_user.id)
        
    bookings = query.order_by(desc(models.ResourceBooking.start_time)).all()
    result = []
    for b in bookings:
        result.append(
            schemas.BookingResponse(
                id=b.id,
                asset_id=b.asset_id,
                asset_name=b.asset.name if b.asset else None,
                asset_num=b.asset.asset_num if b.asset else None,
                user_id=b.user_id,
                user_name=b.user.full_name if b.user else None,
                start_time=b.start_time,
                end_time=b.end_time,
                purpose=b.purpose,
                status=b.status
            )
        )
    return result

@router.post("", response_model=schemas.BookingResponse)
def create_booking(
    booking_in: schemas.BookingCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Verify asset exists
    asset = db.query(models.Asset).filter(models.Asset.id == booking_in.asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    # Check that booking dates make sense
    if booking_in.start_time >= booking_in.end_time:
        raise HTTPException(status_code=400, detail="Start time must be before end time")
        
    # Overlap validation: check if there's any approved booking in the same timeframe
    overlap = db.query(models.ResourceBooking).filter(
        models.ResourceBooking.asset_id == booking_in.asset_id,
        models.ResourceBooking.status == "Approved",
        models.ResourceBooking.start_time < booking_in.end_time,
        models.ResourceBooking.end_time > booking_in.start_time
    ).first()
    
    if overlap:
        raise HTTPException(
            status_code=400,
            detail=f"Time slot overlaps with an existing booking from {overlap.start_time} to {overlap.end_time}."
        )
        
    # Register booking
    new_booking = models.ResourceBooking(
        asset_id=booking_in.asset_id,
        user_id=current_user.id,
        start_time=booking_in.start_time,
        end_time=booking_in.end_time,
        purpose=booking_in.purpose,
        status="Approved"
    )
    
    # Auto-transition asset status to Reserved if the booking starts immediately
    now = datetime.utcnow()
    if booking_in.start_time <= now <= booking_in.end_time and asset.status == "Available":
        asset.status = "Reserved"
        
    db.add(new_booking)
    db.commit()
    db.refresh(new_booking)
    
    log_activity(
        db=db,
        user_id=current_user.id,
        action="CREATE_BOOKING",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Booked asset {asset.asset_num} from {new_booking.start_time} to {new_booking.end_time}."
    )
    
    # Send a notification to the user confirming the booking
    create_notification(
        db=db,
        user_id=current_user.id,
        title="Booking Confirmed",
        message=f"Your booking for '{asset.name}' is approved for {new_booking.start_time.strftime('%Y-%m-%d %H:%M')}.",
        notification_type="Booking"
    )
    
    return schemas.BookingResponse(
        id=new_booking.id,
        asset_id=new_booking.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=new_booking.user_id,
        user_name=current_user.full_name,
        start_time=new_booking.start_time,
        end_time=new_booking.end_time,
        purpose=new_booking.purpose,
        status=new_booking.status
    )

@router.put("/{booking_id}/cancel", response_model=schemas.BookingResponse)
def cancel_booking(
    booking_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    booking = db.query(models.ResourceBooking).filter(models.ResourceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
        
    # Check authorization (owner of booking, manager, or admin)
    if booking.user_id != current_user.id and current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this booking")
        
    if booking.status == "Cancelled":
        raise HTTPException(status_code=400, detail="Booking is already cancelled")
        
    booking.status = "Cancelled"
    
    # Revert asset status back to Available if it was marked Reserved
    asset = booking.asset
    if asset.status == "Reserved":
        # Check if there are other active bookings starting right now
        now = datetime.utcnow()
        active_now = db.query(models.ResourceBooking).filter(
            models.ResourceBooking.asset_id == asset.id,
            models.ResourceBooking.id != booking.id,
            models.ResourceBooking.status == "Approved",
            models.ResourceBooking.start_time <= now,
            models.ResourceBooking.end_time >= now
        ).first()
        if not active_now:
            asset.status = "Available"
            
    db.commit()
    db.refresh(booking)
    
    log_activity(
        db=db,
        user_id=current_user.id,
        action="CANCEL_BOOKING",
        entity_type="Asset",
        entity_id=asset.id,
        description=f"Cancelled booking for asset {asset.asset_num}."
    )
    
    return schemas.BookingResponse(
        id=booking.id,
        asset_id=booking.asset_id,
        asset_name=asset.name,
        asset_num=asset.asset_num,
        user_id=booking.user_id,
        user_name=booking.user.full_name,
        start_time=booking.start_time,
        end_time=booking.end_time,
        purpose=booking.purpose,
        status=booking.status
    )
