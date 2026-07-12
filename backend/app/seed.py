import os
import sys
from datetime import datetime, timedelta, date

# Add the parent directory to Python path if running directly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session
from app.database import engine, Base, SessionLocal
from app import models, security

def seed_database():
    db = SessionLocal()
    
    # Check if database is already populated
    if db.query(models.User).first():
        print("Database already contains data. Skipping seeding.")
        db.close()
        return
        
    print("Seeding database...")
    
    # 1. Create Departments (initially without manager_id, we will update it later)
    departments = [
        models.Department(name="Engineering & IT", code="ENG", description="Software development and IT operations"),
        models.Department(name="Human Resources", code="HR", description="People ops and talent acquisition"),
        models.Department(name="Finance & Accounting", code="FIN", description="Corporate finance and expense tracking"),
        models.Department(name="Operations", code="OPS", description="General supply chains and services")
    ]
    for d in departments:
        db.add(d)
    db.commit()
    for d in departments:
        db.refresh(d)
        
    # Get Department IDs for reference
    eng_dept = departments[0]
    hr_dept = departments[1]
    fin_dept = departments[2]
    ops_dept = departments[3]
    
    # 2. Create Users
    users_data = [
        {"email": "admin@assetflow.com", "full_name": "System Administrator", "role": "Admin", "dept_id": None},
        {"email": "manager@assetflow.com", "full_name": "Sarah Jenkins", "role": "Asset_Manager", "dept_id": ops_dept.id},
        {"email": "head@assetflow.com", "full_name": "Marcus Vance", "role": "Department_Head", "dept_id": eng_dept.id},
        {"email": "employee@assetflow.com", "full_name": "John Doe", "role": "Employee", "dept_id": eng_dept.id},
        {"email": "alice@assetflow.com", "full_name": "Alice Cooper", "role": "Employee", "dept_id": hr_dept.id},
        {"email": "bob@assetflow.com", "full_name": "Bob Marley", "role": "Employee", "dept_id": fin_dept.id}
    ]
    
    hashed_password = security.get_password_hash("password123")
    
    seeded_users = {}
    for ud in users_data:
        u = models.User(
            email=ud["email"],
            hashed_password=hashed_password,
            full_name=ud["full_name"],
            role=ud["role"],
            department_id=ud["dept_id"],
            is_active=True
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        seeded_users[ud["email"]] = u
        
    # Update Engineering department manager
    eng_dept.manager_id = seeded_users["head@assetflow.com"].id
    db.commit()
    
    # 3. Create Asset Categories
    categories = [
        models.AssetCategory(name="Laptops & Workstations", code="LAP", description="Employee computers, desktops, and notebooks"),
        models.AssetCategory(name="Server & Network Hardware", code="SRV", description="Datacenter nodes, switch boards, and racks"),
        models.AssetCategory(name="Office Furniture", code="FUR", description="Desks, ergonomic chairs, and whiteboard items"),
        models.AssetCategory(name="Company Vehicles", code="VEH", description="Cars and delivery vans for corporate travel")
    ]
    for c in categories:
        db.add(c)
    db.commit()
    for c in categories:
        db.refresh(c)
        
    lap_cat = categories[0]
    srv_cat = categories[1]
    fur_cat = categories[2]
    veh_cat = categories[3]
    
    # 4. Create Assets
    today = date.today()
    assets_data = [
        {
            "asset_num": "AST-2026-0001", "name": "MacBook Pro 16\"", "cat_id": lap_cat.id, "cost": 2499.00,
            "purchase_date": today - timedelta(days=200), "warranty": today + timedelta(days=165),
            "dept_id": eng_dept.id, "location": "Floor 2, Desk 42", "status": "Allocated"
        },
        {
            "asset_num": "AST-2026-0002", "name": "Dell XPS 15", "cat_id": lap_cat.id, "cost": 1850.00,
            "purchase_date": today - timedelta(days=100), "warranty": today + timedelta(days=265),
            "dept_id": None, "location": "IT Storage Room A", "status": "Available"
        },
        {
            "asset_num": "AST-2026-0003", "name": "Dell PowerEdge Server R750", "cat_id": srv_cat.id, "cost": 8500.00,
            "purchase_date": today - timedelta(days=365), "warranty": today - timedelta(days=1),
            "dept_id": eng_dept.id, "location": "Server Room 1, Rack B3", "status": "Under_Maintenance"
        },
        {
            "asset_num": "AST-2026-0004", "name": "Toyota Camry (Silver)", "cat_id": veh_cat.id, "cost": 26000.00,
            "purchase_date": today - timedelta(days=500), "warranty": today + timedelta(days=500),
            "dept_id": ops_dept.id, "location": "Basement Parking Spot 12", "status": "Available"
        },
        {
            "asset_num": "AST-2026-0005", "name": "Ergonomic Desk Chair", "cat_id": fur_cat.id, "cost": 349.99,
            "purchase_date": today - timedelta(days=50), "warranty": today + timedelta(days=315),
            "dept_id": hr_dept.id, "location": "Floor 1, HR Suite", "status": "Allocated"
        },
        {
            "asset_num": "AST-2026-0006", "name": "iPad Pro 12.9\"", "cat_id": lap_cat.id, "cost": 1099.00,
            "purchase_date": today - timedelta(days=80), "warranty": today + timedelta(days=285),
            "dept_id": None, "location": "IT Storage Room A", "status": "Reserved"
        }
    ]
    
    seeded_assets = []
    for ad in assets_data:
        asset = models.Asset(
            asset_num=ad["asset_num"],
            name=ad["name"],
            category_id=ad["cat_id"],
            cost=ad["cost"],
            purchase_date=ad["purchase_date"],
            warranty_expiry=ad["warranty"],
            department_id=ad["dept_id"],
            location=ad["location"],
            status=ad["status"],
            qr_code_url=f"/api/assets/{ad['asset_num']}/qrcode"
        )
        db.add(asset)
        db.commit()
        db.refresh(asset)
        # Update dynamic qr code url to hold UUID rather than num
        asset.qr_code_url = f"/api/assets/{asset.id}/qrcode"
        db.commit()
        seeded_assets.append(asset)
        
    mbp_asset = seeded_assets[0]
    dell_laptop_asset = seeded_assets[1]
    server_asset = seeded_assets[2]
    car_asset = seeded_assets[3]
    chair_asset = seeded_assets[4]
    ipad_asset = seeded_assets[5]
    
    # 5. Seed Allocations
    allocations = [
        # Active allocation
        models.AssetAllocation(
            asset_id=mbp_asset.id,
            user_id=seeded_users["employee@assetflow.com"].id,
            department_id=eng_dept.id,
            allocated_by=seeded_users["manager@assetflow.com"].id,
            allocated_at=datetime.utcnow() - timedelta(days=30),
            expected_return_date=datetime.utcnow() + timedelta(days=335),
            status="Active"
        ),
        # Past allocation (returned)
        models.AssetAllocation(
            asset_id=dell_laptop_asset.id,
            user_id=seeded_users["employee@assetflow.com"].id,
            department_id=eng_dept.id,
            allocated_by=seeded_users["manager@assetflow.com"].id,
            allocated_at=datetime.utcnow() - timedelta(days=90),
            returned_at=datetime.utcnow() - timedelta(days=60),
            status="Returned"
        ),
        # Overdue return allocation
        models.AssetAllocation(
            asset_id=chair_asset.id,
            user_id=seeded_users["alice@assetflow.com"].id,
            department_id=hr_dept.id,
            allocated_by=seeded_users["manager@assetflow.com"].id,
            allocated_at=datetime.utcnow() - timedelta(days=60),
            expected_return_date=datetime.utcnow() - timedelta(days=5),
            status="Overdue"
        )
    ]
    for al in allocations:
        db.add(al)
    db.commit()
    
    # 6. Seed Bookings
    bookings = [
        models.ResourceBooking(
            asset_id=car_asset.id,
            user_id=seeded_users["head@assetflow.com"].id,
            start_time=datetime.utcnow() + timedelta(days=2, hours=9),
            end_time=datetime.utcnow() + timedelta(days=2, hours=17),
            purpose="Visit partner facility for infrastructure meeting",
            status="Approved"
        ),
        # Immediate active booking making asset status Reserved
        models.ResourceBooking(
            asset_id=ipad_asset.id,
            user_id=seeded_users["employee@assetflow.com"].id,
            start_time=datetime.utcnow() - timedelta(minutes=30),
            end_time=datetime.utcnow() + timedelta(hours=2),
            purpose="UX Testing session with clients",
            status="Approved"
        )
    ]
    for b in bookings:
        db.add(b)
    db.commit()
    
    # 7. Seed Maintenance Request
    maint = models.MaintenanceRequest(
        asset_id=server_asset.id,
        user_id=seeded_users["head@assetflow.com"].id,
        description="Server node fan failure causing overheat warnings in rack B3",
        priority="Critical",
        status="In_Progress",
        technician_name="Robert Tech (Hardware Pro)",
        notes="Fan replacement ordered. Arriving Monday morning."
    )
    db.add(maint)
    db.commit()
    
    # 8. Seed Audit Cycle
    audit_cycle = models.AssetAudit(
        title="Q2 Annual IT Inventory",
        description="Comprehensive audit of server rooms and laptop distributions",
        scheduled_date=date.today() - timedelta(days=2),
        status="In_Progress"
    )
    db.add(audit_cycle)
    db.commit()
    db.refresh(audit_cycle)
    
    # Create audit verification items
    audit_items = [
        # Verified - no discrepancy
        models.AuditItem(
            audit_id=audit_cycle.id,
            asset_id=mbp_asset.id,
            status_verified="Allocated",
            condition="Good",
            location_verified="Floor 2, Desk 42",
            notes="Physically verified with employee John Doe.",
            discrepancy_found=False,
            verified_by=seeded_users["manager@assetflow.com"].id,
            verified_at=datetime.utcnow() - timedelta(days=1)
        ),
        # Verified - discrepancy! (Asset is Under Maintenance but verified as Available)
        models.AuditItem(
            audit_id=audit_cycle.id,
            asset_id=server_asset.id,
            status_verified="Available",
            condition="Damaged",
            location_verified="Server Room 1, Rack B3",
            notes="Server is offline. Technicians working on fan.",
            discrepancy_found=True,
            verified_by=seeded_users["manager@assetflow.com"].id,
            verified_at=datetime.utcnow() - timedelta(days=1)
        ),
        # Unverified item
        models.AuditItem(
            audit_id=audit_cycle.id,
            asset_id=car_asset.id,
            discrepancy_found=False
        )
    ]
    for ai in audit_items:
        db.add(ai)
    db.commit()
    
    # 9. Seed Logs
    logs = [
        models.ActivityLog(user_id=seeded_users["admin@assetflow.com"].id, action="CREATE_USER", entity_type="User", description="Created Sarah Jenkins (Asset Manager)"),
        models.ActivityLog(user_id=seeded_users["manager@assetflow.com"].id, action="CREATE_ASSET", entity_type="Asset", entity_id=mbp_asset.id, description="Created asset AST-2026-0001 (MacBook Pro 16\")"),
        models.ActivityLog(user_id=seeded_users["manager@assetflow.com"].id, action="ALLOCATE_ASSET", entity_type="Asset", entity_id=mbp_asset.id, description="Allocated MacBook Pro to John Doe"),
        models.ActivityLog(user_id=seeded_users["head@assetflow.com"].id, action="REQUEST_MAINTENANCE", entity_type="Asset", entity_id=server_asset.id, description="Requested server node maintenance")
    ]
    for l in logs:
        db.add(l)
    db.commit()
    
    # 10. Seed Notifications
    notifs = [
        models.Notification(user_id=seeded_users["alice@assetflow.com"].id, title="Asset Return Overdue", message=f"The asset Ergonomic Desk Chair is overdue. Please return it.", type="Overdue", status="Unread"),
        models.Notification(user_id=seeded_users["head@assetflow.com"].id, title="Maintenance In Progress", message="The server fan replacement request is marked In Progress.", type="Maintenance", status="Unread")
    ]
    for n in notifs:
        db.add(n)
    db.commit()
    
    print("Database seeding completed successfully!")
    db.close()

if __name__ == "__main__":
    # Create the tables
    Base.metadata.create_all(bind=engine)
    seed_database()
