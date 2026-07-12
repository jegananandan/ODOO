import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { departmentService, userService } from '../services/api';
import { Department } from '../types';
import { Card, Modal } from '../components/UI';
import { Building, Plus, Pencil, Trash2, ShieldAlert, Users, Info } from 'lucide-react';

export const Departments: React.FC = () => {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<any[]>([]); // For department manager assignment dropdown
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  
  // Form state
  const [form, setForm] = useState({
    name: '', code: '', description: '', manager_id: ''
  });

  const isManager = user && ['Admin', 'Asset_Manager'].includes(user.role);

  const fetchDepts = async () => {
    setLoading(true);
    try {
      const data = await departmentService.list();
      setDepartments(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch departments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepts();
    // Load potential managers
    const loadEmployees = async () => {
      try {
        const data = await userService.list();
        setEmployees(data);
      } catch (err) {
        console.error(err);
      }
    };
    loadEmployees();
  }, []);

  const handleOpenCreate = () => {
    setSelectedDept(null);
    setForm({ name: '', code: '', description: '', manager_id: '' });
    setIsOpen(true);
  };

  const handleOpenEdit = (dept: Department) => {
    setSelectedDept(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      manager_id: dept.manager_id || ''
    });
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (selectedDept) {
        // Edit
        await departmentService.update(selectedDept.id, {
          ...form,
          manager_id: form.manager_id || null
        });
      } else {
        // Create
        await departmentService.create({
          ...form,
          manager_id: form.manager_id || null
        });
      }
      setIsOpen(false);
      fetchDepts();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to submit department form.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this department?')) return;
    setError(null);
    try {
      await departmentService.delete(id);
      fetchDepts();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete department.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Corporate Departments Directory</h1>
          <p className="text-sm text-slate-400">Total divisions registered: {departments.length}</p>
        </div>
        {isManager && (
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-violet-500/10 hover:bg-violet-700 active:scale-98 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Create Department</span>
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-rose-50 border border-rose-100 p-4 text-xs font-semibold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <Card key={dept.id} className="hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between h-48">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded bg-slate-100 dark:bg-slate-900 text-slate-500">
                    <Building className="h-5 w-5" />
                  </div>
                  <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-450">
                    {dept.code}
                  </span>
                </div>
                
                <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-none">{dept.name}</h3>
                <p className="text-xs text-slate-450 dark:text-slate-400 truncate">{dept.description || 'No description.'}</p>
              </div>

              <div className="border-t border-slate-100 pt-3 dark:border-slate-850 flex items-center justify-between mt-4">
                <div className="flex items-center gap-4 text-[10px] text-slate-400 font-semibold">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    <span>Employees: {dept.employee_count}</span>
                  </div>
                  {dept.manager_name && (
                    <div className="flex items-center gap-1">
                      <span>Manager: <span className="font-bold text-slate-600 dark:text-slate-350">{dept.manager_name}</span></span>
                    </div>
                  )}
                </div>

                {isManager && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(dept)}
                      className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-450 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(dept.id)}
                      className="flex h-7 w-7 items-center justify-center rounded bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={selectedDept ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Department Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Research & Development"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Code / Abbreviation</label>
            <input
              type="text"
              required
              placeholder="e.g. RND"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
            <textarea
              placeholder="Division goals, scopes..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white h-20"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Department Manager</label>
            <select
              value={form.manager_id}
              onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Select Manager (Optional)</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.email})</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            {selectedDept ? 'Update Department' : 'Create Department'}
          </button>
        </form>
      </Modal>
    </div>
  );
};
export default Departments;
