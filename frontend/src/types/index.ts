export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'Admin' | 'Asset_Manager' | 'Department_Head' | 'Employee';
  department_id: string | null;
  department_name: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  manager_id: string | null;
  manager_name: string | null;
  employee_count: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
}

export interface Asset {
  id: string;
  asset_num: string;
  name: string;
  description: string | null;
  category_id: string;
  category_name: string | null;
  cost: number;
  purchase_date: string;
  warranty_expiry: string | null;
  department_id: string | null;
  department_name: string | null;
  location: string;
  qr_code_url: string | null;
  image_url: string | null;
  status: 'Available' | 'Allocated' | 'Reserved' | 'Under_Maintenance' | 'Lost' | 'Retired' | 'Disposed';
  created_at: string;
}

export interface Allocation {
  id: string;
  asset_id: string;
  asset_name: string | null;
  asset_num: string | null;
  user_id: string | null;
  user_name: string | null;
  department_id: string | null;
  department_name: string | null;
  allocated_by: string;
  allocator_name: string | null;
  allocated_at: string;
  expected_return_date: string | null;
  returned_at: string | null;
  notes: string | null;
  status: 'Active' | 'Returned' | 'Overdue';
}

export interface Booking {
  id: string;
  asset_id: string;
  asset_name: string | null;
  asset_num: string | null;
  user_id: string;
  user_name: string | null;
  start_time: string;
  end_time: string;
  purpose: string;
  status: 'Approved' | 'Cancelled';
}

export interface MaintenanceRequest {
  id: string;
  asset_id: string;
  asset_name: string | null;
  asset_num: string | null;
  user_id: string;
  user_name: string | null;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Pending' | 'Approved' | 'Technician_Assigned' | 'In_Progress' | 'Resolved';
  technician_name: string | null;
  resolved_at: string | null;
  notes: string | null;
  cost: number | null;
  created_at: string;
}

export interface AuditItem {
  id: string;
  audit_id: string;
  asset_id: string;
  asset_num: string;
  asset_name: string;
  status_verified: string | null;
  condition: 'Good' | 'Damaged' | 'Lost' | null;
  location_verified: string | null;
  notes: string | null;
  discrepancy_found: boolean;
  verified_by: string | null;
  verified_at: string | null;
  verifier_name: string | null;
}

export interface AssetAudit {
  id: string;
  title: string;
  description: string | null;
  scheduled_date: string;
  status: 'Pending' | 'In_Progress' | 'Completed';
  created_at: string;
  items: AuditItem[];
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  status: 'Unread' | 'Read';
  type: 'Overdue' | 'Maintenance' | 'Booking' | 'Audit';
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  user_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  ip_address: string | null;
  created_at: string;
}

export interface KPIs {
  total_assets: number;
  allocated_assets: number;
  maintenance_assets: number;
  available_assets: number;
  total_value: number;
  pending_maintenance: number;
  active_audits: number;
}
