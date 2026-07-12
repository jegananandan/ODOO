import os
import sys
from datetime import datetime, timedelta, date
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app
from app.database import Base, get_db
from app import models, security

# Setup SQLite test database
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    # Create tables
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    
    db = TestingSessionLocal()
    
    # 1. Create Department
    dept = models.Department(name="Test IT", code="TIT", description="Test Engineering")
    db.add(dept)
    db.commit()
    db.refresh(dept)
    
    # 2. Create Users
    admin_pwd = security.get_password_hash("admin123")
    emp_pwd = security.get_password_hash("emp123")
    
    admin = models.User(email="testadmin@example.com", hashed_password=admin_pwd, full_name="Test Admin", role="Admin", is_active=True)
    manager = models.User(email="testmanager@example.com", hashed_password=admin_pwd, full_name="Test Manager", role="Asset_Manager", is_active=True)
    employee = models.User(email="testemp@example.com", hashed_password=emp_pwd, full_name="Test Employee", role="Employee", is_active=True, department_id=dept.id)
    
    db.add(admin)
    db.add(manager)
    db.add(employee)
    db.commit()
    
    # 3. Create Category
    cat = models.AssetCategory(name="Test Category", code="TCAT", description="Test Categories")
    db.add(cat)
    db.commit()
    db.refresh(cat)
    
    # 4. Create Asset
    asset1 = models.Asset(asset_num="AST-9999-0001", name="Test Asset 1", category_id=cat.id, cost=500.0, purchase_date=date.today(), location="Test Room", status="Available")
    asset2 = models.Asset(asset_num="AST-9999-0002", name="Test Asset 2", category_id=cat.id, cost=800.0, purchase_date=date.today(), location="Test Room", status="Available")
    db.add(asset1)
    db.add(asset2)
    db.commit()
    
    db.close()
    
    yield
    
    # Clean up file
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if os.path.exists("./test.db"):
        try:
            os.remove("./test.db")
        except PermissionError:
            pass

def get_token(email: str, password: str) -> str:
    response = client.post(
        "/api/auth/login",
        data={"username": email, "password": password}
    )
    assert response.status_code == 200
    return response.json()["access_token"]

def test_login():
    response = client.post(
        "/api/auth/login",
        data={"username": "testemp@example.com", "password": "emp123"}
    )
    assert response.status_code == 200
    assert "access_token" in response.json()

def test_role_based_restriction():
    emp_token = get_token("testemp@example.com", "emp123")
    headers = {"Authorization": f"Bearer {emp_token}"}
    
    # Employee tries to change role (Admin only)
    response = client.put(
        "/api/users/some_id/role",
        headers=headers,
        json={"role": "Admin"}
    )
    assert response.status_code == 403  # Forbidden

def test_double_allocation_prevention():
    manager_token = get_token("testmanager@example.com", "admin123")
    headers = {"Authorization": f"Bearer {manager_token}"}
    
    # Fetch asset
    assets_resp = client.get("/api/assets", headers=headers)
    assert assets_resp.status_code == 200
    assets = assets_resp.json()
    asset1 = next(a for a in assets if a["asset_num"] == "AST-9999-0001")
    
    # Fetch employee user
    users_resp = client.get("/api/users", headers=headers)
    employee = next(u for u in users_resp.json() if u["email"] == "testemp@example.com")
    
    # First Allocation
    alloc_resp1 = client.post(
        "/api/allocations",
        headers=headers,
        json={
            "asset_id": asset1["id"],
            "user_id": employee["id"],
            "notes": "First allocation"
        }
    )
    assert alloc_resp1.status_code == 200
    
    # Check asset status is updated to Allocated
    asset_check = client.get(f"/api/assets/{asset1['id']}", headers=headers)
    assert asset_check.json()["status"] == "Allocated"
    
    # Attempt second allocation (should fail)
    alloc_resp2 = client.post(
        "/api/allocations",
        headers=headers,
        json={
            "asset_id": asset1["id"],
            "user_id": employee["id"],
            "notes": "Double allocation attempt"
        }
    )
    assert alloc_resp2.status_code == 400
    assert "Asset cannot be allocated" in alloc_resp2.json()["detail"]

