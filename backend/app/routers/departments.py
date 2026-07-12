from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity

router = APIRouter(prefix="/departments", tags=["Departments"])

@router.get("", response_model=List[schemas.DepartmentResponse])
def read_departments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    departments = db.query(models.Department).all()
    result = []
    for dept in departments:
        manager_name = dept.manager.full_name if dept.manager else None
        emp_count = db.query(models.User).filter(models.User.department_id == dept.id).count()
        result.append(
            schemas.DepartmentResponse(
                id=dept.id,
                name=dept.name,
                code=dept.code,
                description=dept.description,
                manager_id=dept.manager_id,
                manager_name=manager_name,
                employee_count=emp_count,
                created_at=dept.created_at
            )
        )
    return result

@router.post("", response_model=schemas.DepartmentResponse)
def create_department(
    dept_in: schemas.DepartmentCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    # Check duplicate name/code
    if db.query(models.Department).filter(models.Department.name == dept_in.name).first():
        raise HTTPException(status_code=400, detail="Department name already exists")
    if db.query(models.Department).filter(models.Department.code == dept_in.code).first():
        raise HTTPException(status_code=400, detail="Department code already exists")
        
    db_dept = models.Department(
        name=dept_in.name,
        code=dept_in.code,
        description=dept_in.description,
        manager_id=dept_in.manager_id
    )
    db.add(db_dept)
    db.commit()
    db.refresh(db_dept)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="CREATE_DEPARTMENT",
        entity_type="Department",
        entity_id=db_dept.id,
        description=f"Created department: {db_dept.name} ({db_dept.code})."
    )
    
    return schemas.DepartmentResponse(
        id=db_dept.id,
        name=db_dept.name,
        code=db_dept.code,
        description=db_dept.description,
        manager_id=db_dept.manager_id,
        manager_name=db_dept.manager.full_name if db_dept.manager else None,
        employee_count=0,
        created_at=db_dept.created_at
    )

@router.get("/{dept_id}", response_model=schemas.DepartmentResponse)
def read_department(
    dept_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    dept = db.query(models.Department).filter(models.Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
        
    emp_count = db.query(models.User).filter(models.User.department_id == dept.id).count()
    return schemas.DepartmentResponse(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        description=dept.description,
        manager_id=dept.manager_id,
        manager_name=dept.manager.full_name if dept.manager else None,
        employee_count=emp_count,
        created_at=dept.created_at
    )

@router.put("/{dept_id}", response_model=schemas.DepartmentResponse)
def update_department(
    dept_id: str,
    dept_in: schemas.DepartmentCreate,  # reuse create schema since it has optional fields if we wanted, or same fields
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    dept = db.query(models.Department).filter(models.Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
        
    # Check duplicate name/code
    if dept.name != dept_in.name:
        if db.query(models.Department).filter(models.Department.name == dept_in.name).first():
            raise HTTPException(status_code=400, detail="Department name already exists")
    if dept.code != dept_in.code:
        if db.query(models.Department).filter(models.Department.code == dept_in.code).first():
            raise HTTPException(status_code=400, detail="Department code already exists")
            
    dept.name = dept_in.name
    dept.code = dept_in.code
    dept.description = dept_in.description
    dept.manager_id = dept_in.manager_id
    
    db.commit()
    db.refresh(dept)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="UPDATE_DEPARTMENT",
        entity_type="Department",
        entity_id=dept.id,
        description=f"Updated department: {dept.name}."
    )
    
    emp_count = db.query(models.User).filter(models.User.department_id == dept.id).count()
    return schemas.DepartmentResponse(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        description=dept.description,
        manager_id=dept.manager_id,
        manager_name=dept.manager.full_name if dept.manager else None,
        employee_count=emp_count,
        created_at=dept.created_at
    )

@router.delete("/{dept_id}")
def delete_department(
    dept_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    dept = db.query(models.Department).filter(models.Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
        
    # Check if there are users in this department
    users_in_dept = db.query(models.User).filter(models.User.department_id == dept_id).first()
    if users_in_dept:
        raise HTTPException(status_code=400, detail="Cannot delete department. There are employees assigned to it.")
        
    db.delete(dept)
    db.commit()
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="DELETE_DEPARTMENT",
        entity_type="Department",
        entity_id=dept_id,
        description=f"Deleted department with ID {dept_id}."
    )
    
    return {"detail": "Department successfully deleted"}
