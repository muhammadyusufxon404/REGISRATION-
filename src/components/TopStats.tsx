import React from 'react';
import { Student, StudentStatus, STATUS_OPTIONS } from '../types';
import { 
  Users, Clock, TrendingUp, AlertCircle, CheckCircle2, 
  XCircle, Filter, Bell, Calendar, Sparkles, FileSpreadsheet, Download, Trash2
} from 'lucide-react';
import { getSevenDaysAgoDate, getTodayDate } from '../utils/excelExporter';
import { getStudentRegistrationDateTime } from '../utils/dateUtils';

interface TopStatsProps {
  students: Student[];
  selectedStatusFilter: string;
  onSelectStatusFilter: (status: string) => void;
  onExportDailyStats: () => void;
  onExportWeeklyStats: () => void;
  onExportAllStudents: () => void;
  onClearAllData: () => void;
  readOnly?: boolean;
}

export default function TopStats({
  students,
  selectedStatusFilter,
  onSelectStatusFilter,
  onExportDailyStats,
  onExportWeeklyStats,
  onExportAllStudents,
  onClearAllData,
  readOnly = false
}: TopStatsProps) {
  const total = students.length;
  const todayStr = getTodayDate();
  const sevenDaysAgo = getSevenDaysAgoDate();
  const dailyStudentsCount = students.filter(s => getStudentRegistrationDateTime(s).ymd === todayStr).length;
  const weeklyStudentsCount = students.filter(s => getStudentRegistrationDateTime(s).ymd >= sevenDaysAgo).length;

  // Calculate breakdown per status
  const counts = STATUS_OPTIONS.reduce((acc, status) => {
    acc[status] = students.filter(s => (s.status || '🟡 Yangi murojaat') === status).length;
    return acc;
  }, {} as Record<StudentStatus, number>);

  const enrolledCount = counts['🟢 O‘qishga qoldi'] || 0;
  const trialCount = counts['🟠 Sinov darsiga keldi'] || 0;
  const conversionRate = total > 0 ? Math.round((enrolledCount / total) * 100) : 0;

  // Map status metadata
  const statusConfig: Record<StudentStatus, { title: string; color: string; activeColor: string; icon: React.ReactNode; border: string }> = {
    '🟡 Yangi murojaat': {
      title: 'Yangi murojaatlar',
      color: 'bg-amber-50/80 text-amber-900 border-amber-200/80 hover:bg-amber-100/80 hover:border-amber-300',
      activeColor: 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-300',
      border: 'border-l-4 border-l-amber-500',
      icon: <Clock className="w-4 h-4 text-amber-500" />
    },
    '🟠 Sinov darsiga keldi': {
      title: 'Sinov darsida',
      color: 'bg-orange-50/80 text-orange-900 border-orange-200/80 hover:bg-orange-100/80 hover:border-orange-300',
      activeColor: 'bg-gradient-to-br from-orange-500 to-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300',
      border: 'border-l-4 border-l-orange-500',
      icon: <AlertCircle className="w-4 h-4 text-orange-500" />
    },
    '🟢 O‘qishga qoldi': {
      title: 'O‘qishga qoldi',
      color: 'bg-emerald-50/80 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100/80 hover:border-emerald-300',
      activeColor: 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white border-emerald-700 shadow-md ring-2 ring-emerald-300',
      border: 'border-l-4 border-l-emerald-500',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />
    },
    '🔴 Rad etdi': {
      title: 'Rad etdi',
      color: 'bg-rose-50/80 text-rose-900 border-rose-200/80 hover:bg-rose-100/80 hover:border-rose-300',
      activeColor: 'bg-gradient-to-br from-rose-600 to-rose-700 text-white border-rose-700 shadow-md ring-2 ring-rose-300',
      border: 'border-l-4 border-l-rose-500',
      icon: <XCircle className="w-4 h-4 text-rose-500" />
    },
    '⚪️ Keyinroq keladi': {
      title: 'Keyinroq keladi',
      color: 'bg-slate-100/80 text-slate-800 border-slate-200 hover:bg-slate-200/80 hover:border-slate-300',
      activeColor: 'bg-gradient-to-br from-slate-700 to-slate-800 text-white border-slate-800 shadow-md ring-2 ring-slate-400',
      border: 'border-l-4 border-l-slate-400',
      icon: <Calendar className="w-4 h-4 text-slate-500" />
    }
  };

  return (
    <div className="space-y-4">
      {/* High-Density Stat Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 select-none">
        
        {/* Total Card */}
        <div
          onClick={() => onSelectStatusFilter('all')}
          className={`mini-card cursor-pointer transition-all ${
            selectedStatusFilter === 'all'
              ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50/70 shadow-sm'
              : 'hover:border-slate-300 bg-white'
          }`}
          id="stat-card-total"
        >
          <div className="meta text-slate-500">Jami Murojaat</div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 my-1">{total}</div>
          <div className="meta text-[10px] text-slate-400">100% of volume</div>
        </div>

        {/* 5 Status Cards */}
        {STATUS_OPTIONS.map((status) => {
          const cfg = statusConfig[status];
          const count = counts[status] || 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const isSelected = selectedStatusFilter === status;

          return (
            <div
              key={status}
              onClick={() => onSelectStatusFilter(isSelected ? 'all' : status)}
              className={`mini-card cursor-pointer transition-all ${
                isSelected 
                  ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50/70 shadow-sm' 
                  : 'hover:border-slate-300 bg-white'
              }`}
              id={`stat-card-${status.replace(/[^a-zA-Z0-9]/g, '-')}`}
            >
              <div className="meta truncate text-slate-500" title={cfg.title}>
                {cfg.title}
              </div>
              
              <div className="text-2xl font-extrabold font-mono text-slate-900 my-1">{count}</div>
              <div className={`meta text-[10px] ${status.includes('O‘qishga') ? 'text-emerald-600 font-bold' : status.includes('Rad') ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
                {pct}% share
              </div>
            </div>
          );
        })}

      </div>

      {/* Action Toolbar */}
      <div className="mini-card bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="meta text-slate-500">Monitoring</span>
          <span className="pill pill-emerald">
            {conversionRate}% RETENTION
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-lg">
            <span>Bugun:</span>
            <strong className="text-blue-600 font-mono font-bold">{dailyStudentsCount}</strong>
            <span className="text-slate-300">|</span>
            <span>7 kun:</span>
            <strong className="text-slate-800 font-mono font-bold">{weeklyStudentsCount}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1-Kunlik Hisobot Excel */}
          <button
            onClick={onExportDailyStats}
            title="Bugungi (1 kunlik) statistika va murojaatlarni Excel (.xlsx) formatida yuklab olish"
            className="btn bg-blue-50 text-blue-700 hover:bg-blue-100 hover:border-blue-300 border-blue-200 flex items-center gap-1.5 shadow-2xs font-bold"
            id="btn-export-daily-excel"
          >
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>1-Kunlik Hisobot (Excel)</span>
            {dailyStudentsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 bg-blue-600 text-white rounded-full text-[10px] font-mono font-bold">
                {dailyStudentsCount}
              </span>
            )}
          </button>

          {/* 1-Haftalik Statistika Excel */}
          <button
            onClick={onExportWeeklyStats}
            title="So'nggi 7 kunlik statistika va o'quvchilarni Excel (.xlsx) formatida yuklab olish"
            className="btn btn-active flex items-center gap-1.5 font-bold"
            id="btn-export-weekly-excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>1-Haftalik Statistika (Excel)</span>
            {weeklyStudentsCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 bg-slate-900 text-white rounded-full text-[10px] font-mono font-bold">
                {weeklyStudentsCount}
              </span>
            )}
          </button>

          {/* Barcha Baza Excel */}
          <button
            onClick={onExportAllStudents}
            title="Barcha o'quvchilar bazasini Excel formatida yuklab olish"
            className="btn flex items-center gap-1.5"
            id="btn-export-all-excel"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Barcha Baza</span>
          </button>

          {/* Ma'lumotlarni tozalash tugmasi (faqat adminlar uchun, statistika kuzatuvchisiga ko'rinmaydi) */}
          {!readOnly && (
            <button
              onClick={onClearAllData}
              title="Barcha ma'lumotlarni tozalash"
              className="btn text-rose-600 hover:bg-rose-50 border-rose-200 flex items-center gap-1.5"
              id="btn-clear-database-trigger"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Tozalash</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

