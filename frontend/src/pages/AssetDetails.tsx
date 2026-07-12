import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { assetService, allocationService, maintenanceService } from '../services/api';
import { Asset } from '../types';
import { Card, StatusBadge, Modal } from '../components/UI';
import {
  ArrowLeft, QrCode, Upload, Trash2, Calendar, Wrench, Hand, RotateCcw,
  Clock, CheckCircle, Info, ChevronRight, User, AlertTriangle, Download
} from 'lucide-react';

export const AssetDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [asset, setAsset] = useState<Asset | null>(null);
  const [history, setHistory] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Upload state
  const [uploading, setUploading] = useState(false);
  
  // Maintenance Modal state
  const [isMaintOpen, setIsMaintOpen] = useState(false);
  const [maintForm, setMaintForm] = useState({ description: '', priority: 'Medium' });

  // Return modal state
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  
  const isManager = user && ['Admin', 'Asset_Manager'].includes(user.role);

  const fetchDetails = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [assetData, historyData] = await Promise.all([
        assetService.get(id),
        assetService.getHistory(id)
      ]);
      setAsset(assetData);
      setHistory(historyData);
    } catch (err) {
      console.error(err);
      setError('Failed to load asset details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!id || !e.target.files || e.target.files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      await assetService.uploadImage(id, e.target.files[0]);
      fetchDetails();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleMaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    try {
      await maintenanceService.create({
        asset_id: id,
        description: maintForm.description,
        priority: maintForm.priority
      });
      setIsMaintOpen(false);
      setMaintForm({ description: '', priority: 'Medium' });
      fetchDetails();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to submit maintenance request.');
    }
  };

  const handleReturnAsset = async () => {
    if (!history || !id) return;
    // Find active allocation id
    const activeAlloc = history.allocations.find((a: any) => a.status === 'Active' || a.status === 'Overdue');
    if (!activeAlloc) return;
    
    setError(null);
    try {
      await allocationService.return(activeAlloc.id);
      setIsReturnOpen(false);
      fetchDetails();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to return asset.');
    }
  };

  const handleDeleteAsset = async () => {
    if (!id || !window.confirm('Are you sure you want to permanently delete this asset?')) return;
    setError(null);
    try {
      await assetService.delete(id);
      navigate('/assets');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete asset.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-rose-50 border border-rose-100 rounded-xl dark:bg-rose-950/20 dark:border-rose-900/50">
        <AlertTriangle className="h-12 w-12 text-rose-500 mb-3" />
        <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">{error || 'Asset not found'}</h3>
        <Link to="/assets" className="mt-4 text-xs font-bold text-violet-600 hover:underline">Back to Assets</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Back nav & Actions panel */}
      <div className="flex items-center justify-between">
        <Link to="/assets" className="flex items-center gap-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-bold text-sm">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Registry</span>
        </Link>
        <div className="flex items-center gap-2">
          {/* Return Asset button */}
          {isManager && asset.status === 'Allocated' && (
            <button
              onClick={() => setIsReturnOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-350 dark:hover:bg-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Mark Returned</span>
            </button>
          )}
          {/* Request Maintenance */}
          {asset.status !== 'Retired' && asset.status !== 'Disposed' && (
            <button
              onClick={() => setIsMaintOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-350 dark:hover:bg-slate-900"
            >
              <Wrench className="h-4 w-4" />
              <span>Request Maintenance</span>
            </button>
          )}
          {/* Delete button */}
          {isManager && asset.status !== 'Allocated' && asset.status !== 'Under_Maintenance' && (
            <button
              onClick={handleDeleteAsset}
              className="flex items-center gap-1.5 rounded-lg bg-rose-50 border border-transparent px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete Asset</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: General Details Card */}
        <Card className="lg:col-span-2 space-y-6">
          <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{asset.category_name}</span>
              <h2 className="text-xl font-extrabold text-slate-950 dark:text-white mt-1 leading-none">{asset.name}</h2>
              <p className="text-xs font-semibold text-violet-600 mt-1">{asset.asset_num}</p>
            </div>
            <StatusBadge status={asset.status} />
          </div>

          <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-xs font-medium">
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Custodian Department</p>
              <p className="text-slate-800 dark:text-white font-semibold">{asset.department_name || 'Unassigned'}</p>
            </div>
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Location / Placement</p>
              <p className="text-slate-800 dark:text-white font-semibold">{asset.location}</p>
            </div>
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Purchase Cost</p>
              <p className="text-slate-800 dark:text-white font-semibold">${asset.cost.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Purchase Date</p>
              <p className="text-slate-800 dark:text-white font-semibold">{new Date(asset.purchase_date).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Warranty Expiry</p>
              <p className="text-slate-800 dark:text-white font-semibold">
                {asset.warranty_expiry ? new Date(asset.warranty_expiry).toLocaleDateString() : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 font-bold mb-1 uppercase tracking-wide">Date Registered</p>
              <p className="text-slate-800 dark:text-white font-semibold">{new Date(asset.created_at).toLocaleDateString()}</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Description</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {asset.description || 'No description provided for this asset.'}
            </p>
          </div>
        </Card>

        {/* Right: Media & QR Codes Panel */}
        <div className="space-y-6">
          {/* Asset Image */}
          <Card className="flex flex-col items-center justify-center p-6 text-center">
            <div className="relative h-44 w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden">
              {asset.image_url ? (
                <img
                  src={`http://localhost:8000${asset.image_url}`}
                  alt={asset.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-slate-400 text-center p-4">
                  <p className="text-xs font-bold">No Image Uploaded</p>
                  <p className="text-[10px] mt-1 text-slate-400">PNG or JPG under 5MB</p>
                </div>
              )}
            </div>

            {isManager && (
              <label className="mt-4 flex items-center gap-1.5 rounded bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700 cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            )}
          </Card>

          {/* QR Code Deep-Link */}
          <Card className="flex flex-col items-center justify-center p-6 text-center">
            <div className="h-32 w-32 border border-slate-100 dark:border-slate-850 p-2 rounded-lg bg-white flex items-center justify-center">
              <img
                src={assetService.getQRUrl(asset.id)}
                alt="Asset QR Link"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mt-3">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Asset QR Code</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Deep-link URL to mobile detail sheet</p>
            </div>
            <a
              href={assetService.getQRUrl(asset.id)}
              download={`${asset.asset_num}_qrcode.png`}
              className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Image</span>
            </a>
          </Card>
        </div>
      </div>

      {/* Audit History Logs */}
      {history && (
        <Card className="space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Clock className="h-5 w-5 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Asset Operational History Logs</h3>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Allocation History */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Allocation & Custodians</h4>
              <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                {history.allocations.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-400 py-2">No historical allocations registered.</p>
                ) : (
                  history.allocations.map((a: any) => (
                    <div key={a.id} className="flex items-start gap-3 rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-850">
                      <div className="mt-0.5 rounded-full bg-slate-100 p-1 text-slate-500 dark:bg-slate-900">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-slate-850 dark:text-white">
                            {a.user_name || `Dept: ${a.department_name}`}
                          </p>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Allocated: {new Date(a.allocated_at).toLocaleDateString()}
                        </p>
                        {a.returned_at ? (
                          <p className="text-[10px] text-slate-400">
                            Returned: {new Date(a.returned_at).toLocaleDateString()}
                          </p>
                        ) : a.expected_return_date ? (
                          <p className="text-[10px] text-slate-400">
                            Expected Return: {new Date(a.expected_return_date).toLocaleDateString()}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Maintenance History */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Maintenance & Fault Tickets</h4>
              <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                {history.maintenance.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-400 py-2">No maintenance logs registered.</p>
                ) : (
                  history.maintenance.map((m: any) => (
                    <div key={m.id} className="flex items-start gap-3 rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-850">
                      <div className="mt-0.5 rounded-full bg-slate-100 p-1 text-slate-500 dark:bg-slate-900">
                        <Wrench className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-slate-850 dark:text-white">{m.description.substring(0, 30)}...</p>
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">Priority: <span className="font-bold">{m.priority}</span></p>
                        {m.technician_name && (
                          <p className="text-[10px] text-slate-450">Technician: {m.technician_name}</p>
                        )}
                        {m.cost && <p className="text-[10px] text-slate-450">Repair Cost: ${m.cost.toFixed(2)}</p>}
                        <p className="text-[10.5px] text-slate-400 mt-1">Requested: {new Date(m.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Maintenance Request Dialog */}
      <Modal isOpen={isMaintOpen} onClose={() => setIsMaintOpen(false)} title="Request Maintenance">
        <form onSubmit={handleMaintSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Issue Description</label>
            <textarea
              required
              placeholder="Please describe the fault or servicing requirements..."
              value={maintForm.description}
              onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white h-24"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Priority Level</label>
            <select
              value={maintForm.priority}
              onChange={(e) => setMaintForm({ ...maintForm, priority: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Submit Ticket
          </button>
        </form>
      </Modal>

      {/* Return Asset confirmation modal */}
      <Modal isOpen={isReturnOpen} onClose={() => setIsReturnOpen(false)} title="Confirm Asset Return">
        <div className="space-y-4 text-xs font-medium">
          <p className="text-slate-500 dark:text-slate-400 leading-normal">
            Are you sure you want to mark this asset returned? This will close the active allocation and reset the asset status to <StatusBadge status="Available" />.
          </p>
          <div className="flex gap-3 mt-4">
            <button
              onClick={handleReturnAsset}
              className="flex-1 justify-center rounded bg-violet-600 py-2 text-xs font-bold text-white hover:bg-violet-700"
            >
              Confirm Return
            </button>
            <button
              onClick={() => setIsReturnOpen(false)}
              className="flex-1 justify-center rounded border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-350"
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
export default AssetDetails;
