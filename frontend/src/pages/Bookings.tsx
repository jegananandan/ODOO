import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { bookingService } from '../services/api';
import { Booking } from '../types';
import { Card, StatusBadge } from '../components/UI';
import { Calendar as CalendarIcon, Clock, Ban, Info, ShieldAlert, ArrowRight } from 'lucide-react';

export const Bookings: React.FC = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const data = await bookingService.list();
      setBookings(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch bookings list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancelBooking = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this booking reservation?')) return;
    setError(null);
    try {
      await bookingService.cancel(id);
      fetchBookings();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to cancel booking.');
    }
  };

  // Group by date for a timeline view
  const upcomingBookings = bookings
    .filter(b => b.status === 'Approved' && new Date(b.end_time) >= new Date())
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

  const pastBookings = bookings
    .filter(b => b.status === 'Cancelled' || new Date(b.end_time) < new Date())
    .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Resource Bookings & Scheduling</h1>
        <p className="text-sm text-slate-400">View and manage shared corporate resource timelines</p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg bg-rose-50 border border-rose-100 p-4 text-xs font-semibold text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-400">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Cols: Timeline / Scheduled reservations */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <CalendarIcon className="h-5 w-5 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Active & Upcoming Bookings</h3>
          </div>

          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
            </div>
          ) : upcomingBookings.length === 0 ? (
            <Card className="flex flex-col items-center justify-center py-12 text-center">
              <Info className="h-10 w-10 text-slate-300 dark:text-slate-700" />
              <h4 className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-400">No upcoming bookings scheduled</h4>
              <p className="text-[10px] text-slate-400 mt-1 max-w-xs">
                To schedule a booking, navigate to the Asset directory and select an Available asset.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {upcomingBookings.map((b) => (
                <Card key={b.id} className="hover:shadow-md transition-shadow relative overflow-hidden">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {b.asset_num}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-none">
                        {b.asset_name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{b.purpose}</p>
                      
                      <div className="flex items-center gap-3 text-[10px] text-slate-400 font-semibold mt-2">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{new Date(b.start_time).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                        <ArrowRight className="h-3 w-3" />
                        <span>{new Date(b.end_time).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right hidden md:block">
                        <p className="text-[10px] text-slate-400">Booked By</p>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{b.user_name}</p>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        {(user?.id === b.user_id || user?.role === 'Admin' || user?.role === 'Asset_Manager') && (
                          <button
                            onClick={() => handleCancelBooking(b.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-100 text-rose-600 hover:bg-rose-50 dark:border-rose-950/20 dark:text-rose-400"
                            title="Cancel Booking"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Past / Cancelled History */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Clock className="h-5 w-5 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Past & Cancelled Bookings</h3>
          </div>

          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            {pastBookings.length === 0 ? (
              <p className="text-xs font-semibold text-slate-400">No past bookings record.</p>
            ) : (
              pastBookings.map((b) => (
                <div key={b.id} className="rounded-lg border border-slate-100 bg-white p-4 text-xs dark:border-slate-850 dark:bg-slate-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[130px]">
                      {b.asset_name}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-normal">{b.purpose}</p>
                  <p className="text-[9px] text-slate-400 mt-2">
                    {new Date(b.start_time).toLocaleDateString()} {new Date(b.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default Bookings;
