from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("", response_model=List[schemas.UserResponse])
def read_users(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    role: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.User)
    
    if search:
        query = query.filter(
            (models.User.full_name.ilike(f"%{search}%")) |
            (models.User.email.ilike(f"%{search}%"))
        )
    if role:
        query = query.filter(models.User.role == role)
        
    users = query.offset(skip).limit(limit).all()
    
    result = []
    for user in users:
        dept_name = user.department.name if user.department else None
        result.append(
            schemas.UserResponse(
                id=user.id,
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                department_id=user.department_id,
                department_name=dept_name,
                is_active=user.is_active,
                created_at=user.created_at
            )
        )
    return result

@router.get("/department/{dept_id}", response_model=List[schemas.UserResponse])
def get_users_by_dept(
    dept_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    users = db.query(models.User).filter(models.User.department_id == dept_id).all()
    result = []
    for user in users:
        result.append(
            schemas.UserResponse(
                id=user.id,
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                department_id=user.department_id,
                department_name=user.department.name if user.department else None,
                is_active=user.is_active,
                created_at=user.created_at
            )
        )
    return result

@router.get("/{user_id}", response_model=schemas.UserResponse)
def read_user(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    dept_name = user.department.name if user.department else None
    return schemas.UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        department_id=user.department_id,
        department_name=dept_name,
        is_active=user.is_active,
        created_at=user.created_at
    )

@router.put("/{user_id}", response_model=schemas.UserResponse)
def update_user(
    user_id: str,
    user_in: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Standard users can only update themselves, managers/admins can update anyone
    if current_user.id != user_id and current_user.role not in ["Admin", "Asset_Manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update another user's profile."
        )
        
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if user_in.email:
        # Check if email is already taken by someone else
        check_user = db.query(models.User).filter(
            models.User.email == user_in.email,
            models.User.id != user_id
        ).first()
        if check_user:
            raise HTTPException(status_code=400, detail="Email already registered by another user")
        user.email = user_in.email
        
    if user_in.full_name:
        user.full_name = user_in.full_name
        
    if user_in.department_id:
        user.department_id = user_in.department_id
        
    if user_in.password:
        user.hashed_password = security.get_password_hash(user_in.password)
        
    db.commit()
    db.refresh(user)
    
    log_activity(
        db=db,
        user_id=current_user.id,
        action="UPDATE_USER",
        entity_type="User",
        entity_id=user.id,
        description=f"Updated profile details for user {user.email}."
    )
    
    return schemas.UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        is_active=user.is_active,
        created_at=user.created_at
    )

@router.put("/{user_id}/role", response_model=schemas.UserResponse)
def update_user_role(
    user_id: str,
    role_in: schemas.UserRoleUpdate,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(security.admin_required)
):
    if role_in.role not in ["Admin", "Asset_Manager", "Department_Head", "Employee"]:
        raise HTTPException(status_code=400, detail="Invalid role specified")
        
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    old_role = user.role
    user.role = role_in.role
    db.commit()
    db.refresh(user)
    
    log_activity(
        db=db,
        user_id=admin_user.id,
        action="CHANGE_USER_ROLE",
        entity_type="User",
        entity_id=user.id,
        description=f"Changed user {user.email} role from {old_role} to {user.role}."
    )
    
    return schemas.UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        is_active=user.is_active,
        created_at=user.created_at
    )
