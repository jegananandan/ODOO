from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app import models, schemas, security
from app.utils import log_activity

router = APIRouter(prefix="/categories", tags=["Asset Categories"])

@router.get("", response_model=List[schemas.CategoryResponse])
def read_categories(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    return db.query(models.AssetCategory).all()

@router.post("", response_model=schemas.CategoryResponse)
def create_category(
    cat_in: schemas.CategoryCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    if db.query(models.AssetCategory).filter(models.AssetCategory.name == cat_in.name).first():
        raise HTTPException(status_code=400, detail="Category name already exists")
    if db.query(models.AssetCategory).filter(models.AssetCategory.code == cat_in.code).first():
        raise HTTPException(status_code=400, detail="Category code already exists")
        
    db_cat = models.AssetCategory(
        name=cat_in.name,
        code=cat_in.code,
        description=cat_in.description
    )
    db.add(db_cat)
    db.commit()
    db.refresh(db_cat)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="CREATE_CATEGORY",
        entity_type="AssetCategory",
        entity_id=db_cat.id,
        description=f"Created category: {db_cat.name} ({db_cat.code})."
    )
    
    return db_cat

@router.get("/{cat_id}", response_model=schemas.CategoryResponse)
def read_category(
    cat_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    cat = db.query(models.AssetCategory).filter(models.AssetCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    return cat

@router.put("/{cat_id}", response_model=schemas.CategoryResponse)
def update_category(
    cat_id: str,
    cat_in: schemas.CategoryCreate,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    cat = db.query(models.AssetCategory).filter(models.AssetCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
        
    if cat.name != cat_in.name:
        if db.query(models.AssetCategory).filter(models.AssetCategory.name == cat_in.name).first():
            raise HTTPException(status_code=400, detail="Category name already exists")
    if cat.code != cat_in.code:
        if db.query(models.AssetCategory).filter(models.AssetCategory.code == cat_in.code).first():
            raise HTTPException(status_code=400, detail="Category code already exists")
            
    cat.name = cat_in.name
    cat.code = cat_in.code
    cat.description = cat_in.description
    
    db.commit()
    db.refresh(cat)
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="UPDATE_CATEGORY",
        entity_type="AssetCategory",
        entity_id=cat.id,
        description=f"Updated category: {cat.name}."
    )
    
    return cat

@router.delete("/{cat_id}")
def delete_category(
    cat_id: str,
    db: Session = Depends(get_db),
    manager_user: models.User = Depends(security.manager_required)
):
    cat = db.query(models.AssetCategory).filter(models.AssetCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
        
    # Check if there are assets in this category
    assets_in_cat = db.query(models.Asset).filter(models.Asset.category_id == cat_id).first()
    if assets_in_cat:
        raise HTTPException(status_code=400, detail="Cannot delete category. There are assets registered under it.")
        
    db.delete(cat)
    db.commit()
    
    log_activity(
        db=db,
        user_id=manager_user.id,
        action="DELETE_CATEGORY",
        entity_type="AssetCategory",
        entity_id=cat_id,
        description=f"Deleted category with ID {cat_id}."
    )
    
    return {"detail": "Category successfully deleted"}
