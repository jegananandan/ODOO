import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { reportService } from '../services/api';
import { KPIs, ActivityLog } from '../types';
import { Card } from '../components/UI';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  Package, CheckCircle, Wrench, ShieldAlert,
  DollarSign, Clock, ListCollapse
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [utilization, setUtilization] = useState<any[]>([]);
  const [deptStats, setDeptStats] = useState<any[]>([]);
  const [maintStats, setMaintStats] = useState<any | null>(null);
  const [heatmap, setHeatmap] = useState<any[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const isPowerUser = user && ['Admin', 'Asset_Manager'].includes(user.role);

  const fetchDashboardData = async () => {
    try {
      if (isPowerUser) {
        const [kpiData, utilData, deptData, maintData, heatData, logsData] = await Promise.all([
          reportService.getKPIs(),
          reportService.getUtilization(),
          reportService.getDepartmentStats(),
          reportService.getMaintenanceStats(),
          reportService.getBookingsHeatmap(),
          reportService.getActivityLogs(0, 10),
        ]);
        setKpis(kpiData);
        setUtilization(utilData);
        setDeptStats(deptData);
        setMaintStats(maintData);
        setHeatmap(heatData);
        setActivities(logsData);
      } else {
        // Standard user dashboard - simple placeholders or subset
        const heatData = await reportService.getBookingsHeatmap();
        setHeatmap(heatData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
      </div>
    );
  }

  // Colors for charts
  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6'];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header and Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Enterprise Asset Dashboard</h1>
        <p className="text-sm text-slate-400">Welcome, {user?.full_name}. Here is your operations overview.</p>
      </div>

      {isPowerUser && kpis && (
        <>
          {/* KPI metrics cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="flex items-center gap-4 hover:shadow-md transition-shadow">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/30 dark:text-violet-400">
                <Package className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Total Assets</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{kpis.total_assets}</h3>
              </div>
            </Card>

            <Card className="flex items-center gap-4 hover:shadow-md transition-shadow">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400">
                <CheckCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Allocated</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{kpis.allocated_assets}</h3>
              </div>
            </Card>

            <Card className="flex items-center gap-4 hover:shadow-md transition-shadow">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400">
                <Wrench className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Maintenance</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{kpis.maintenance_assets}</h3>
              </div>
            </Card>

            <Card className="flex items-center gap-4 hover:shadow-md transition-shadow">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400">
                <DollarSign className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Total Value</p>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">${kpis.total_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
            </Card>
          </div>

          {/* Visualizations Panel */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Department Valuation bar chart */}
            <Card>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6">Valuation by Department</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptStats}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="department_code" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} />
                    <Bar dataKey="total_value" fill="#6366f1" radius={[4, 4, 0, 0]} name="Valuation ($)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Category Utilization Line chart */}
            <Card>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6">Asset Allocation Rate by Category</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={utilization} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis dataKey="category_code" type="category" stroke="#94a3b8" fontSize={12} tickLine={false} width={50} />
                    <Tooltip />
                    <Bar dataKey="utilization_rate" fill="#10b981" radius={[0, 4, 4, 0]} name="Allocation Rate (%)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Maintenance Priority Pie Chart */}
            <Card>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6">Maintenance Priority Breakdown</h3>
              <div className="flex h-72 items-center justify-center">
                {maintStats && maintStats.total_requests > 0 ? (
                  <div className="flex w-full items-center justify-around">
                    <div className="h-56 w-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={Object.entries(maintStats.priority_breakdown).map(([k, v]) => ({ name: k, value: v }))}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {Object.entries(maintStats.priority_breakdown).map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2">
                      {Object.entries(maintStats.priority_breakdown).map(([k, v], index) => (
                        <div key={k} className="flex items-center gap-2 text-xs">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                          <span className="font-semibold text-slate-500">{k}: {v as number}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-400">No active maintenance records</p>
                )}
              </div>
            </Card>

            {/* Booking Weekday Heatmap */}
            <Card>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6">Resource Booking Heatmap</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={heatmap}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="booking_count" stroke="#6366f1" fill="rgba(99, 102, 241, 0.1)" strokeWidth={2} name="Bookings Count" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Activity Logs history table */}
          <Card>
            <div className="flex items-center gap-2 mb-6">
              <Clock className="h-5 w-5 text-slate-500" />
              <h3 className="text-sm font-bold text-slate-850 dark:text-slate-250">Recent System Activity Logs</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 dark:border-slate-800">
                    <th className="pb-3">Timestamp</th>
                    <th className="pb-3">Operator</th>
                    <th className="pb-3">Action</th>
                    <th className="pb-3">Description</th>
                    <th className="pb-3">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {activities.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                      <td className="py-3">{new Date(log.created_at).toLocaleString()}</td>
                      <td className="py-3 font-semibold text-slate-800 dark:text-white">{log.user_name}</td>
                      <td className="py-3">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 font-bold text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-400">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3">{log.description}</td>
                      <td className="py-3 text-slate-400">{log.ip_address || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {!isPowerUser && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Simple Employee landing widget */}
          <Card className="flex flex-col items-center justify-center text-center p-12">
            <Package className="h-16 w-16 text-violet-500 mb-4 animate-bounce" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Asset Catalog Access</h3>
            <p className="text-sm text-slate-400 mt-2 max-w-sm">
              Use the sidebar navigation to view assets allocated to you, submit maintenance reports, or book conference vehicles/resources.
            </p>
          </Card>

          <Card>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6">Upcoming Resource Bookings</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={heatmap}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="booking_count" stroke="#6366f1" fill="rgba(99, 102, 241, 0.1)" strokeWidth={2} name="Bookings Count" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
export default Dashboard;
