import uuid
from sqlalchemy import Column, String, Boolean, DateTime, Date, Float, ForeignKey, Table
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    role = Column(String(20), default="Employee", nullable=False)  # Admin, Asset_Manager, Department_Head, Employee
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    department = relationship("Department", foreign_keys=[department_id], back_populates="employees")
    managed_department = relationship("Department", foreign_keys="Department.manager_id", back_populates="manager")
    allocations = relationship("AssetAllocation", foreign_keys="AssetAllocation.user_id", back_populates="user")
    bookings = relationship("ResourceBooking", back_populates="user")
    maintenance_requests = relationship("MaintenanceRequest", back_populates="user")
    activity_logs = relationship("ActivityLog", back_populates="user")
    notifications = relationship("Notification", back_populates="user")
    verified_audits = relationship("AuditItem", back_populates="verifier")

class Department(Base):
    __tablename__ = "departments"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), unique=True, index=True, nullable=False)
    code = Column(String(20), unique=True, index=True, nullable=False)
    description = Column(String(255), nullable=True)
    manager_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    manager = relationship("User", foreign_keys=[manager_id], back_populates="managed_department")
    employees = relationship("User", foreign_keys=[User.department_id], back_populates="department")
    assets = relationship("Asset", back_populates="department")
    allocations = relationship("AssetAllocation", back_populates="department")

class AssetCategory(Base):
    __tablename__ = "asset_categories"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), unique=True, index=True, nullable=False)
    code = Column(String(20), unique=True, index=True, nullable=False)
    description = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    assets = relationship("Asset", back_populates="category")

class Asset(Base):
    __tablename__ = "assets"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    asset_num = Column(String(50), unique=True, index=True, nullable=False)  # AST-YYYY-XXXX
    name = Column(String(100), nullable=False)
    description = Column(String(500), nullable=True)
    category_id = Column(String(36), ForeignKey("asset_categories.id"), nullable=False)
    qr_code_url = Column(String(255), nullable=True)
    image_url = Column(String(255), nullable=True)
    status = Column(String(30), default="Available", nullable=False)  # Available, Allocated, Reserved, Under_Maintenance, Lost, Retired, Disposed
    cost = Column(Float, nullable=False, default=0.0)
    purchase_date = Column(Date, nullable=False)
    warranty_expiry = Column(Date, nullable=True)
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)
    location = Column(String(100), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    category = relationship("AssetCategory", back_populates="assets")
    department = relationship("Department", back_populates="assets")
    allocations = relationship("AssetAllocation", back_populates="asset")
    bookings = relationship("ResourceBooking", back_populates="asset")
    maintenance_requests = relationship("MaintenanceRequest", back_populates="asset")
    audit_items = relationship("AuditItem", back_populates="asset")

class AssetAllocation(Base):
    __tablename__ = "asset_allocations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    asset_id = Column(String(36), ForeignKey("assets.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)
    allocated_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    allocated_at = Column(DateTime, server_default=func.now())
    expected_return_date = Column(DateTime, nullable=True)
    returned_at = Column(DateTime, nullable=True)
    notes = Column(String(255), nullable=True)
    status = Column(String(20), default="Active", nullable=False)  # Active, Returned, Overdue
    
    # Relationships
    asset = relationship("Asset", back_populates="allocations")
    user = relationship("User", foreign_keys=[user_id], back_populates="allocations")
    department = relationship("Department", back_populates="allocations")
    allocator = relationship("User", foreign_keys=[allocated_by])

class ResourceBooking(Base):
    __tablename__ = "resource_bookings"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    asset_id = Column(String(36), ForeignKey("assets.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    purpose = Column(String(255), nullable=False)
    status = Column(String(20), default="Approved", nullable=False)  # Approved, Cancelled
    
    # Relationships
    asset = relationship("Asset", back_populates="bookings")
    user = relationship("User", back_populates="bookings")

class MaintenanceRequest(Base):
    __tablename__ = "maintenance_requests"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    asset_id = Column(String(36), ForeignKey("assets.id"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    description = Column(String(500), nullable=False)
    priority = Column(String(20), default="Medium", nullable=False)  # Low, Medium, High, Critical
    status = Column(String(30), default="Pending", nullable=False)  # Pending, Approved, Technician_Assigned, In_Progress, Resolved
    technician_name = Column(String(100), nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    notes = Column(String(500), nullable=True)
    cost = Column(Float, nullable=True, default=0.0)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    asset = relationship("Asset", back_populates="maintenance_requests")
    user = relationship("User", back_populates="maintenance_requests")

class AssetAudit(Base):
    __tablename__ = "asset_audits"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    title = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    scheduled_date = Column(Date, nullable=False)
    status = Column(String(20), default="Pending", nullable=False)  # Pending, In_Progress, Completed
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    items = relationship("AuditItem", back_populates="audit", cascade="all, delete-orphan")

class AuditItem(Base):
    __tablename__ = "audit_items"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    audit_id = Column(String(36), ForeignKey("asset_audits.id"), nullable=False)
    asset_id = Column(String(36), ForeignKey("assets.id"), nullable=False)
    status_verified = Column(String(30), nullable=True)
    condition = Column(String(20), nullable=True)  # Good, Damaged, Lost
    location_verified = Column(String(100), nullable=True)
    notes = Column(String(255), nullable=True)
    discrepancy_found = Column(Boolean, default=False, nullable=False)
    verified_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    
    # Relationships
    audit = relationship("AssetAudit", back_populates="items")
    asset = relationship("Asset", back_populates="audit_items")
    verifier = relationship("User", back_populates="verified_audits")

class ActivityLog(Base):
    __tablename__ = "activity_logs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    action = Column(String(50), nullable=False)  # CREATE_ASSET, ALLOCATE, RETURN, etc.
    entity_type = Column(String(50), nullable=False)  # Asset, User, etc.
    entity_id = Column(String(36), nullable=True)
    description = Column(String(255), nullable=False)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="activity_logs")

class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    title = Column(String(100), nullable=False)
    message = Column(String(255), nullable=False)
    status = Column(String(10), default="Unread", nullable=False)  # Unread, Read
    type = Column(String(20), nullable=False)  # Overdue, Maintenance, Booking, Audit
    created_at = Column(DateTime, server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="notifications")
