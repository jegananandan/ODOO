import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  assetService, categoryService, departmentService,
  allocationService, bookingService
} from '../services/api';
import { Asset, Category, Department } from '../types';
import { Card, StatusBadge, Modal } from '../components/UI';
import {
  Search, Filter, Plus, ArrowUpDown, Calendar, Hand, Wrench, MoreVertical,
  Laptop, ChevronLeft, ChevronRight, Download
} from 'lucide-react';

export const Assets: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  // Data lists
  const [assets, setAssets] = useState<Asset[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  
  // Filtering & query states
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [sortBy, setSortBy] = useState('asset_num');
  const [sortOrder, setSortOrder] = useState('asc');
  
  // Pagination
  const [page, setPage] = useState(1);
  const limit = 10;
  
  // Modal states
  const [isRegOpen, setIsRegOpen] = useState(false);
  const [isAllocOpen, setIsAllocOpen] = useState(false);
  const [isBookOpen, setIsBookOpen] = useState(false);
  
  // Selection/Target asset
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  // Form states
  const [regForm, setRegForm] = useState({
    name: '', description: '', category_id: '', cost: 0.0,
    purchase_date: '', warranty_expiry: '', department_id: '', location: ''
  });
  
  const [allocForm, setAllocForm] = useState({
    user_id: '', department_id: '', expected_return_date: '', notes: ''
  });
  const [usersList, setUsersList] = useState<any[]>([]); // For allocation target user dropdown

  const [bookForm, setBookForm] = useState({
    start_time: '', end_time: '', purpose: ''
  });
  
  // General UI state
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isManager = user && ['Admin', 'Asset_Manager'].includes(user.role);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const data = await assetService.list({
        search: search || undefined,
        status_filter: statusFilter || undefined,
        category_id: catFilter || undefined,
        department_id: deptFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder
      });
      setAssets(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [search, statusFilter, catFilter, deptFilter, sortBy, sortOrder]);

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [cats, depts] = await Promise.all([
          categoryService.list(),
          departmentService.list()
        ]);
        setCategories(cats);
        setDepartments(depts);
      } catch (err) {
        console.error(err);
      }
    };
    fetchMetadata();
  }, []);

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await assetService.create({
        ...regForm,
        department_id: regForm.department_id || null,
        warranty_expiry: regForm.warranty_expiry || null
      });
      setIsRegOpen(false);
      setRegForm({
        name: '', description: '', category_id: '', cost: 0.0,
        purchase_date: '', warranty_expiry: '', department_id: '', location: ''
      });
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to register asset');
    }
  };

  const handleAllocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    setError(null);
    try {
      await allocationService.create({
        asset_id: selectedAsset.id,
        user_id: allocForm.user_id || null,
        department_id: allocForm.department_id || null,
        expected_return_date: allocForm.expected_return_date || null,
        notes: allocForm.notes
      });
      setIsAllocOpen(false);
      setAllocForm({ user_id: '', department_id: '', expected_return_date: '', notes: '' });
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to allocate asset');
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    setError(null);
    try {
      await bookingService.create({
        asset_id: selectedAsset.id,
        start_time: new Date(bookForm.start_time).toISOString(),
        end_time: new Date(bookForm.end_time).toISOString(),
        purpose: bookForm.purpose
      });
      setIsBookOpen(false);
      setBookForm({ start_time: '', end_time: '', purpose: '' });
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create booking');
    }
  };

  // Load target users for allocation dropdown
  useEffect(() => {
    if (isAllocOpen) {
      const loadUsers = async () => {
        try {
          const response = await fetch('http://localhost:8000/api/users', {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('assetflow_token')}` }
          });
          const data = await response.json();
          setUsersList(data);
        } catch (err) {
          console.error(err);
        }
      };
      loadUsers();
    }
  }, [isAllocOpen]);

  // Paginated elements
  const paginatedAssets = assets.slice((page - 1) * limit, page * limit);
  const totalPages = Math.ceil(assets.length / limit) || 1;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title block */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Corporate Assets Registry</h1>
          <p className="text-sm text-slate-400">Total registered items: {assets.length}</p>
        </div>
        {isManager && (
          <button
            onClick={() => setIsRegOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-violet-500/10 hover:bg-violet-700 active:scale-98 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Register Asset</span>
          </button>
        )}
      </div>

      {/* Query filters panel */}
      <Card className="grid grid-cols-1 gap-4 md:grid-cols-4 items-center">
        {/* Search */}
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="h-4.5 w-4.5" />
          </span>
          <input
            type="text"
            placeholder="Search by code, title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-4 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {/* Status */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 py-1.5 px-3 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          <option value="">Filter by Status</option>
          <option value="Available">Available</option>
          <option value="Allocated">Allocated</option>
          <option value="Reserved">Reserved</option>
          <option value="Under_Maintenance">Under Maintenance</option>
          <option value="Lost">Lost</option>
          <option value="Retired">Retired</option>
        </select>

        {/* Category */}
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-lg border border-slate-200 py-1.5 px-3 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          <option value="">Filter by Category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {/* Department */}
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-slate-200 py-1.5 px-3 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          <option value="">Filter by Department</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </Card>

      {/* Main Grid Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold text-slate-400 dark:border-slate-800 dark:bg-slate-950/20">
                <th className="px-6 py-4 cursor-pointer" onClick={() => handleSort('asset_num')}>
                  <div className="flex items-center gap-1.5">
                    <span>Asset ID</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th className="px-6 py-4 cursor-pointer" onClick={() => handleSort('name')}>
                  <div className="flex items-center gap-1.5">
                    <span>Name</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Custodian</th>
                <th className="px-6 py-4 cursor-pointer" onClick={() => handleSort('status')}>
                  <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-600 dark:text-slate-350">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 font-bold text-slate-400">Loading catalog items...</td>
                </tr>
              ) : paginatedAssets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 font-bold text-slate-400">No assets found matching requirements.</td>
                </tr>
              ) : (
                paginatedAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors">
                    <td className="px-6 py-4 font-bold text-violet-600 dark:text-violet-400">
                      <Link to={`/assets/${asset.id}`} className="hover:underline">{asset.asset_num}</Link>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded bg-slate-100 dark:bg-slate-850 flex items-center justify-center text-slate-400 overflow-hidden">
                          {asset.image_url ? (
                            <img src={`http://localhost:8000${asset.image_url}`} alt={asset.name} className="h-full w-full object-cover" />
                          ) : (
                            <Laptop className="h-4 w-4" />
                          )}
                        </div>
                        <span className="font-semibold text-slate-855 dark:text-white">{asset.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">{asset.category_name}</td>
                    <td className="px-6 py-4">{asset.location}</td>
                    <td className="px-6 py-4">{asset.department_name || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={asset.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Allocate */}
                        {isManager && asset.status === 'Available' && (
                          <button
                            onClick={() => { setSelectedAsset(asset); setIsAllocOpen(true); }}
                            className="flex h-7 w-7 items-center justify-center rounded bg-violet-50 text-violet-600 hover:bg-violet-100 dark:bg-violet-950/20 dark:text-violet-400 dark:hover:bg-violet-950/50"
                            title="Allocate Asset"
                          >
                            <Hand className="h-4 w-4" />
                          </button>
                        )}
                        {/* Book */}
                        {asset.status === 'Available' && (
                          <button
                            onClick={() => { setSelectedAsset(asset); setIsBookOpen(true); }}
                            className="flex h-7 w-7 items-center justify-center rounded bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                            title="Schedule Booking"
                          >
                            <Calendar className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        <div className="flex items-center justify-between border-t border-slate-150 px-6 py-4 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-400">
            Showing {(page - 1) * limit + 1} to {Math.min(page * limit, assets.length)} of {assets.length} items
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-350">{page} / {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* 1. Register Modal */}
      <Modal isOpen={isRegOpen} onClose={() => setIsRegOpen(false)} title="Register Asset">
        {error && (
          <div className="mb-4 text-xs font-semibold text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50">
            {error}
          </div>
        )}
        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Asset Name</label>
            <input
              type="text"
              required
              value={regForm.name}
              onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
            <textarea
              value={regForm.description}
              onChange={(e) => setRegForm({ ...regForm, description: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white h-20"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Category</label>
              <select
                required
                value={regForm.category_id}
                onChange={(e) => setRegForm({ ...regForm, category_id: e.target.value })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Cost ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={regForm.cost}
                onChange={(e) => setRegForm({ ...regForm, cost: parseFloat(e.target.value) || 0 })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Purchase Date</label>
              <input
                type="date"
                required
                value={regForm.purchase_date}
                onChange={(e) => setRegForm({ ...regForm, purchase_date: e.target.value })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Warranty Expiry</label>
              <input
                type="date"
                value={regForm.warranty_expiry}
                onChange={(e) => setRegForm({ ...regForm, warranty_expiry: e.target.value })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Department Assigned</label>
              <select
                value={regForm.department_id}
                onChange={(e) => setRegForm({ ...regForm, department_id: e.target.value })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Location</label>
              <input
                type="text"
                required
                value={regForm.location}
                onChange={(e) => setRegForm({ ...regForm, location: e.target.value })}
                className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Create Asset
          </button>
        </form>
      </Modal>

      {/* 2. Allocation Modal */}
      <Modal isOpen={isAllocOpen} onClose={() => setIsAllocOpen(false)} title={`Allocate Asset: ${selectedAsset?.name}`}>
        {error && (
          <div className="mb-4 text-xs font-semibold text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50">
            {error}
          </div>
        )}
        <form onSubmit={handleAllocationSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Target Employee</label>
            <select
              value={allocForm.user_id}
              onChange={(e) => setAllocForm({ ...allocForm, user_id: e.target.value, department_id: '' })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Select Employee</option>
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>{u.full_name} ({u.email})</option>
              ))}
            </select>
          </div>
          <div className="text-center text-xs font-bold text-slate-400 uppercase tracking-widest my-2">OR</div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Target Department</label>
            <select
              value={allocForm.department_id}
              onChange={(e) => setAllocForm({ ...allocForm, department_id: e.target.value, user_id: '' })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Expected Return Date</label>
            <input
              type="datetime-local"
              value={allocForm.expected_return_date}
              onChange={(e) => setAllocForm({ ...allocForm, expected_return_date: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Notes</label>
            <input
              type="text"
              value={allocForm.notes}
              onChange={(e) => setAllocForm({ ...allocForm, notes: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Confirm Allocation
          </button>
        </form>
      </Modal>

      {/* 3. Booking Modal */}
      <Modal isOpen={isBookOpen} onClose={() => setIsBookOpen(false)} title={`Book Resource: ${selectedAsset?.name}`}>
        {error && (
          <div className="mb-4 text-xs font-semibold text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50">
            {error}
          </div>
        )}
        <form onSubmit={handleBookingSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Start Time</label>
            <input
              type="datetime-local"
              required
              value={bookForm.start_time}
              onChange={(e) => setBookForm({ ...bookForm, start_time: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">End Time</label>
            <input
              type="datetime-local"
              required
              value={bookForm.end_time}
              onChange={(e) => setBookForm({ ...bookForm, end_time: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Purpose</label>
            <input
              type="text"
              required
              placeholder="e.g. Travel to client office"
              value={bookForm.purpose}
              onChange={(e) => setBookForm({ ...bookForm, purpose: e.target.value })}
              className="w-full rounded border border-slate-200 p-2 text-xs outline-none focus:border-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="flex w-full justify-center rounded bg-violet-600 py-2.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            Confirm Booking
          </button>
        </form>
      </Modal>
    </div>
  );
};
export default Assets;
