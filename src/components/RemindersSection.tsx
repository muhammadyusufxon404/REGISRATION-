import React, { useState } from 'react';
import { Reminder, Student } from '../types';
import { 
  Bell, Plus, Check, Trash2, Calendar, AlertCircle, Clock, 
  CheckCircle2, Filter, User, X, Sparkles, Tag
} from 'lucide-react';

interface RemindersSectionProps {
  reminders: Reminder[];
  students: Student[];
  onAddReminder: (reminder: Omit<Reminder, 'id' | 'createdAt'>) => void;
  onToggleReminder: (id: string, completed: boolean) => void;
  onDeleteReminder: (id: string) => void;
  onClearAllReminders?: () => void;
  onClose?: () => void;
  isFullPage?: boolean;
}

export default function RemindersSection({
  reminders,
  students,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onClearAllReminders,
  onClose,
  isFullPage = false
}: RemindersSectionProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'today' | 'overdue'>('pending');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(isFullPage);

  // New Reminder form state
  const [title, setTitle] = useState('');
  const [studentName, setStudentName] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [priority, setPriority] = useState<'yuqori' | 'orta' | 'past'>('orta');

  const todayStr = new Date().toISOString().split('T')[0];

  const normalizeDateStr = (dateStr?: string) => {
    if (!dateStr) return '';
    const trimmed = dateStr.trim();
    if (trimmed.includes('.')) {
      const parts = trimmed.split('.');
      if (parts.length === 3) {
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${year}-${month}-${day}`;
      }
    }
    return trimmed.split('T')[0];
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("Eslatma sarlavhasini kiriting!");
      return;
    }

    onAddReminder({
      title: title.trim(),
      studentName: studentName.trim() || '',
      dueDate,
      priority,
      completed: false
    });

    setTitle('');
    setStudentName('');
    if (!isFullPage) setShowAddForm(false);
  };

  // Filter out deleted items from Firestore reminders
  const activeFirestoreReminders = reminders.filter(r => !(r as any).isDeleted && r.title !== 'DELETED');

  // Auto-generate reminders for students registered in CRM
  const studentAutoReminders: Reminder[] = (students || [])
    .filter(s => Boolean(s.regDate))
    .map(s => {
      const autoId = `student-auto-${s.id}`;
      // If user toggled or edited or deleted this auto reminder in Firestore, prefer the explicit record
      const existingInFirestore = activeFirestoreReminders.find(r => r.id === autoId);
      if (existingInFirestore) {
        return null;
      }

      const formattedRegDate = normalizeDateStr(s.regDate);
      const isCompleted = s.status === '🟢 O‘qishga qoldi' || s.status === '🔴 Rad etdi';

      const autoRem: Reminder = {
        id: autoId,
        title: `[Registratsiya] Kelishi/bog'lanishi kerak: ${s.name} - ${s.subject || 'Fan'} (${s.phone})`,
        studentName: s.name,
        dueDate: formattedRegDate || todayStr,
        priority: (s.status === '🟡 Yangi murojaat' ? 'yuqori' : 'orta') as 'yuqori' | 'orta' | 'past',
        completed: isCompleted,
        createdAt: formattedRegDate || todayStr,
      };
      return autoRem;
    })
    .filter((r): r is Reminder => Boolean(r));

  // Combine custom reminders and auto-generated student registration reminders
  const allReminders = [...activeFirestoreReminders, ...studentAutoReminders];

  // Stats calculation
  const pendingCount = allReminders.filter(r => !r.completed).length;
  const completedCount = allReminders.filter(r => r.completed).length;
  const todayCount = allReminders.filter(r => !r.completed && r.dueDate === todayStr).length;
  const overdueCount = allReminders.filter(r => !r.completed && r.dueDate < todayStr).length;

  const filteredReminders = allReminders.filter(r => {
    // Status filter
    if (filter === 'pending' && r.completed) return false;
    if (filter === 'completed' && !r.completed) return false;
    if (filter === 'today' && (r.completed || r.dueDate !== todayStr)) return false;
    if (filter === 'overdue' && (r.completed || r.dueDate >= todayStr)) return false;

    // Priority filter
    if (priorityFilter !== 'all' && r.priority !== priorityFilter) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = r.title.toLowerCase().includes(q);
      const matchStudent = (r.studentName || '').toLowerCase().includes(q);
      if (!matchTitle && !matchStudent) return false;
    }

    return true;
  });

  return (
    <div className={`transition-all duration-300 animate-fade-in relative ${
      isFullPage 
        ? 'bg-white rounded-2xl border border-slate-200 p-6 space-y-6 text-slate-900 shadow-xs' 
        : 'bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-slate-900 shadow-xs'
    }`}>
      
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 text-amber-600 bg-amber-50 border border-amber-200 rounded-xl">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 tracking-tight">
              Eslatmalar Bo'limi
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                {pendingCount} ta faol eslatma
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              O'quvchilar va murojaatlar bo'yicha bog'lanish eslatmalarining to'liq nazorati
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {reminders.length > 0 && onClearAllReminders && (
            <button
              onClick={() => {
                if (window.confirm("Barcha eslatmalarni to'liq o'chirib tashlamoqchimisiz?")) {
                  onClearAllReminders();
                }
              }}
              className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
              id="btn-clear-all-reminders"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>Barchasini o'chirish</span>
            </button>
          )}

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            id="btn-add-reminder-toggle"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? "Formani berkitish" : "+ Yangi eslatma"}
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-xl transition cursor-pointer"
              title="Panelni yopish"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Full Page Summary Stats Bar */}
      {isFullPage && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div 
            onClick={() => setFilter('today')}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              filter === 'today' ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold' : 'bg-slate-50 text-amber-800 border-slate-200 hover:border-amber-400'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span>Bugungi Eslatmalar</span>
              <Clock className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold font-mono">{todayCount} ta</div>
          </div>

          <div 
            onClick={() => setFilter('overdue')}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              filter === 'overdue' ? 'bg-rose-600 text-white border-rose-500 font-bold' : 'bg-rose-50 text-rose-800 border-rose-200 hover:border-rose-400'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span>Muddati o'tganlar</span>
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold font-mono">{overdueCount} ta</div>
          </div>

          <div 
            onClick={() => setFilter('pending')}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              filter === 'pending' ? 'bg-blue-600 text-white border-blue-500 font-bold' : 'bg-blue-50 text-blue-800 border-blue-200 hover:border-blue-400'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span>Kutilayotganlar</span>
              <Bell className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold font-mono">{pendingCount} ta</div>
          </div>

          <div 
            onClick={() => setFilter('completed')}
            className={`p-4 rounded-xl border transition cursor-pointer ${
              filter === 'completed' ? 'bg-emerald-600 text-white border-emerald-500 font-bold' : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-400'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span>Bajarilganlar</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold font-mono">{completedCount} ta</div>
          </div>
        </div>
      )}

      {/* Add New Reminder Form */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4 animate-slide-up">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> Yangi eslatma kiritish
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="lg:col-span-2">
              <label className="block meta mb-1 text-slate-500">Eslatma matni *</label>
              <input
                type="text"
                required
                placeholder="Masalan: Sardor Alimov bilan bog'lanib sinov darsini tasdiqlash"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                id="input-reminder-title"
              />
            </div>

            <div>
              <label className="block meta mb-1 text-slate-500">O'quvchi (Ixtiyoriy)</label>
              <select
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:border-blue-500 cursor-pointer"
                id="select-reminder-student"
              >
                <option value="">-- O'quvchini tanlang (Ixtiyoriy) --</option>
                {students.map(s => (
                  <option key={s.id} value={s.name}>
                    {s.name} ({s.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block meta mb-1 text-slate-500">Sana *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none focus:border-blue-500 font-mono font-bold"
                id="input-reminder-date"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="meta text-slate-500">Muhimlik darajasi:</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="priority"
                  value="yuqori"
                  checked={priority === 'yuqori'}
                  onChange={() => setPriority('yuqori')}
                  className="text-rose-500 focus:ring-rose-500"
                />
                <span className="text-rose-600 font-bold">🔴 Yuqori</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="priority"
                  value="orta"
                  checked={priority === 'orta'}
                  onChange={() => setPriority('orta')}
                  className="text-amber-500 focus:ring-amber-500"
                />
                <span className="text-amber-600 font-bold">🟠 O'rta</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="priority"
                  value="past"
                  checked={priority === 'past'}
                  onChange={() => setPriority('past')}
                  className="text-blue-500 focus:ring-blue-500"
                />
                <span className="text-blue-600 font-bold">🔵 Past</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              id="btn-save-reminder"
            >
              <Check className="w-4 h-4" /> Saqlash
            </button>
          </div>
        </form>
      )}

      {/* Filter and Search Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setFilter('pending')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === 'pending'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kutilmoqda ({pendingCount})
          </button>
          
          <button
            onClick={() => setFilter('today')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === 'today'
                ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bugun ({todayCount})
          </button>

          <button
            onClick={() => setFilter('overdue')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === 'overdue'
                ? 'bg-rose-600 text-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Muddati o'tgan ({overdueCount})
          </button>

          <button
            onClick={() => setFilter('completed')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === 'completed'
                ? 'bg-emerald-600 text-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bajarilgan ({completedCount})
          </button>

          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === 'all'
                ? 'bg-slate-800 text-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Barchasi ({allReminders.length})
          </button>
        </div>

        {/* Priority and Search */}
        <div className="flex items-center gap-2">
          {isFullPage && (
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">Barcha muhimlik</option>
              <option value="yuqori">🔴 Yuqori</option>
              <option value="orta">🟠 O'rta</option>
              <option value="past">🔵 Past</option>
            </select>
          )}

          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="Eslatmani qidirish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>
      </div>

      {/* Reminders List */}
      <div className={`space-y-2 overflow-y-auto pr-1 ${isFullPage ? 'min-h-[350px] max-h-[600px]' : 'max-h-[320px]'}`}>
        {filteredReminders.length === 0 ? (
          <div className="bg-slate-50 p-8 rounded-xl border border-slate-200 text-center text-slate-500 my-4">
            <CheckCircle2 className="w-10 h-10 text-amber-500 mx-auto mb-2 opacity-80" />
            <p className="text-sm font-semibold text-slate-800">Ushbu mezon bo'yicha eslatmalar topilmadi</p>
            <p className="text-xs text-slate-500 mt-1">
              "+ Yangi eslatma" tugmasi orqali yangi eslatma qo'shishingiz yoki filtrlarni o'zgartirishingiz mumkin.
            </p>
          </div>
        ) : (
          filteredReminders.map((reminder) => {
            const isOverdue = !reminder.completed && reminder.dueDate < todayStr;
            const isToday = !reminder.completed && reminder.dueDate === todayStr;

            // Student lookup for phone number
            const matchedStudent = reminder.studentName 
              ? students.find(s => s.name.toLowerCase() === reminder.studentName?.toLowerCase())
              : null;

            let priorityBadge = <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200">🔵 Past</span>;
            if (reminder.priority === 'yuqori') {
              priorityBadge = <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200">🔴 Yuqori</span>;
            } else if (reminder.priority === 'orta') {
              priorityBadge = <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">🟠 O'rta</span>;
            }

            return (
              <div
                key={reminder.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  reminder.completed
                    ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-70'
                    : isOverdue
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : isToday
                    ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-amber-300'
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    onClick={() => onToggleReminder(reminder.id, !reminder.completed)}
                    className={`mt-0.5 p-1 rounded transition cursor-pointer border ${
                      reminder.completed
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'border-slate-300 bg-white hover:border-emerald-500 text-transparent'
                    }`}
                    title={reminder.completed ? "Bajarilmagan deb belgilash" : "Bajarildi deb belgilash"}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-bold leading-snug ${reminder.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {reminder.title}
                      </span>
                      {priorityBadge}
                      {isOverdue && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                          ⚠️ Muddati o'tgan!
                        </span>
                      )}
                      {isToday && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-slate-950">
                          📌 Bugun!
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap pt-0.5">
                      {reminder.studentName && (
                        <span className="flex items-center gap-1.5 font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          <User className="w-3.5 h-3.5 text-amber-600" /> {reminder.studentName}
                          {matchedStudent?.phone && (
                            <a
                              href={`tel:${matchedStudent.phone}`}
                              className="text-[11px] text-blue-600 font-mono hover:underline ml-1"
                              title="Qo'ng'iroq qilish"
                            >
                              ({matchedStudent.phone})
                            </a>
                          )}
                        </span>
                      )}
                      
                      <span className="flex items-center gap-1.5 font-mono text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" /> {reminder.dueDate}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => onDeleteReminder(reminder.id)}
                    className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition cursor-pointer"
                    title="Eslatmani o'chirish"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
