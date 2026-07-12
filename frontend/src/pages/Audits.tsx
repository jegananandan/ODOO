import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { auditService, assetService } from '../services/api';
import { AssetAudit, AuditItem, Asset } from '../types';
import { Card, StatusBadge, Modal } from '../components/UI';
import {
  ClipboardCheck, AlertCircle, CheckCircle, Clock, Plus,
  ShieldAlert, ChevronRight, User, MapPin, Eye, BookOpen, AlertTriangle
} from 'lucide-react';

export const Audits: React.FC = () => {
  const { user } = useAuth();
  
  // Audits lists
  const [audits, setAudits] = useState<AssetAudit[]>([]);
  const [selectedAudit, setSelectedAudit] = useState<AssetAudit | null>(null);
  const [discrepancies, setDiscrepancies] = useState<AuditItem[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]); // For choosing assets in schedule modal
  
  // Modals
  const [isSchedOpen, setIsSchedOpen] = useState(false);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<AuditItem | null>(null);

  // Form states
  const [schedForm, setSchedForm] = useState({
    title: '', description: '', scheduled_date: '', asset_ids: [] as string[]
  });
  
  const [verifyForm, setVerifyForm] = useState({
    status_verified: '', condition: 'Good', location_verified: '', notes: ''
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAudits = async () => {
    setLoading(true);
    try {
      const data = await auditService.list();
      setAudits(data);
      if (selectedAudit) {
        // Refresh selected audit details
        const updated = data.find((a: any) => a.id === selectedAudit.id);
        if (updated) {
          setSelectedAudit(updated);
          // Load discrepancies
          const disc = await auditService.getDiscrepancies(updated.id);
          setDiscrepancies(disc);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch audit cycles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudits();
    // Load assets for scheduler dropdown
    const loadAssets = async () => {
      try {
        const data = await assetService.list();
        setAssets(data);
      } catch (err) {
        console.error(err);
      }
    };
    loadAssets();
  }, []);

  const handleSelectAudit = async (audit: AssetAudit) => {
    setSelectedAudit(audit);
    try {
      const disc = await auditService.getDiscrepancies(audit.id);
      setDiscrepancies(disc);
    } catch (err) {
      console.error(err);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (schedForm.asset_ids.length === 0) {
      setError('Please select at least one asset to audit.');
      return;
    }
    setError(null);
    try {
      await auditService.create(schedForm);
      setIsSchedOpen(false);
      setSchedForm({ title: '', description: '', scheduled_date: '', asset_ids: [] });
      fetchAudits();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to schedule audit cycle.');
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !selectedAudit) return;
    setError(null);
    try {
      await auditService.verifyItem(selectedItem.id, verifyForm);
      setIsVerifyOpen(false);
      
      // Reload current audit states
      const updatedList = await auditService.list();
      setAudits(updatedList);
      const updatedAudit = updatedList.find((a: any) => a.id === selectedAudit.id);
      if (updatedAudit) {
        setSelectedAudit(updatedAudit);
        const disc = await auditService.getDiscrepancies(updatedAudit.id);
        setDiscrepancies(disc);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to verify asset.');
    }
  };

  const handleCompleteAudit = async () => {
    if (!selectedAudit) return;
    if (!window.confirm('Are you sure you want to lock and finalize this audit cycle? This action is permanent.')) return;
    setError(null);
    try {
      await auditService.complete(selectedAudit.id);
      fetchAudits();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to complete audit cycle.');
    }
  };

  const handleAssetSelectToggle = (id: string) => {
    setSchedForm(prev => {
      const exists = prev.asset_ids.includes(id);
      if (exists) {
        return { ...prev, asset_ids: prev.asset_ids.filter(x => x !== id) };
      } else {
        return { ...prev, asset_ids: [...prev.asset_ids, id] };
      }
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Physical Asset Audits Workspace</h1>
          <p className="text-sm text-slate-400">Validate item conditions, counts, and discrepancies</p>
        </div>
        <button
          onClick={() => setIsSchedOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-violet-500/10 hover:bg-violet-700 active:scale-98 transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>New Audit Cycle</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-rose-50 border border-rose-100 p-4 text-xs font-semibold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Col: Audit cycles lists */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-150 pb-2 dark:border-slate-800">
            <Clock className="h-5 w-5 text-slate-500" />
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Audit Cycles</span>
          </div>

          <div className="space-y-3">
            {loading && audits.length === 0 ? (
              <p className="text-xs font-semibold text-slate-400 text-center py-6">Loading...</p>
            ) : audits.length === 0 ? (
              <p className="text-xs font-semibold text-slate-400">No scheduled audits record.</p>
            ) : (
              audits.map((a) => (
                <div
                  key={a.id}
                  onClick={() => handleSelectAudit(a)}
                  className={`cursor-pointer rounded-xl border p-4 text-xs transition-all ${
                    selectedAudit?.id === a.id
                      ? 'border-violet-500 bg-violet-50/10 dark:bg-violet-950/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-850 dark:text-white">{a.title}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="text-slate-400 text-[10px] mt-1">
                    Scheduled: {new Date(a.scheduled_date).toLocaleDateString()}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1 leading-normal">{a.description}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right 2 Cols: Details checklist & Discrepancies report */}
        <div className="lg:col-span-2 space-y-6">
          {selectedAudit ? (
            <div className="space-y-6">
              {/* Header card info */}
              <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white leading-none">{selectedAudit.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5">Cycle ID: {selectedAudit.id}</p>
                </div>
                {selectedAudit.status !== 'Completed' && (
                  <button
                    onClick={handleCompleteAudit}
                    className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <CheckCircle className="h-4 w-4" />
                    <span>Finalize & Complete</span>
                  </button>
                )}
              </Card>

              {/* Verified Items lists */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <ClipboardCheck className="h-5 w-5 text-slate-500" />
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Verification Checklist</h4>
                </div>

                <div className="space-y-3">
                  {selectedAudit.items.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-150 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-950/20">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-violet-600 dark:text-violet-400">{item.asset_num}</span>
                            <span className="font-bold text-slate-800 dark:text-white">{item.asset_name}</span>
                          </div>
                          
                          {item.verified_at ? (
                            <div className="space-y-1 text-[10px] text-slate-400 font-semibold pt-1">
                              <div className="flex items-center gap-1">
                                <User className="h-3.5 w-3.5" />
                                <span>Verified by {item.verifier_name}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                <span>Location verified: {item.location_verified}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Eye className="h-3.5 w-3.5" />
                                <span>Status: {item.status_verified} | Condition: {item.condition}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">Not yet inspected</span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {item.discrepancy_found && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-100 px-2 py-0.5 text-[9px] font-extrabold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>Discrepancy</span>
                            </span>
                          )}
                          
                          {selectedAudit.status !== 'Completed' && (
                            <button
                              onClick={() => { setSelectedItem(item); setVerifyForm({ status_verified: item.status_verified || 'Available', condition: item.condition || 'Good', location_verified: item.location_verified || '', notes: item.notes || '' }); setIsVerifyOpen(true); }}
                              className="rounded bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-violet-700 transition-colors"
                            >
                              Verify
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Discrepancy report preview */}
              {discrepancies.length > 0 && (
                <div className="rounded-xl border border-rose-150 bg-rose-50/10 p-6 dark:border-rose-900/30">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 mb-4">
                    <AlertCircle className="h-5 w-5" />
                    <h4 className="text-sm font-bold">Discrepancy Report Preview</h4>
                  </div>
                  <div className="overflow-x-auto text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-rose-100 dark:border-rose-900/40 text-[10px] text-rose-700 dark:text-rose-400">
                          <th className="pb-2">Asset</th>
                          <th className="pb-2">Inspected Location</th>
                          <th className="pb-2">Condition</th>
                          <th className="pb-2">Verified State</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100/45 dark:divide-rose-900/20">
                        {discrepancies.map((d) => (
                          <tr key={d.id}>
                            <td className="py-2.5 font-bold text-slate-800 dark:text-white">{d.asset_name} ({d.asset_num})</td>
                            <td className="py-2.5">{d.location_verified}</td>
                            <td className="py-2.5 font-extrabold text-rose-600 dark:text-rose-400">{d.condition}</td>
                            <td className="py-2.5">{d.status_verified}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Card className="flex flex-col items-center justify-center py-16 text-center">
              <ClipboardCheck className="h-14 w-14 text-slate-300 dark:text-slate-800" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-4">Select an Audit Cycle</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Select an audit from the left sidebar to execute verifications, view reports, or complete the checklist.
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* 1. Schedule Audit Modal */}
      <Modal isOpen={isSchedOpen} onClose={() => setIsSchedOpen(false)} title="Schedule New Inventory Audit">
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Audit Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Q3 Server Room Audit"
              value={schedForm.title}
              onChange={(e) => setSchedForm({ ...schedForm, title: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
            <textarea
              placeholder="Define scope, verifier instructions, etc..."
              value={schedForm.description}
              onChange={(e) => setSchedForm({ ...schedForm, description: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white h-20"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Scheduled Date</label>
            <input
              type="date"
              required
              value={schedForm.scheduled_date}
              onChange={(e) => setSchedForm({ ...schedForm, scheduled_date: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">Select Assets to include</label>
            <div className="border border-slate-200 dark:border-slate-800 rounded max-h-40 overflow-y-auto p-2 space-y-1">
              {assets.map((a) => (
                <label key={a.id} className="flex items-center gap-2 p-1 hover:bg-slate-50 dark:hover:bg-slate-900 rounded cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={schedForm.asset_ids.includes(a.id)}
                    onChange={() => handleAssetSelectToggle(a.id)}
                    className="accent-violet-600"
                  />
                  <span className="font-bold text-violet-600 dark:text-violet-400">{a.asset_num}</span>
                  <span className="truncate">{a.name}</span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Confirm Schedule
          </button>
        </form>
      </Modal>

      {/* 2. Verify Item Modal */}
      <Modal isOpen={isVerifyOpen} onClose={() => setIsVerifyOpen(false)} title={`Verify Asset: ${selectedItem?.asset_name}`}>
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Inspected State Status</label>
            <select
              value={verifyForm.status_verified}
              onChange={(e) => setVerifyForm({ ...verifyForm, status_verified: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="Available">Available</option>
              <option value="Allocated">Allocated</option>
              <option value="Reserved">Reserved</option>
              <option value="Under_Maintenance">Under Maintenance</option>
              <option value="Lost">Lost</option>
              <option value="Retired">Retired</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Hardware Condition</label>
            <select
              value={verifyForm.condition}
              onChange={(e) => setVerifyForm({ ...verifyForm, condition: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="Good">Good</option>
              <option value="Damaged">Damaged / Servicing Needed</option>
              <option value="Lost">Lost / Unaccounted For</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Physical Verified Location</label>
            <input
              type="text"
              required
              placeholder="e.g. Room 402, Server Rack B"
              value={verifyForm.location_verified}
              onChange={(e) => setVerifyForm({ ...verifyForm, location_verified: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Inspector Verification Notes</label>
            <input
              type="text"
              placeholder="e.g. Verified with Sarah Jenkins."
              value={verifyForm.notes}
              onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Confirm Verification
          </button>
        </form>
      </Modal>
    </div>
  );
};
export default Audits;
