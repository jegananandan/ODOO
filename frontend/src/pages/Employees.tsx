import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/api';
import { User } from '../types';
import { Card, Modal } from '../components/UI';
import { Users, Pencil, ShieldAlert, Award, Shield } from 'lucide-react';

export const Employees: React.FC = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Role Modal states
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isRoleOpen, setIsRoleOpen] = useState(false);
  const [roleForm, setRoleForm] = useState({ role: '' });

  const isAdmin = user && user.role === 'Admin';

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const data = await userService.list();
      setEmployees(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch employee directories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const handleOpenRole = (targetUser: User) => {
    setSelectedUser(targetUser);
    setRoleForm({ role: targetUser.role });
    setIsRoleOpen(true);
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setError(null);
    try {
      await userService.updateRole(selectedUser.id, roleForm.role);
      setIsRoleOpen(false);
      fetchEmployees();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update employee role.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Corporate Employee Directory</h1>
        <p className="text-sm text-slate-400">Total profiles: {employees.length}</p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-rose-50 border border-rose-100 p-4 text-xs font-semibold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold text-slate-400 dark:border-slate-800 dark:bg-slate-950/20">
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Department</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                {isAdmin && <th className="px-6 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-600 dark:text-slate-350">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="text-center py-8 font-bold text-slate-400">Loading directory...</td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          {emp.full_name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}
                        </div>
                        <span className="font-semibold text-slate-850 dark:text-white">{emp.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">{emp.email}</td>
                    <td className="px-6 py-4">{emp.department_name || 'General / Unassigned'}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 font-bold text-[10px] text-slate-700 dark:text-slate-400">
                        {emp.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex h-2 w-2 rounded-full ${emp.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                      <span className="ml-1.5">{emp.is_active ? 'Active' : 'Inactive'}</span>
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-4 text-right">
                        {emp.id !== user?.id && (
                          <button
                            onClick={() => handleOpenRole(emp)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-450 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                            title="Edit Role"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Role Modal */}
      <Modal isOpen={isRoleOpen} onClose={() => setIsRoleOpen(false)} title={`Configure Employee Role: ${selectedUser?.full_name}`}>
        <form onSubmit={handleRoleSubmit} className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-amber-50/50 border border-amber-100 rounded-lg text-xs font-medium text-amber-700 dark:bg-amber-950/15 dark:border-amber-900/30 dark:text-amber-400">
            <Award className="h-5 w-5 shrink-0" />
            <p>Assigning roles grants corresponding administrative dashboard clearances.</p>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Select Role</label>
            <select
              value={roleForm.role}
              onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="Employee">Employee (Standard Access)</option>
              <option value="Department_Head">Department Head (Approver)</option>
              <option value="Asset_Manager">Asset Manager (Operational Control)</option>
              <option value="Admin">Admin (Full Control)</option>
            </select>
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Save Changes
          </button>
        </form>
      </Modal>
    </div>
  );
};
export default Employees;
