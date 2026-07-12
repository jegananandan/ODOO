import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  LayoutDashboard,
  Package,
  Calendar,
  Wrench,
  ClipboardCheck,
  Building,
  Users,
  LogOut,
  Sun,
  Moon,
  Workflow
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
    { to: '/assets', label: 'Assets', icon: Package, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
    { to: '/bookings', label: 'Bookings', icon: Calendar, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
    { to: '/maintenance', label: 'Maintenance', icon: Wrench, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
    { to: '/audits', label: 'Audits', icon: ClipboardCheck, roles: ['Admin', 'Asset_Manager'] },
    { to: '/departments', label: 'Departments', icon: Building, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
    { to: '/employees', label: 'Employees', icon: Users, roles: ['Admin', 'Asset_Manager', 'Department_Head', 'Employee'] },
  ];

  const filteredItems = navItems.filter(item => !item.roles || (user && item.roles.includes(user.role)));

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-slate-200 bg-white text-slate-900 transition-all dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* Brand logo */}
      <div className="flex h-16 items-center gap-2 px-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-600 text-white shadow-md shadow-violet-500/20">
          <Workflow className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">AssetFlow</h1>
          <span className="text-[10px] text-slate-400 font-medium tracking-widest uppercase">Enterprise</span>
        </div>
      </div>

      {/* Nav list */}
      <nav className="flex-1 space-y-1 px-4 py-6 overflow-y-auto">
        {filteredItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900/50 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Profile & Footer controls */}
      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        {user && (
          <div className="mb-4 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-violet-600 dark:bg-slate-800 dark:text-violet-400">
              {user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}
            </div>
            <div className="overflow-hidden">
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{user.full_name}</p>
              <p className="truncate text-[10px] font-medium text-slate-400">{user.role.replace('_', ' ')}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
            title="Toggle Theme"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-2 h-9 px-3 text-xs font-semibold rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent dark:text-rose-400 dark:hover:bg-rose-950/20"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
export default Sidebar;
