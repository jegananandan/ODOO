from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, date

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None
    user_id: Optional[str] = None

# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    department_id: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    department_id: Optional[str] = None

class UserRoleUpdate(BaseModel):
    role: str

class UserResponse(UserBase):
    id: str
    role: str
    is_active: bool
    created_at: datetime
    department_name: Optional[str] = None

    class Config:
        from_attributes = True

# Department Schemas
class DepartmentBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    manager_id: Optional[str] = None

class DepartmentCreate(DepartmentBase):
    pass

class DepartmentResponse(DepartmentBase):
    id: str
    created_at: datetime
    manager_name: Optional[str] = None
    employee_count: Optional[int] = 0

    class Config:
        from_attributes = True

# Asset Category Schemas
class CategoryBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True

# Asset Schemas
class AssetBase(BaseModel):
    name: str
    description: Optional[str] = None
    category_id: str
    cost: float = Field(ge=0)
    purchase_date: date
    warranty_expiry: Optional[date] = None
    department_id: Optional[str] = None
    location: str

class AssetCreate(AssetBase):
    pass

class AssetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[str] = None
    cost: Optional[float] = None
    purchase_date: Optional[date] = None
    warranty_expiry: Optional[date] = None
    department_id: Optional[str] = None
    location: Optional[str] = None
    status: Optional[str] = None

class AssetResponse(AssetBase):
    id: str
    asset_num: str
    qr_code_url: Optional[str] = None
    image_url: Optional[str] = None
    status: str
    created_at: datetime
    category_name: Optional[str] = None
    department_name: Optional[str] = None

    class Config:
        from_attributes = True

# Allocation Schemas
class AllocationBase(BaseModel):
    asset_id: str
    user_id: Optional[str] = None
    department_id: Optional[str] = None
    expected_return_date: Optional[datetime] = None
    notes: Optional[str] = None

class AllocationCreate(AllocationBase):
    pass

class AssetTransfer(BaseModel):
    asset_id: str
    target_user_id: Optional[str] = None
    target_department_id: Optional[str] = None
    notes: Optional[str] = None

class AllocationResponse(AllocationBase):
    id: str
    allocated_by: str
    allocated_at: datetime
    returned_at: Optional[datetime] = None
    status: str
    asset_name: Optional[str] = None
    asset_num: Optional[str] = None
    user_name: Optional[str] = None
    department_name: Optional[str] = None
    allocator_name: Optional[str] = None

    class Config:
        from_attributes = True

# Booking Schemas
class BookingBase(BaseModel):
    asset_id: str
    start_time: datetime
    end_time: datetime
    purpose: str

class BookingCreate(BookingBase):
    pass

class BookingResponse(BookingBase):
    id: str
    user_id: str
    status: str
    asset_name: Optional[str] = None
    asset_num: Optional[str] = None
    user_name: Optional[str] = None

    class Config:
        from_attributes = True

# Maintenance Schemas
class MaintenanceBase(BaseModel):
    asset_id: str
    description: str
    priority: str = "Medium"  # Low, Medium, High, Critical

class MaintenanceCreate(MaintenanceBase):
    pass

class MaintenanceUpdate(BaseModel):
    status: Optional[str] = None  # Pending, Approved, Technician_Assigned, In_Progress, Resolved
    technician_name: Optional[str] = None
    notes: Optional[str] = None
    cost: Optional[float] = None

class MaintenanceResponse(MaintenanceBase):
    id: str
    user_id: str
    status: str
    technician_name: Optional[str] = None
    resolved_at: Optional[datetime] = None
    notes: Optional[str] = None
    cost: Optional[float] = None
    created_at: datetime
    asset_name: Optional[str] = None
    asset_num: Optional[str] = None
    user_name: Optional[str] = None

    class Config:
        from_attributes = True

# Audit Schemas
class AuditCreate(BaseModel):
    title: str
    description: Optional[str] = None
    scheduled_date: date
    asset_ids: List[str]

class AuditItemResponse(BaseModel):
    id: str
    audit_id: str
    asset_id: str
    asset_num: str
    asset_name: str
    status_verified: Optional[str] = None
    condition: Optional[str] = None
    location_verified: Optional[str] = None
    notes: Optional[str] = None
    discrepancy_found: bool
    verified_by: Optional[str] = None
    verified_at: Optional[datetime] = None
    verifier_name: Optional[str] = None

    class Config:
        from_attributes = True

class AuditResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    scheduled_date: date
    status: str
    created_at: datetime
    items: List[AuditItemResponse] = []

    class Config:
        from_attributes = True

class AuditItemVerify(BaseModel):
    status_verified: str
    condition: str
    location_verified: str
    notes: Optional[str] = None

# Notification & Log Schemas
class NotificationResponse(BaseModel):
    id: str
    user_id: str
    title: str
    message: str
    status: str
    type: str
    created_at: datetime

    class Config:
        from_attributes = True

class ActivityLogResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    user_name: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    description: str
    ip_address: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
