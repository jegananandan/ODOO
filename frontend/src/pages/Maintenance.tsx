import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { maintenanceService } from '../services/api';
import { MaintenanceRequest } from '../types';
import { Card, StatusBadge, Modal } from '../components/UI';
import {
  Wrench, User, DollarSign, Clock, ShieldAlert,
  ArrowRight, CheckCircle, Play, Clipboard
} from 'lucide-react';

export const Maintenance: React.FC = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Status transition state
  const [selectedReq, setSelectedReq] = useState<MaintenanceRequest | null>(null);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: '', technician_name: '', notes: '', cost: 0.0
  });

  const isPowerUser = user && ['Admin', 'Asset_Manager'].includes(user.role);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await maintenanceService.list();
      setRequests(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch maintenance tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleOpenUpdate = (req: MaintenanceRequest) => {
    setSelectedReq(req);
    setUpdateForm({
      status: req.status,
      technician_name: req.technician_name || '',
      notes: req.notes || '',
      cost: req.cost || 0.0
    });
    setIsUpdateOpen(true);
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setError(null);
    try {
      await maintenanceService.updateStatus(selectedReq.id, {
        status: updateForm.status,
        technician_name: updateForm.technician_name || undefined,
        notes: updateForm.notes || undefined,
        cost: updateForm.cost
      });
      setIsUpdateOpen(false);
      fetchRequests();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update maintenance status.');
    }
  };

  // Group requests by column status for Kanban simulation
  const columns = {
    Pending: requests.filter(r => r.status === 'Pending'),
    Approved: requests.filter(r => r.status === 'Approved'),
    In_Progress: requests.filter(r => ['Technician_Assigned', 'In_Progress'].includes(r.status)),
    Resolved: requests.filter(r => r.status === 'Resolved')
  };

  const priorityColors = {
    Low: 'text-slate-400 border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-900',
    Medium: 'text-blue-500 border-blue-100 bg-blue-50/30 dark:border-blue-900/25',
    High: 'text-amber-500 border-amber-100 bg-amber-50/30 dark:border-amber-900/25',
    Critical: 'text-rose-600 border-rose-100 bg-rose-50 dark:border-rose-900/25'
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Maintenance & Servicing Workspace</h1>
        <p className="text-sm text-slate-400">Track structural damage tickets and hardware diagnostics logs</p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-rose-50 border border-rose-100 p-4 text-xs font-semibold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex h-44 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
          {/* Loop over Kanban columns */}
          {Object.entries(columns).map(([colKey, colList]) => {
            const colLabel = colKey.replace('_', ' ');
            return (
              <div key={colKey} className="flex flex-col space-y-4">
                {/* Column header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">{colLabel}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">
                    {colList.length}
                  </span>
                </div>

                {/* Column cards container */}
                <div className="flex-1 space-y-3 min-h-[50vh] rounded-lg bg-slate-50/50 p-2 dark:bg-slate-900/10">
                  {colList.length === 0 ? (
                    <p className="text-[10px] text-center text-slate-400 font-semibold py-8">No tickets in state.</p>
                  ) : (
                    colList.map((req) => (
                      <Card
                        key={req.id}
                        className={`p-4 border hover:border-violet-500 dark:hover:border-violet-500 transition-all ${
                          isPowerUser && req.status !== 'Resolved' ? 'cursor-pointer hover:shadow-xs' : ''
                        }`}
                        onClick={() => isPowerUser && req.status !== 'Resolved' && handleOpenUpdate(req)}
                      >
                        <div className="space-y-3 text-xs">
                          {/* Top badge line */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-violet-600 dark:text-violet-400">{req.asset_num}</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[9px] font-bold ${priorityColors[req.priority]}`}>
                              {req.priority}
                            </span>
                          </div>
                          
                          <p className="font-bold text-slate-800 dark:text-white leading-normal">{req.asset_name}</p>
                          <p className="text-slate-500 dark:text-slate-400 leading-normal">{req.description}</p>
                          
                          {/* Custodian / Technician info */}
                          <div className="border-t border-slate-100 pt-2 dark:border-slate-800 text-[10px] text-slate-400 font-semibold space-y-1">
                            <div className="flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5" />
                              <span>Reporter: {req.user_name}</span>
                            </div>
                            {req.technician_name && (
                              <div className="flex items-center gap-1.5">
                                <Wrench className="h-3.5 w-3.5 text-violet-500" />
                                <span className="text-slate-600 dark:text-slate-350">Tech: {req.technician_name}</span>
                              </div>
                            )}
                            {req.cost ? (
                              <div className="flex items-center gap-1.5">
                                <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="text-slate-600 dark:text-slate-350">Cost: ${req.cost.toFixed(2)}</span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Update maintenance request status modal */}
      <Modal isOpen={isUpdateOpen} onClose={() => setIsUpdateOpen(false)} title={`Transition Maintenance Request`}>
        {error && (
          <div className="mb-4 text-xs font-semibold text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50">
            {error}
          </div>
        )}
        <form onSubmit={handleUpdateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Update Status</label>
            <select
              value={updateForm.status}
              onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Technician_Assigned">Assign Technician</option>
              <option value="In_Progress">Mark In Progress</option>
              <option value="Resolved">Mark Resolved & Release Asset</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Technician Assigned</label>
            <input
              type="text"
              placeholder="e.g. John Carpenter"
              value={updateForm.technician_name}
              onChange={(e) => setUpdateForm({ ...updateForm, technician_name: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Servicing Cost ($)</label>
            <input
              type="number"
              step="0.01"
              value={updateForm.cost}
              onChange={(e) => setUpdateForm({ ...updateForm, cost: parseFloat(e.target.value) || 0.0 })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Resolution / Servicing Notes</label>
            <textarea
              placeholder="e.g. Replaced capacitor on motherboard."
              value={updateForm.notes}
              onChange={(e) => setUpdateForm({ ...updateForm, notes: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white h-20"
            />
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Update Ticket
          </button>
        </form>
      </Modal>
    </div>
  );
};
export default Maintenance;
