import React, { useState } from 'react';
import { Student } from '../types';
import ModalOverlay from './ModalOverlay';
import { 
  X, Calendar, FileSpreadsheet, Download, Users, Share2, 
  CheckCircle2, Clock, AlertCircle, Sparkles, Send, Instagram, 
  HelpCircle, HeartHandshake, Award, ShieldCheck
} from 'lucide-react';
import { 
  getDailyRegistrationStats, 
  exportDailyStatsToExcel, 
  getTodayDate 
} from '../utils/excelExporter';
import { getStudentRegistrationDateTime, formatKelishKuni } from '../utils/dateUtils';

interface DailyReportModalProps {
  isOpen?: boolean;
  onClose: () => void;
  students: Student[];
  initialDate?: string;
}

export default function DailyReportModal({
  isOpen = true,
  onClose,
  students,
  initialDate
}: DailyReportModalProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() => initialDate || getTodayDate());

  if (!isOpen) return null;

  const todayStr = getTodayDate();
  const stats = getDailyRegistrationStats(students, selectedDate);
  const { uzbekDate, total, statusCounts, sourceCounts, dailyStudents } = stats;

  const handleQuickDateSelect = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${day}`);
  };

  const handleDownload = () => {
    exportDailyStatsToExcel(students, selectedDate);
  };

  return (
    <ModalOverlay isOpen={isOpen !== undefined ? isOpen : true} onClose={onClose} maxWidth="max-w-3xl">
      <div 
        className="bg-white border border-slate-200 text-slate-900 rounded-2xl shadow-2xl w-full overflow-hidden flex flex-col max-h-[92vh] animate-slide-up my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono">
                  MAGISTR CRM
                </span>
                <span className="text-xs text-slate-400 font-medium">|</span>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Kunlik Yangi Murojaatlar Hisoboti
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Sana bo'yicha aynan shu kuni CRM'ga yangi qo'shilgan murojaatlar va manbalar tahlili
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200/70 text-slate-400 hover:text-slate-800 rounded-lg transition"
            id="btn-close-daily-report-modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-white">
          
          {/* Date Selector & Quick Chips */}
          <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                <Calendar className="w-4 h-4 text-blue-600" />
                Hisobot sanasini tanlang:
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-white border border-blue-200 text-slate-900 text-xs font-mono font-bold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                id="daily-report-date-picker"
              />
            </div>

            {/* Quick shortcuts */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-500">Tezkor:</span>
              <button
                type="button"
                onClick={() => handleQuickDateSelect(0)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  selectedDate === todayStr 
                    ? 'bg-blue-600 text-white shadow-xs' 
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bugun
              </button>
              <button
                type="button"
                onClick={() => handleQuickDateSelect(1)}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition"
              >
                Kecha
              </button>
              <button
                type="button"
                onClick={() => handleQuickDateSelect(2)}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition"
              >
                2 kun oldin
              </button>
            </div>
          </div>

          {/* Banner of Selected Day Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Tanlangan Sana</span>
              <div className="text-xl font-extrabold text-slate-900 font-mono mt-1">{uzbekDate}</div>
              <span className="text-[10px] text-slate-400">Registratsiya vaqti bo'yicha</span>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
              <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Jami Yangi Murojaatlar</span>
              <div className="text-2xl font-extrabold text-blue-700 font-mono mt-0.5">{total} ta</div>
              <span className="text-[10px] text-blue-600">Shu kungi barcha arizalar</span>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">Keldi / O'qishga kirdi</span>
              <div className="text-2xl font-extrabold text-emerald-700 font-mono mt-0.5">{statusCounts.keldi} ta</div>
              <span className="text-[10px] text-emerald-600">Sinovga kelgan va qolganlar</span>
            </div>
          </div>

          {/* Dual Statistics Blocks: Status bo'yicha & Murojaat manbalari */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Block 1: Status bo'yicha */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Status bo‘yicha taqsimot
              </h4>
              
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-amber-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span> Yangi
                  </span>
                  <span className="font-mono font-bold text-slate-900">{statusCounts.yangi} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-orange-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-orange-500"></span> Sinovda
                  </span>
                  <span className="font-mono font-bold text-slate-900">{statusCounts.sinovda} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-blue-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span> Keldi
                  </span>
                  <span className="font-mono font-bold text-slate-900">{statusCounts.keldi} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600"></span> O‘qishga kirdi
                  </span>
                  <span className="font-mono font-bold text-emerald-700">{statusCounts.oqishgaKirdi} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-rose-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span> Rad etdi
                  </span>
                  <span className="font-mono font-bold text-rose-700">{statusCounts.rad} ta</span>
                </div>

                {statusCounts.keyinroq > 0 && (
                  <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-400"></span> Keyinroq keladi
                    </span>
                    <span className="font-mono font-bold text-slate-800">{statusCounts.keyinroq} ta</span>
                  </div>
                )}
              </div>
            </div>

            {/* Block 2: Murojaat manbalari */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200">
                <Share2 className="w-3.5 h-3.5 text-indigo-600" />
                Murojaat Manbalari (Qayerdan kelgan)
              </h4>

              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-sky-500" /> Telegram
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.telegram} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Instagram className="w-3.5 h-3.5 text-pink-600" /> Instagram
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.instagram} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5 text-amber-600" /> Do‘sti tavsiya qilgan
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.dosti} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" /> MyFriend
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.myFriend} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-teal-600" /> O‘qituvchini eshitib kelgan
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.oqituvchi} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" /> Magistrni o‘zi bilardi
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.magistrOzi} ta</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-400" /> Boshqa...
                  </span>
                  <span className="font-mono font-bold text-slate-900">{sourceCounts.boshqa} ta</span>
                </div>
              </div>
            </div>

          </div>

          {/* Quick Table Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Shu kungi o‘quvchilar ro‘yxati ({dailyStudents.length} ta)
              </h4>
              <span className="text-[11px] text-slate-400">«Xodim» ustunisiz Excel formatida</span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-56">
              {dailyStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Tanlangan sanada ({uzbekDate}) tizimga yangi murojaat kiritilmagan.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 font-semibold sticky top-0">
                      <th className="p-2 border-r border-slate-200">№</th>
                      <th className="p-2 border-r border-slate-200">O‘quvchi</th>
                      <th className="p-2 border-r border-slate-200">Telefon</th>
                      <th className="p-2 border-r border-slate-200">Fan</th>
                      <th className="p-2 border-r border-slate-200">Kelish kuni</th>
                      <th className="p-2 border-r border-slate-200">Registratsiya</th>
                      <th className="p-2 border-r border-slate-200">Qanday keldi</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyStudents.map((s, idx) => {
                      const reg = getStudentRegistrationDateTime(s);
                      return (
                        <tr key={s.id} className="border-b border-slate-100 hover:bg-blue-50/30">
                          <td className="p-2 font-mono font-bold border-r border-slate-100">{idx + 1}</td>
                          <td className="p-2 font-semibold text-slate-900 border-r border-slate-100">{s.name}</td>
                          <td className="p-2 font-mono text-slate-700 border-r border-slate-100">{s.phone}</td>
                          <td className="p-2 border-r border-slate-100">{s.subject || s.course || '—'}</td>
                          <td className="p-2 font-mono border-r border-slate-100">{formatKelishKuni(s.regDate)}</td>
                          <td className="p-2 font-mono text-[11px] text-blue-700 font-semibold border-r border-slate-100">
                            {reg.display}
                          </td>
                          <td className="p-2 border-r border-slate-100">
                            <span className="px-2 py-0.5 bg-slate-100 rounded text-[11px] font-medium text-slate-700">
                              {s.source || 'Ko‘rsatilmagan'}
                            </span>
                          </td>
                          <td className="p-2 font-medium">{s.status || '🟡 Yangi murojaat'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Fayl nomi: <strong className="font-mono text-slate-800">Kunlik_Yangi_Murojaatlar_{uzbekDate.replace(/\./g, '_')}.xlsx</strong>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Yopish
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 sm:flex-none px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              id="btn-download-daily-excel-file"
            >
              <Download className="w-4 h-4" />
              Excel hisobotini yuklab olish (.xlsx)
            </button>
          </div>
        </div>

      </div>
    </ModalOverlay>
  );
}