def test_booking_overlap_prevention():
    emp_token = get_token("testemp@example.com", "emp123")
    headers = {"Authorization": f"Bearer {emp_token}"}
    
    # Fetch asset2 (still Available)
    manager_token = get_token("testmanager@example.com", "admin123")
    assets_resp = client.get("/api/assets", headers={"Authorization": f"Bearer {manager_token}"})
    asset2 = next(a for a in assets_resp.json() if a["asset_num"] == "AST-9999-0002")
    
    start_time = datetime.utcnow() + timedelta(days=1)
    end_time = start_time + timedelta(hours=2)
    
    # Create Booking 1
    booking1 = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "asset_id": asset2["id"],
            "start_time": start_time.isoformat(),
            "end_time": end_time.isoformat(),
            "purpose": "Client Presentation"
        }
    )
    assert booking1.status_code == 200
    
    # Create Booking 2 overlapping (should fail)
    booking2 = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "asset_id": asset2["id"],
            "start_time": (start_time + timedelta(hours=1)).isoformat(),
            "end_time": (end_time + timedelta(hours=1)).isoformat(),
            "purpose": "Design Review"
        }
    )
    assert booking2.status_code == 400
    assert "Time slot overlaps" in booking2.json()["detail"]

def test_maintenance_workflow():
    emp_token = get_token("testemp@example.com", "emp123")
    mgr_token = get_token("testmanager@example.com", "admin123")
    
    # Fetch asset2
    assets_resp = client.get("/api/assets", headers={"Authorization": f"Bearer {mgr_token}"})
    asset2 = next(a for a in assets_resp.json() if a["asset_num"] == "AST-9999-0002")
    
    # Employee raises maintenance request
    req_resp = client.post(
        "/api/maintenance",
        headers={"Authorization": f"Bearer {emp_token}"},
        json={
            "asset_id": asset2["id"],
            "description": "Flickering screen",
            "priority": "Medium"
        }
    )
    assert req_resp.status_code == 200
    req_id = req_resp.json()["id"]
    
    # Manager approves/advances request status
    update_resp = client.put(
        f"/api/maintenance/{req_id}/status",
        headers={"Authorization": f"Bearer {mgr_token}"},
        json={
            "status": "In_Progress",
            "technician_name": "Dave Tech"
        }
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["status"] == "In_Progress"
    
    # Check asset status is updated to Under_Maintenance
    asset_check = client.get(f"/api/assets/{asset2['id']}", headers={"Authorization": f"Bearer {mgr_token}"})
    assert asset_check.json()["status"] == "Under_Maintenance"
    
    # Resolve maintenance
    resolve_resp = client.put(
        f"/api/maintenance/{req_id}/status",
        headers={"Authorization": f"Bearer {mgr_token}"},
        json={
            "status": "Resolved",
            "notes": "Replaced cable",
            "cost": 50.0
        }
    )
    assert resolve_resp.status_code == 200
    assert resolve_resp.json()["status"] == "Resolved"
    
    # Check asset status is reset to Available
    asset_check2 = client.get(f"/api/assets/{asset2['id']}", headers={"Authorization": f"Bearer {mgr_token}"})
    assert asset_check2.json()["status"] == "Available"

def test_search_and_pagination():
    token = get_token("testemp@example.com", "emp123")
    headers = {"Authorization": f"Bearer {token}"}
    
    # Filter by search term
    search_resp = client.get("/api/assets?search=Asset 2", headers=headers)
    assert search_resp.status_code == 200
    results = search_resp.json()
    assert len(results) == 1
    assert results[0]["asset_num"] == "AST-9999-0002"
    
    # Filter by status
    status_resp = client.get("/api/assets?status_filter=Allocated", headers=headers)
    assert status_resp.status_code == 200
    results = status_resp.json()
    assert len(results) == 1
    assert results[0]["asset_num"] == "AST-9999-0001"
