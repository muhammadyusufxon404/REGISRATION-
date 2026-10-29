import React, { useState, useMemo, useRef } from 'react';
import { Student, StudentStatus, STATUS_OPTIONS, LEAD_SOURCES, CALL_STATUS_OPTIONS, CallStatus } from '../types';
import { 
  Plus, Trash2, Search, ArrowUpDown, ArrowDown, ArrowUp, Info, Check, X, Filter, BookOpen, User, 
  Phone, Calendar, Hash, RefreshCcw, Edit3, GraduationCap, UserCheck, Tag, 
  FileSpreadsheet, Download, Eye, Clock, Share2, Lock, PhoneCall, MessageSquare, 
  SlidersHorizontal, CheckSquare, Square, Sparkles, Instagram
} from 'lucide-react';
import StudentDetailModal from './StudentDetailModal';
import { getTodayDate, getSevenDaysAgoDate } from '../utils/excelExporter';
import { getStudentRegistrationDateTime, formatKelishKuni, compareStudentsNewestFirst } from '../utils/dateUtils';

interface ExcelTableProps {
  students: Student[];
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStudent: (id: string, updatedFields: Partial<Student>) => void;
  onDeleteStudent: (id: string) => void;
  onImportStudents: (imported: Student[]) => void;
  selectedStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
  onExportDailyStats?: () => void;
  onExportWeeklyStats?: () => void;
  onExportAllStudents?: () => void;
  readOnly?: boolean;
}

export const TABLE_COLUMNS = [
  { key: 'id', label: 'T/R (ID)' },
  { key: 'name', label: 'Ism-familiya' },
  { key: 'phone', label: 'Telefon 1' },
  { key: 'phone2', label: 'Telefon 2' },
  { key: 'age', label: 'Yosh' },
  { key: 'subject', label: 'Fan' },
  { key: 'teacher', label: 'Ustoz' },
  { key: 'group', label: 'Guruh' },
  { key: 'regDate', label: 'Kelish kuni' },
  { key: 'registeredAt', label: 'Registratsiya' },
  { key: 'source', label: 'Qanday keldi' },
  { key: 'call', label: 'Qo‘ng‘iroq' },
  { key: 'status', label: 'Status' },
  { key: 'comment', label: 'Izoh' },
  { key: 'actions', label: 'Amal' },
] as const;

export type ColumnKey = typeof TABLE_COLUMNS[number]['key'];

const DEFAULT_COLUMN_VISIBILITY: Record<string, boolean> = {
  id: true,
  name: true,
  phone: true,
  phone2: true,
  age: true,
  subject: true,
  teacher: true,
  group: true,
  regDate: true,
  registeredAt: true,
  source: true,
  call: true,
  status: true,
  comment: true,
  actions: true,
};

type EditableCell = {
  studentId: string;
  field: keyof Student;
} | null;

export default function ExcelTable({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onImportStudents,
  selectedStatusFilter = 'all',
  onSelectStatusFilter,
  onExportDailyStats,
  onExportWeeklyStats,
  onExportAllStudents,
  readOnly = false
}: ExcelTableProps) {
  // Column visibility state persisted in localStorage
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('magistr_crm_column_visibility');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_COLUMN_VISIBILITY, ...parsed };
      }
    } catch (e) {}
    return DEFAULT_COLUMN_VISIBILITY;
  });

  const [showColumnsModal, setShowColumnsModal] = useState(false);

  const toggleColumn = (key: string) => {
    setColumnVisibility(prev => {
      const updated = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('magistr_crm_column_visibility', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const setAllColumns = (val: boolean) => {
    const updated: Record<string, boolean> = {};
    TABLE_COLUMNS.forEach(col => {
      updated[col.key] = val;
    });
    if (!val) {
      updated.name = true; // keep name visible
    }
    setColumnVisibility(updated);
    try {
      localStorage.setItem('magistr_crm_column_visibility', JSON.stringify(updated));
    } catch (e) {}
  };

  const resetDefaultColumns = () => {
    setColumnVisibility(DEFAULT_COLUMN_VISIBILITY);
    try {
      localStorage.setItem('magistr_crm_column_visibility', JSON.stringify(DEFAULT_COLUMN_VISIBILITY));
    } catch (e) {}
  };

  const visibleColumnCount = useMemo(() => {
    return TABLE_COLUMNS.filter(col => columnVisibility[col.key] !== false).length;
  }, [columnVisibility]);

  // Call comment modal state
  const [callModalStudent, setCallModalStudent] = useState<Student | null>(null);
  const [callModalStatus, setCallModalStatus] = useState<string>('');
  const [callModalComment, setCallModalComment] = useState<string>('');

  const openCallModal = (student: Student) => {
    setCallModalStudent(student);
    setCallModalStatus(student.callStatus || '');
    setCallModalComment(student.callComment || '');
  };

  const handleSaveCallModal = () => {
    if (!callModalStudent) return;
    onUpdateStudent(callModalStudent.id, {
      callStatus: callModalStatus,
      callComment: callModalComment.trim()
    });
    setCallModalStudent(null);
  };

  // Search state
  const [searchTerm, setSearchTerm] = useState('');
  
  // Filtering state
  const [internalStatus, setInternalStatus] = useState<string>('all');
  const selectedStatus = selectedStatusFilter !== 'all' ? selectedStatusFilter : internalStatus;
  
  const handleStatusChange = (status: string) => {
    setInternalStatus(status);
    if (onSelectStatusFilter) {
      onSelectStatusFilter(status);
    }
  };
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'today' | 'week'>('all');
  const [selectedSourceFilter, setSelectedSourceFilter] = useState<string>('all');
  
  // Sorting state (default: Yangilar tepada, eskilar pastda - yangi murojaatlar birinchi)
  const [sortField, setSortField] = useState<keyof Student>('registeredAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Detail modal state
  const [selectedDetailStudent, setSelectedDetailStudent] = useState<Student | null>(null);

  // Inline editing state
  const [editableCell, setEditableCell] = useState<EditableCell>(null);
  const [editValue, setEditValue] = useState<string>('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  // Quick form for inline row insertion
  const [showQuickAdder, setShowQuickAdder] = useState(false);
  const [quickStudent, setQuickStudent] = useState<Omit<Student, 'id'>>({
    name: '',
    age: 16,
    phone: '',
    phone2: '',
    subject: '',
    teacher: '',
    group: '',
    regDate: new Date().toISOString().split('T')[0],
    status: '🟡 Yangi murojaat',
    comment: ''
  });
  const [quickSource, setQuickSource] = useState<string>('Telegram');
  const [quickCustomSource, setQuickCustomSource] = useState<string>('');

  // Derived lists for filters
  const uniqueSubjects = useMemo(() => {
    const list = new Set<string>();
    students.forEach(s => {
      const val = s.subject || s.course;
      if (val && val.trim()) list.add(val.trim());
    });
    return Array.from(list);
  }, [students]);

  const uniqueTeachers = useMemo(() => {
    const list = new Set<string>();
    students.forEach(s => {
      if (s.teacher && s.teacher.trim()) list.add(s.teacher.trim());
    });
    return Array.from(list);
  }, [students]);

  // Handle column sorting
  const handleSort = (field: keyof Student) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      // For date/time or id fields, default to desc so newest/latest stays on top on first click
      if (field === 'id' || field === 'registeredAt' || field === 'regDate') {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    }
  };

  // Dynamic sort direction icon
  const renderSortIcon = (field: keyof Student) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100 shrink-0" />;
    }
    if (sortDirection === 'desc') {
      return <ArrowDown className="w-3.5 h-3.5 text-blue-600 font-bold shrink-0" />;
    }
    return <ArrowUp className="w-3.5 h-3.5 text-blue-600 font-bold shrink-0" />;
  };

  // Start cell editing
  const handleCellDoubleClick = (studentId: string, field: keyof Student, currentValue: any) => {
    // Immutable fields and readOnly mode cannot be edited inline
    if (readOnly || field === 'id' || field === 'registeredAt') return;
    
    // Target lid bo'lsa va admin hali tasdiqlamagan bo'lsa (va rad etilmagan bo'lsa), status tahrirlash bloklangan
    const studentObj = students.find(s => s.id === studentId);
    if (field === 'status' && studentObj?.targetLeadId && studentObj?.targetStatusState === 'pending_admin' && studentObj.status !== '🔴 Rad etdi') {
      alert("Status bloklangan: Admin Target bo‘limida «O‘qishga qoldi» tugmasini bosmaguncha status belgilash taqiqlangan!");
      return;
    }

    setEditableCell({ studentId, field });
    setEditValue(String(currentValue || ''));
    setTimeout(() => {
      if (editInputRef.current) {
        editInputRef.current.focus();
        editInputRef.current.select();
      }
    }, 50);
  };

  // Save edited cell
  const handleSaveCell = () => {
    if (!editableCell) return;
    const { studentId, field } = editableCell;

    let parsedValue: any = editValue.trim();
    if (field === 'age') {
      parsedValue = Math.max(1, parseInt(editValue, 10) || 16);
    }

    if ((field === 'phone' || field === 'phone2') && !parsedValue) {
      alert(`Telefon ${field === 'phone' ? '1' : '2'} raqamini bo'sh qoldirib bo'lmaydi! Har ikkala raqam ham majburiy.`);
      setEditableCell(null);
      return;
    }

    onUpdateStudent(studentId, { [field]: parsedValue });
    setEditableCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveCell();
    } else if (e.key === 'Escape') {
      setEditableCell(null);
    }
  };

  // Filter & sort logic
  const filteredAndSortedStudents = useMemo(() => {
    let result = [...students];

    // 1. Search filter
    if (searchTerm.trim() !== '') {
      const lower = searchTerm.toLowerCase();
      result = result.filter(s => {
        const nameMatch = s.name?.toLowerCase().includes(lower);
        const phoneMatch = s.phone?.includes(lower);
        const phone2Match = (s.phone2 || s.parentPhone || '').includes(lower);
        const subjectMatch = (s.subject || s.course || '').toLowerCase().includes(lower);
        const teacherMatch = (s.teacher || '').toLowerCase().includes(lower);
        const groupMatch = (s.group || '').toLowerCase().includes(lower);
        const statusMatch = (s.status || '').toLowerCase().includes(lower);
        const sourceMatch = (s.source || '').toLowerCase().includes(lower);
        const commentMatch = (s.comment || '').toLowerCase().includes(lower);
        const callStatusMatch = (s.callStatus || '').toLowerCase().includes(lower);
        const callCommentMatch = (s.callComment || '').toLowerCase().includes(lower);
        const idMatch = s.id?.toLowerCase().includes(lower);
        return nameMatch || phoneMatch || phone2Match || subjectMatch || teacherMatch || groupMatch || statusMatch || sourceMatch || commentMatch || callStatusMatch || callCommentMatch || idMatch;
      });
    }

    // 2. Status Filter
    if (selectedStatus !== 'all') {
      result = result.filter(s => (s.status || '🟡 Yangi murojaat') === selectedStatus);
    }

    // 3. Subject Filter
    if (selectedSubject !== 'all') {
      result = result.filter(s => (s.subject || s.course) === selectedSubject);
    }

    // 4. Teacher Filter
    if (selectedTeacher !== 'all') {
      result = result.filter(s => s.teacher === selectedTeacher);
    }

    // 5. Source / Qanday Keldi Filter
    if (selectedSourceFilter !== 'all') {
      result = result.filter(s => {
        const src = s.source || '';
        if (selectedSourceFilter === 'Boshqa...') {
          const standardSources = LEAD_SOURCES.filter(ls => ls !== 'Boshqa...');
          return !standardSources.some(ls => ls.toLowerCase() === src.toLowerCase());
        }
        return src === selectedSourceFilter;
      });
    }

    // 6. Period (Sana / Davr) Filter - filtered strictly by REGISTRATSIYA timestamp!
    if (selectedPeriod === 'today') {
      const todayStr = getTodayDate();
      result = result.filter(s => getStudentRegistrationDateTime(s).ymd === todayStr);
    } else if (selectedPeriod === 'week') {
      const sevenDaysAgo = getSevenDaysAgoDate();
      result = result.filter(s => getStudentRegistrationDateTime(s).ymd >= sevenDaysAgo);
    }

    // 7. Sort: Eng yangi qo'shilgan o'quvchi har doim eng tepada
    result.sort((a, b) => {
      // Primary custom sort for registeredAt timestamp (Default order: eng yangi murojaat tepada)
      if (sortField === 'registeredAt') {
        return sortDirection === 'asc'
          ? compareStudentsNewestFirst(b, a)
          : compareStudentsNewestFirst(a, b);
      }

      if (sortField === 'callStatus') {
        const valA = String(a.callStatus || '').toLowerCase();
        const valB = String(b.callStatus || '').toLowerCase();
        if (valA !== valB) {
          return sortDirection === 'asc' ? (valA < valB ? -1 : 1) : (valA > valB ? -1 : 1);
        }
        return compareStudentsNewestFirst(a, b);
      }

      if (sortField === 'id') {
        const numA = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
        if (numA !== numB) {
          return sortDirection === 'asc' ? numA - numB : numB - numA;
        }
        return sortDirection === 'asc'
          ? compareStudentsNewestFirst(b, a)
          : compareStudentsNewestFirst(a, b);
      }

      let valA = a[sortField] || (sortField === 'subject' ? a.course : sortField === 'phone2' ? a.parentPhone : '');
      let valB = b[sortField] || (sortField === 'subject' ? b.course : sortField === 'phone2' ? b.parentPhone : '');

      if (typeof valA === 'number' && typeof valB === 'number') {
        if (valA !== valB) {
          return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
      } else {
        const strA = String(valA || '').toLowerCase();
        const strB = String(valB || '').toLowerCase();
        if (strA < strB) return sortDirection === 'asc' ? -1 : 1;
        if (strA > strB) return sortDirection === 'asc' ? 1 : -1;
      }

      // Default secondary tie-breaker: newest registration on top
      return compareStudentsNewestFirst(a, b);
    });

    return result;
  }, [students, searchTerm, selectedStatus, selectedSubject, selectedTeacher, selectedSourceFilter, selectedPeriod, sortField, sortDirection]);

  // Handle Quick Add Submit
  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!quickStudent.name.trim() || !quickStudent.phone.trim() || !quickStudent.phone2.trim()) {
      alert("Iltimos, ism-familiya, telefon 1 va telefon 2 (ikkinchi telefon) raqamlarini to'liq kiriting!");
      return;
    }

    const finalSource = quickSource === 'Boshqa...'
      ? (quickCustomSource.trim() ? `Boshqa: ${quickCustomSource.trim()}` : 'Boshqa')
      : quickSource;

    onAddStudent({
      ...quickStudent,
      source: finalSource,
      registeredAt: new Date().toISOString()
    });

    // Reset quick student form
    setQuickStudent({
      name: '',
      age: 16,
      phone: '',
      phone2: '',
      subject: '',
      teacher: '',
      group: '',
      regDate: new Date().toISOString().split('T')[0],
      status: '🟡 Yangi murojaat',
      comment: ''
    });
    setQuickSource('Telegram');
    setQuickCustomSource('');
    setShowQuickAdder(false);
  };

  // Helper function to render status badge with select dropdown directly
  const renderStatusBadge = (student: Student) => {
    const isTargetLead = Boolean(student.targetLeadId);
    const targetState = student.targetStatusState || (isTargetLead ? 'pending_admin' : undefined);

    // 1- va 2-BOSQICH: Target lid, ammo admin hali «O‘qishga qoldi»ni bosmagan
    // MUHIM QOIDA: Agar targetolog murojaat uchun "Rad etildi" ("🔴 Rad etdi") statusini tanlasa,
    // asosiy jadvalda ham Instagram belgisi o‘rniga "🔴 Rad etdi" statusi ko‘rsatiladi!
    if (isTargetLead && targetState === 'pending_admin') {
      if (student.status === '🔴 Rad etdi' || student.status?.includes('Rad etdi')) {
        return (
          <div 
            className="text-xs font-bold px-3 py-1.5 rounded-full border border-rose-300 bg-rose-50 text-rose-900 text-center shadow-xs flex items-center justify-center gap-1.5 select-none"
            title="Targetolog tomonidan rad etilgan (Instagram lidi)"
          >
            <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0"></span>
            <span>🔴 Rad etdi</span>
          </div>
        );
      }

      return (
        <div 
          className="relative inline-flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-full text-xs font-black bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 text-white shadow-xs cursor-not-allowed select-none border border-pink-400/40"
          title="Admin Target bo‘limida «O‘qishga qoldi» tasdiqlashini kutmoqda (Status tanlash bloklangan)"
        >
          <Instagram className="w-3.5 h-3.5 text-white shrink-0" />
          <span className="tracking-wider">INSTAGRAM</span>
          <Lock className="w-3 h-3 text-pink-200 shrink-0 opacity-80" />
        </div>
      );
    }

    // 3-BOSQICH: Admin Target bo'limida «O‘qishga qoldi»ni bosdi ('ready_for_status')
    // Status tanlash imkoniyati ochiladi! INSTAGRAM yozuvi status tanlanmaguncha dastlabki belgi sifatida ko'rinadi.
    if (isTargetLead && targetState === 'ready_for_status') {
      if (readOnly) {
        return (
          <div 
            className="text-xs font-black px-3 py-1.5 rounded-full border border-pink-300 bg-pink-50 text-pink-700 text-center shadow-xs flex items-center justify-center gap-1.5"
            title="Instagram lidi: Admin tasdiqlagan"
          >
            <Instagram className="w-3.5 h-3.5 text-pink-600 shrink-0" />
            <span>INSTAGRAM (Tasdiqlangan)</span>
          </div>
        );
      }

      return (
        <div className="relative inline-block w-full">
          <select
            value={student.status && student.status !== ('INSTAGRAM' as any) ? student.status : ''}
            onChange={(e) => {
              const newStatus = e.target.value as StudentStatus;
              if (newStatus) {
                onUpdateStudent(student.id, { 
                  status: newStatus,
                  targetStatusState: 'status_assigned'
                });
              }
            }}
            className="appearance-none text-xs font-bold px-3 py-1.5 rounded-full border border-pink-300 bg-pink-50/90 text-pink-800 hover:bg-pink-100 cursor-pointer w-full focus:outline-none focus:ring-2 focus:ring-pink-400 transition shadow-xs pr-6"
            title="Admin tasdiqlagan! Murojaat statusini tanlang"
          >
            <option value="" disabled className="bg-white text-pink-800 font-extrabold py-1">
              📸 INSTAGRAM (Status tanlang...)
            </option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="bg-white text-slate-900 font-bold py-1">
                {opt}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-pink-600">
            <span className="text-[10px]">▼</span>
          </div>
        </div>
      );
    }

    // Oddiy murojaat YOKI status tanlangan target lid ('status_assigned')
    const currentStatus: StudentStatus = student.status || '🟡 Yangi murojaat';
    
    let colorClass = "bg-amber-50 text-amber-900 border-amber-300/80 hover:bg-amber-100/90";
    if (currentStatus.includes('Sinov')) {
      colorClass = "bg-orange-50 text-orange-900 border-orange-300/80 hover:bg-orange-100/90";
    } else if (currentStatus.includes('O‘qishga qoldi') || currentStatus.includes("O'qishga qoldi")) {
      colorClass = "bg-emerald-50 text-emerald-900 border-emerald-300/80 hover:bg-emerald-100/90";
    } else if (currentStatus.includes('Rad etdi')) {
      colorClass = "bg-rose-50 text-rose-900 border-rose-300/80 hover:bg-rose-100/90";
    } else if (currentStatus.includes('Keyinroq')) {
      colorClass = "bg-slate-100 text-slate-800 border-slate-300/80 hover:bg-slate-200/90";
    }

    if (readOnly) {
      return (
        <div className={`text-xs font-bold px-3 py-1.5 rounded-full border text-center shadow-xs ${colorClass}`}>
          {currentStatus}
        </div>
      );
    }

    return (
      <div className="relative inline-block w-full">
        <select
          value={currentStatus}
          onChange={(e) => onUpdateStudent(student.id, { 
            status: e.target.value as StudentStatus,
            ...(isTargetLead ? { targetStatusState: 'status_assigned' } : {})
          })}
          className={`appearance-none text-xs font-bold px-3 py-1.5 rounded-full border cursor-pointer w-full focus:outline-none focus:ring-2 focus:ring-indigo-400 transition shadow-xs ${colorClass}`}
          title="Statusni o'zgartirish uchun bosing"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt} className="bg-white text-slate-900 font-bold py-1">
              {opt}
            </option>
          ))}
        </select>
      </div>
    );
  };

  // Visual styling for lead sources
  const getSourceBadgeStyle = (source?: string) => {
    if (!source) return "bg-slate-100 text-slate-700 border-slate-200";
    if (source === 'Telegram') return "bg-sky-50 text-sky-700 border-sky-200";
    if (source === 'Instagram') return "bg-pink-50 text-pink-700 border-pink-200";
    if (source.includes('Do‘sti') || source.includes("Do'sti")) return "bg-amber-50 text-amber-800 border-amber-200";
    if (source === 'MyFriend' || source.toLowerCase().includes('myfriend')) return "bg-purple-50 text-purple-700 border-purple-200";
    if (source.includes('O‘qituvchi') || source.includes("O'qituvchi")) return "bg-teal-50 text-teal-700 border-teal-200";
    if (source.includes('Magistr') || source.includes('o‘zi bilardi') || source.includes("o'zi bilardi")) return "bg-indigo-50 text-indigo-700 border-indigo-200";
    return "bg-slate-100 text-slate-800 border-slate-200";
  };

  return (
    <div className="border border-slate-200 rounded-2xl flex flex-col overflow-hidden bg-white text-slate-900 shadow-xs">
      
      {/* Search and Filters Header */}
      <div className="p-4 border-b border-slate-200 bg-white space-y-4">

        {/* Filters and Search row */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="F.I.SH bo'yicha qidiruv..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-9 py-2.5 w-full text-xs font-medium bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl focus:outline-none transition text-slate-900 placeholder-slate-400"
              id="input-search-students"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-200 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-2 flex-wrap items-center">
            {/* Status filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
              <Tag className="w-3.5 h-3.5 text-amber-600" />
              <span className="meta text-slate-500 hidden lg:inline">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="bg-transparent border-none text-slate-900 focus:outline-none text-xs font-bold cursor-pointer max-w-[150px] truncate"
                id="select-filter-status"
              >
                <option value="all">Barcha statuslar</option>
                {STATUS_OPTIONS.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            {/* Subject filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
              <span className="meta text-slate-500 hidden lg:inline">Fan:</span>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="bg-transparent border-none text-slate-900 focus:outline-none text-xs font-bold cursor-pointer max-w-[130px] truncate"
                id="select-filter-subject"
              >
                <option value="all">Barcha fanlar</option>
                {uniqueSubjects.map(sub => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>

            {/* Teacher Filter */}
            {uniqueTeachers.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
                <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                <span className="meta text-slate-500 hidden lg:inline">Ustoz:</span>
                <select
                  value={selectedTeacher}
                  onChange={(e) => setSelectedTeacher(e.target.value)}
                  className="bg-transparent border-none text-slate-900 focus:outline-none text-xs font-bold cursor-pointer max-w-[130px] truncate"
                  id="select-filter-teacher"
                >
                  <option value="all">Barcha ustozlar</option>
                  {uniqueTeachers.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Period / Sana Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span className="meta text-slate-500 hidden lg:inline">Davr:</span>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as 'all' | 'today' | 'week')}
                className="bg-transparent border-none text-slate-900 focus:outline-none text-xs font-bold cursor-pointer"
                id="select-filter-period"
              >
                <option value="all">Barcha davr</option>
                <option value="today">Bugun (1 kunlik)</option>
                <option value="week">So'nggi 7 kun (1 hafta)</option>
              </select>
            </div>

            {/* Source / Qanday Keldi Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
              <Share2 className="w-3.5 h-3.5 text-indigo-600" />
              <span className="meta text-slate-500 hidden lg:inline">Manba:</span>
              <select
                value={selectedSourceFilter}
                onChange={(e) => setSelectedSourceFilter(e.target.value)}
                className="bg-transparent border-none text-slate-900 focus:outline-none text-xs font-bold cursor-pointer max-w-[140px] truncate"
                id="select-filter-source"
              >
                <option value="all">Barcha manbalar</option>
                {LEAD_SOURCES.map(ls => (
                  <option key={ls} value={ls}>{ls}</option>
                ))}
              </select>
            </div>

            {/* Sort Order Toggle (Yangilar tepada / Eskilar pastda) */}
            <button
              type="button"
              onClick={() => {
                if (sortField !== 'registeredAt' && sortField !== 'id') {
                  setSortField('registeredAt');
                  setSortDirection('desc');
                } else {
                  setSortDirection(prev => prev === 'desc' ? 'asc' : 'desc');
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                sortDirection === 'desc'
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
              title="Jadval tartibini o'zgartirish: yangi o'quvchilar tepada yoki pastda"
              id="btn-toggle-sort-order"
            >
              {sortDirection === 'desc' ? (
                <ArrowDown className="w-3.5 h-3.5 text-blue-600 font-bold" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5 text-blue-600 font-bold" />
              )}
              <span className="text-slate-500 hidden lg:inline">Tartib:</span>
              <span className="font-bold">
                {sortDirection === 'desc' ? "Yangi qo‘shilganlar tepada" : "Eski qo‘shilganlar tepada"}
              </span>
            </button>

            {/* USTUNLAR sozlash tugmasi */}
            <button
              type="button"
              onClick={() => setShowColumnsModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-blue-700 text-xs font-bold transition cursor-pointer shadow-2xs hover:border-slate-300"
              title="Jadvaldagi ustunlarni ko'rsatish yoki yashirish"
              id="btn-columns-settings-modal"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
              <span>USTUNLAR</span>
              <span className="bg-blue-50 text-blue-700 text-[11px] font-mono px-1.5 py-0.5 rounded-md font-bold">
                {visibleColumnCount}/{TABLE_COLUMNS.length}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Add Form Section */}
        {showQuickAdder && (
          <form onSubmit={handleQuickAddSubmit} className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-3 transition-all animate-fade-in">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-blue-600" /> Yangi o'quvchi ma'lumotlarini kiritish
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ism-familya *</label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: Sardor Alimov"
                  value={quickStudent.name}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-name"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Yosh</label>
                <input
                  type="number"
                  min="3"
                  max="100"
                  value={quickStudent.age}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, age: parseInt(e.target.value, 10) || 16 }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-age"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Telefon 1 *</label>
                <input
                  type="text"
                  required
                  placeholder="+998 (99) 123-45-67"
                  value={quickStudent.phone}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800 font-mono"
                  id="quick-student-phone"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Telefon 2 <span className="text-rose-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="+998 (90) 987-65-43"
                  value={quickStudent.phone2}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, phone2: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800 font-mono"
                  id="quick-student-phone2"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Fan</label>
                <input
                  type="text"
                  placeholder="Masalan: Ingliz tili"
                  value={quickStudent.subject}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, subject: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-subject"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ustoz</label>
                <input
                  type="text"
                  placeholder="Masalan: Mr. Jasurbek"
                  value={quickStudent.teacher}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, teacher: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-teacher"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Guruh</label>
                <input
                  type="text"
                  placeholder="Masalan: IELTS-04"
                  value={quickStudent.group}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, group: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-group"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Kelish kuni *</label>
                <input
                  type="date"
                  required
                  value={quickStudent.regDate}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, regDate: e.target.value }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                  id="quick-student-reg-date"
                />
              </div>

              {/* Kursga qanday keldi field */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Kursga qanday keldi? *</label>
                <select
                  value={quickSource}
                  onChange={(e) => {
                    setQuickSource(e.target.value);
                    if (e.target.value !== 'Boshqa...') {
                      setQuickCustomSource('');
                    }
                  }}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-2 py-2 focus:outline-none focus:border-blue-500 text-slate-800 font-medium cursor-pointer"
                  id="quick-student-source"
                >
                  {LEAD_SOURCES.map(ls => (
                    <option key={ls} value={ls}>{ls}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Status *</label>
                <select
                  value={quickStudent.status}
                  onChange={(e) => setQuickStudent(prev => ({ ...prev, status: e.target.value as StudentStatus }))}
                  className="w-full text-sm bg-white rounded-lg border border-slate-200 px-2 py-2 focus:outline-none focus:border-blue-500 text-slate-800 font-medium"
                  id="quick-student-status"
                >
                  {STATUS_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* If "Boshqa..." is selected, show extra input */}
            {quickSource === 'Boshqa...' && (
              <div className="pt-1">
                <label className="block text-xs font-bold text-blue-700 mb-1">Qanday kelganini yozing *</label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: Tashqi reklama, Banner orqali kelgan"
                  value={quickCustomSource}
                  onChange={(e) => setQuickCustomSource(e.target.value)}
                  className="w-full text-xs bg-white rounded-lg border border-blue-300 px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
                  id="quick-student-custom-source"
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 items-center">
              <input
                type="text"
                placeholder="Sharh / Izoh (ixtiyoriy)"
                value={quickStudent.comment}
                onChange={(e) => setQuickStudent(prev => ({ ...prev, comment: e.target.value }))}
                className="flex-1 text-xs bg-white rounded-lg border border-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 text-slate-800"
                id="quick-student-comment"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                id="quick-student-submit"
              >
                <Check className="w-4 h-4" /> CRM Bazasiga Saqlash
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Main Excel Table Engine */}
      <div className="overflow-x-auto overflow-y-auto max-h-[600px] w-full select-text border-b border-slate-200">
        <table className="w-full border-collapse text-left text-sm text-slate-700 min-w-[1700px]">
          <thead>
            <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 font-medium select-none sticky top-0 z-10 text-xs tracking-wider">
              
              {/* 1. № / T/R (ID) */}
              {columnVisibility.id && (
                <th className="px-3 py-3 border-r border-slate-200 w-[110px]">
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Hash className="w-3.5 h-3.5 text-slate-400" /> № (ID)</span>
                    {renderSortIcon('id')}
                  </button>
                </th>
              )}

              {/* 2. ISM-FAMILYA */}
              {columnVisibility.name && (
                <th className="px-4 py-3 border-r border-slate-200 w-[200px]">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-slate-400" /> ISM-FAMILYA</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
              )}

              {/* 3. YOSH */}
              {columnVisibility.age && (
                <th className="px-3 py-3 border-r border-slate-200 w-[70px] text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('age')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span>YOSH</span>
                    {renderSortIcon('age')}
                  </button>
                </th>
              )}

              {/* 4. TELEFON 1 */}
              {columnVisibility.phone && (
                <th className="px-3 py-3 border-r border-slate-200 w-[145px]">
                  <button
                    type="button"
                    onClick={() => handleSort('phone')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> TELEFON 1</span>
                    {renderSortIcon('phone')}
                  </button>
                </th>
              )}

              {/* 5. TELEFON 2 */}
              {columnVisibility.phone2 && (
                <th className="px-3 py-3 border-r border-slate-200 w-[145px]">
                  <button
                    type="button"
                    onClick={() => handleSort('phone2')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> TELEFON 2</span>
                    {renderSortIcon('phone2')}
                  </button>
                </th>
              )}

              {/* 6. FAN */}
              {columnVisibility.subject && (
                <th className="px-3 py-3 border-r border-slate-200 w-[150px]">
                  <button
                    type="button"
                    onClick={() => handleSort('subject')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5 text-slate-400" /> FAN</span>
                    {renderSortIcon('subject')}
                  </button>
                </th>
              )}

              {/* 7. USTOZ */}
              {columnVisibility.teacher && (
                <th className="px-3 py-3 border-r border-slate-200 w-[140px]">
                  <button
                    type="button"
                    onClick={() => handleSort('teacher')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5 text-slate-400" /> USTOZ</span>
                    {renderSortIcon('teacher')}
                  </button>
                </th>
              )}

              {/* 8. GURUH */}
              {columnVisibility.group && (
                <th className="px-3 py-3 border-r border-slate-200 w-[120px]">
                  <button
                    type="button"
                    onClick={() => handleSort('group')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-slate-400" /> GURUH</span>
                    {renderSortIcon('group')}
                  </button>
                </th>
              )}

              {/* 9. KELISH KUNI */}
              {columnVisibility.regDate && (
                <th className="px-3 py-3 border-r border-slate-200 w-[125px]">
                  <button
                    type="button"
                    onClick={() => handleSort('regDate')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400" /> KELISH KUNI</span>
                    {renderSortIcon('regDate')}
                  </button>
                </th>
              )}

              {/* 10. REGISTRATSIYA */}
              {columnVisibility.registeredAt && (
                <th className="px-3 py-3 border-r border-slate-200 w-[145px] bg-blue-50/50">
                  <button
                    type="button"
                    onClick={() => handleSort('registeredAt')}
                    className="flex items-center gap-1 hover:text-blue-900 justify-between w-full font-bold text-blue-900 focus:outline-none cursor-pointer"
                    title="CRMga aynan qachon kiritilgan sana va vaqt (Avtomatik olingan)"
                  >
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-blue-600" /> REGISTRATSIYA</span>
                    {renderSortIcon('registeredAt')}
                  </button>
                </th>
              )}

              {/* 11. QANDAY KELDI */}
              {columnVisibility.source && (
                <th className="px-3 py-3 border-r border-slate-200 w-[165px] bg-indigo-50/50">
                  <button
                    type="button"
                    onClick={() => handleSort('source')}
                    className="flex items-center gap-1 hover:text-indigo-900 justify-between w-full font-bold text-indigo-900 focus:outline-none cursor-pointer"
                    title="Kursga qanday kelganligi manbasi"
                  >
                    <span className="flex items-center gap-1"><Share2 className="w-3.5 h-3.5 text-indigo-600" /> QANDAY KELDI</span>
                    {renderSortIcon('source')}
                  </button>
                </th>
              )}

              {/* 12. QO‘NG‘IROQ (Yangi ustun) */}
              {columnVisibility.call && (
                <th className="px-3 py-3 border-r border-slate-200 w-[220px] bg-emerald-50/50">
                  <button
                    type="button"
                    onClick={() => handleSort('callStatus')}
                    className="flex items-center gap-1 hover:text-emerald-900 justify-between w-full font-bold text-emerald-900 focus:outline-none cursor-pointer"
                    title="Qo'ng'iroq natijasi va sharhi"
                  >
                    <span className="flex items-center gap-1">
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-600" /> QO‘NG‘IROQ
                    </span>
                    {renderSortIcon('callStatus')}
                  </button>
                </th>
              )}

              {/* 13. STATUS */}
              {columnVisibility.status && (
                <th className="px-3 py-3 border-r border-slate-200 w-[175px]">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Tag className="w-3.5 h-3.5 text-slate-400" /> STATUS</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
              )}

              {/* 14. IZOH */}
              {columnVisibility.comment && (
                <th className="px-3 py-3 border-r border-slate-200 w-[180px]">
                  <button
                    type="button"
                    onClick={() => handleSort('comment')}
                    className="flex items-center gap-1 hover:text-slate-900 justify-between w-full font-bold focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-1"><Info className="w-3.5 h-3.5 text-slate-400" /> IZOH</span>
                    {renderSortIcon('comment')}
                  </button>
                </th>
              )}

              {/* 15. AMAL */}
              {columnVisibility.actions && (
                <th className="px-3 py-3 text-center w-[90px]">AMAL</th>
              )}
            </tr>
          </thead>
          
          <tbody className="divide-y divide-slate-150">
            {filteredAndSortedStudents.length === 0 ? (
              <tr>
                <td colSpan={visibleColumnCount || 1} className="px-4 py-16 text-center text-slate-400 bg-white select-none">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <BookOpen className="w-10 h-10 text-slate-300" />
                    <p className="font-semibold text-slate-600">O'quvchi topilmadi</p>
                    <p className="text-xs text-slate-400 max-w-sm">
                      Qidiruv yoki filtrlarni tozalang, yoki "+ Yangi murojaat qo'shish" tugmasini bosing.
                    </p>
                    {(searchTerm || selectedStatus !== 'all' || selectedSubject !== 'all' || selectedTeacher !== 'all' || selectedSourceFilter !== 'all' || selectedPeriod !== 'all') && (
                      <button 
                        onClick={() => {
                          setSearchTerm('');
                          handleStatusChange('all');
                          setSelectedSubject('all');
                          setSelectedTeacher('all');
                          setSelectedSourceFilter('all');
                          setSelectedPeriod('all');
                        }}
                        className="mt-2 text-xs text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
                      >
                        Barcha filtrlarni tozalash
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredAndSortedStudents.map((student, index) => {
                const displayPhone2 = student.phone2 || student.parentPhone || '';
                const displaySubject = student.subject || student.course || '—';
                const displayTeacher = student.teacher || '—';
                const displayGroup = student.group || '—';
                const regInfo = getStudentRegistrationDateTime(student);

                return (
                  <tr 
                    key={student.id} 
                    className="hover:bg-blue-50/20 group transition ease-in-out border-b border-slate-100 last:border-b-0"
                  >
                    
                    {/* 1. № / T/R & ID */}
                    {columnVisibility.id && (
                      <td 
                        onClick={() => setSelectedDetailStudent(student)}
                        className="px-3 py-2 border-r border-slate-100 text-xs text-slate-700 select-none bg-slate-50/80 cursor-pointer hover:bg-blue-50/80 transition"
                        title="Batafsil ma'lumotni ko'rish"
                      >
                        <div className="flex flex-col justify-center">
                          <span className="font-extrabold text-slate-900 text-xs font-mono">№ {index + 1}</span>
                          <span className="text-[10px] text-blue-600 font-medium font-mono">{student.id}</span>
                        </div>
                      </td>
                    )}

                    {/* 2. ISM-FAMILYA */}
                    {columnVisibility.name && (
                      <td 
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          handleCellDoubleClick(student.id, 'name', student.name);
                        }}
                        onClick={() => {
                          if (!editableCell) {
                            setSelectedDetailStudent(student);
                          }
                        }}
                        className={`px-4 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'name' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-blue-50/50'
                        }`}
                        title="Ustiga bosing: batafsil ma'lumot | Ikki marta bosing: tahrirlash"
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'name' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-sm bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-bold"
                          />
                        ) : (
                          <div className="flex items-center justify-between group/name">
                            <span className="font-bold text-slate-900 group-hover/name:text-blue-600 group-hover/name:underline transition flex items-center gap-1.5">
                              {student.name}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDetailStudent(student);
                              }}
                              className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                              title="Batafsil ma'lumot"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}

                    {/* 3. YOSH */}
                    {columnVisibility.age && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'age', student.age)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer text-center ${
                          editableCell?.studentId === student.id && editableCell?.field === 'age' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'age' ? (
                          <input
                            ref={editInputRef}
                            type="number"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-sm text-center bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-semibold"
                          />
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                            {student.age || '—'}
                          </span>
                        )}
                      </td>
                    )}

                    {/* 4. TELEFON 1 */}
                    {columnVisibility.phone && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'phone', student.phone)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'phone' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'phone' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-xs font-mono bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-semibold"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs text-slate-800 font-semibold">{student.phone || "—"}</span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 5. TELEFON 2 */}
                    {columnVisibility.phone2 && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'phone2', displayPhone2)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'phone2' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'phone2' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-xs font-mono bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs text-slate-600">{displayPhone2}</span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 6. FAN */}
                    {columnVisibility.subject && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'subject', displaySubject)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'subject' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'subject' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-sm bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-semibold"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100/50">
                              {displaySubject}
                            </span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 7. USTOZ */}
                    {columnVisibility.teacher && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'teacher', displayTeacher)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'teacher' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'teacher' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-sm bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-700 font-medium">{displayTeacher}</span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 8. GURUH */}
                    {columnVisibility.group && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'group', displayGroup)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'group' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'group' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-sm bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-semibold"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {displayGroup}
                            </span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 9. KELISH KUNI */}
                    {columnVisibility.regDate && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'regDate', student.regDate)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'regDate' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                        title="Ikki marta bosing: kelish kunini o'zgartirish"
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'regDate' ? (
                          <input
                            ref={editInputRef}
                            type="date"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            className="w-full text-xs bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-mono"
                          />
                        ) : (
                          <span className="text-xs font-mono font-semibold text-slate-700">
                            {formatKelishKuni(student.regDate) || "—"}
                          </span>
                        )}
                      </td>
                    )}

                    {/* 10. REGISTRATSIYA (Avtomatik sana va vaqt, o'zgarmas) */}
                    {columnVisibility.registeredAt && (
                      <td 
                        className="px-3 py-2 border-r border-slate-100 bg-blue-50/20 select-none"
                        title="CRM tizimiga kiritilgan aniq sana va vaqt (Avtomatik olingan, o'zgarmas)"
                      >
                        <div className="flex flex-col justify-center leading-tight">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {regInfo.date}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-blue-600 flex items-center gap-1 mt-0.5">
                            <Clock className="w-2.5 h-2.5 text-blue-500" />
                            {regInfo.time}
                          </span>
                        </div>
                      </td>
                    )}

                    {/* 11. QANDAY KELDI */}
                    {columnVisibility.source && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'source', student.source || 'Telegram')}
                        className={`px-3 py-2 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'source' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                        title="Ikki marta bosing: qanday kelganini o'zgartirish"
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'source' ? (
                          <select
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            className="w-full text-xs bg-white border border-blue-400 rounded px-1.5 py-1 text-slate-800 font-semibold focus:outline-none cursor-pointer"
                          >
                            {LEAD_SOURCES.map(ls => (
                              <option key={ls} value={ls}>{ls}</option>
                            ))}
                          </select>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${getSourceBadgeStyle(student.source)}`}>
                              {student.source || '—'}
                            </span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 12. QO‘NG‘IROQ (Yangi ustun) */}
                    {columnVisibility.call && (
                      <td className="px-3 py-2 border-r border-slate-100 bg-emerald-50/15">
                        <div className="flex flex-col gap-1.5 min-w-[190px]">
                          {/* Holat tanlash: Keladi, Ko'tarmadi, Ochiq chiqdi */}
                          <div className="relative">
                            <select
                              disabled={readOnly}
                              value={student.callStatus || ''}
                              onChange={(e) => {
                                if (readOnly) return;
                                onUpdateStudent(student.id, { callStatus: e.target.value });
                              }}
                              className={`w-full text-xs font-bold rounded-lg border px-2 py-1 ${readOnly ? 'cursor-default opacity-90' : 'cursor-pointer'} focus:outline-none focus:ring-2 focus:ring-emerald-400 transition shadow-2xs ${
                                student.callStatus === '🟢 Keladi'
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                  : student.callStatus === '🔴 Ko‘tarmadi'
                                  ? 'bg-rose-50 text-rose-900 border-rose-300'
                                  : student.callStatus === '🟡 Ochiq chiqdi'
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                              }`}
                              title={readOnly ? "Qo'ng'iroq holati" : "Qo'ng'iroq holatini tanlang (baza avtomatik saqlanadi)"}
                            >
                              <option value="">— Holatni tanlang —</option>
                              {CALL_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt} className="font-semibold text-slate-800 py-1">
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Kommentariya bloki: ko'rish va tahrirlash */}
                          <button
                            type="button"
                            onClick={() => !readOnly && openCallModal(student)}
                            disabled={readOnly}
                            className={`flex items-center justify-between gap-1 text-[11px] px-2 py-1 rounded-md border transition text-left ${readOnly ? 'cursor-default' : 'cursor-pointer group/callcmt'} ${
                              student.callComment
                                ? 'bg-white text-slate-800 border-slate-200 hover:border-emerald-400 shadow-2xs'
                                : 'bg-slate-50 text-slate-400 border-dashed border-slate-200 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50/50'
                            }`}
                            title={student.callComment ? `Izoh: "${student.callComment}"` : "Qo'ng'iroq izohi"}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MessageSquare className={`w-3 h-3 shrink-0 ${student.callComment ? 'text-emerald-600' : 'text-slate-400 group-hover/callcmt:text-blue-600'}`} />
                              <span className="truncate max-w-[150px] font-medium">
                                {student.callComment ? student.callComment : (readOnly ? '—' : '+ Izoh yozish')}
                              </span>
                            </div>
                            {!readOnly && (
                              <Edit3 className="w-2.5 h-2.5 text-slate-300 opacity-0 group-hover/callcmt:opacity-100 transition shrink-0" />
                            )}
                          </button>
                        </div>
                      </td>
                    )}

                    {/* 13. STATUS */}
                    {columnVisibility.status && (
                      <td className="px-3 py-2 border-r border-slate-100">
                        {renderStatusBadge(student)}
                      </td>
                    )}

                    {/* 14. IZOH / SHARH */}
                    {columnVisibility.comment && (
                      <td 
                        onDoubleClick={() => handleCellDoubleClick(student.id, 'comment', student.comment)}
                        className={`px-3 py-2.5 border-r border-slate-100 cursor-pointer ${
                          editableCell?.studentId === student.id && editableCell?.field === 'comment' 
                            ? 'bg-blue-50 p-1 ring-2 ring-blue-500 ring-inset' 
                            : 'hover:bg-slate-50/50'
                        }`}
                        title="Ikki marta bosing: izohni tahrirlash"
                      >
                        {editableCell?.studentId === student.id && editableCell?.field === 'comment' ? (
                          <input
                            ref={editInputRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleSaveCell}
                            onKeyDown={handleKeyDown}
                            className="w-full text-xs bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-slate-800 font-medium"
                          />
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-600 truncate max-w-[170px]" title={student.comment || "—"}>
                              {student.comment || "—"}
                            </span>
                            <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition shrink-0" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* 15. AMAL */}
                    {columnVisibility.actions && (
                      <td className="px-2 py-2.5 text-center select-none">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedDetailStudent(student)}
                            className="p-1.5 hover:bg-blue-50 text-blue-600 hover:text-blue-800 rounded transition cursor-pointer"
                            title="Batafsil ko'rish"
                            id={`view-btn-${student.id}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {!readOnly && (
                            <button
                              onClick={() => {
                                if (window.confirm(`${student.name} ma'lumotlarini o'chirishni tasdiqlaysizmi?`)) {
                                  onDeleteStudent(student.id);
                                }
                              }}
                              className="p-1.5 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded transition cursor-pointer"
                              title="O'chirish"
                              id={`delete-btn-${student.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer statistics bar */}
      <div className="p-3 bg-slate-50 border-t border-slate-150 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 select-none gap-2">
        <div className="flex items-center gap-4">
          <span className="font-bold text-slate-700">Jami o'quvchilar: {filteredAndSortedStudents.length} ta ({students.length} tadan)</span>
          <span className="hidden sm:inline-block">|</span>
          <span className="hidden sm:inline">
            {readOnly ? "O'quvchi ustiga bosing: batafsil ma'lumot (ko'rish rejimi)" : "O'quvchi ustiga bosing: batafsil ma'lumot, kataklarni ikki marta bosib tahrirlang"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!readOnly && (
            <button
              onClick={() => setShowQuickAdder(!showQuickAdder)}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
              id="btn-footer-toggle-quick-adder"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showQuickAdder ? "Formani yopish" : "+ Yangi murojaat qo'shish"}</span>
            </button>
          )}
          <span className="font-semibold px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px]">
            ● CRM DB Bulutda saqlanmoqda
          </span>
        </div>
      </div>

      {/* Student Detail Modal Popup */}
      <StudentDetailModal 
        student={selectedDetailStudent} 
        onClose={() => setSelectedDetailStudent(null)}
        onUpdateStudent={onUpdateStudent}
        onDeleteStudent={onDeleteStudent}
        readOnly={readOnly}
      />

      {/* 1. USTUNLAR SOZLASH MODALI */}
      {showColumnsModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowColumnsModal(false)}
        >
          <div 
            className="bg-white border border-slate-200 text-slate-900 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 font-bold shadow-2xs">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Jadval ustunlarini sozlash</h3>
                  <p className="text-xs text-slate-500">
                    Ko'rinishi kerak bo'lgan ustunlarni belgilang ({visibleColumnCount}/{TABLE_COLUMNS.length} ta faol)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="p-1.5 hover:bg-slate-200/60 text-slate-400 hover:text-slate-800 rounded-lg transition cursor-pointer"
                id="btn-close-columns-modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Checkbox columns list */}
            <div className="p-5 overflow-y-auto max-h-[420px] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TABLE_COLUMNS.map((col) => {
                  const isChecked = !!columnVisibility[col.key];
                  return (
                    <label
                      key={col.key}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition cursor-pointer select-none ${
                        isChecked 
                          ? 'bg-blue-50/50 border-blue-200 text-slate-900 hover:bg-blue-50' 
                          : 'bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleColumn(col.key)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                      />
                      <span className={`text-xs font-semibold ${isChecked ? 'text-slate-900' : 'text-slate-500'}`}>
                        {col.label}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Informational note */}
              <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Eslatma:</strong> Ustunni yashirish uning ma’lumotlarini bazadan o‘chirmaydi. Faqat jadvalda ko‘rinishini sozlaydi va qayta yuklanganda (refresh) ham saqlanib qoladi.
                </span>
              </div>
            </div>

            {/* Modal footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllColumns(true)}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  Barchasini ko'rsatish
                </button>
                <button
                  type="button"
                  onClick={resetDefaultColumns}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  Standart holat
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              >
                Tayyor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. QO‘NG‘IROQ NATIJASI VA KOMMENTARIYASI MODALI */}
      {callModalStudent && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in"
          onClick={() => setCallModalStudent(null)}
        >
          <div 
            className="bg-white border border-slate-200 text-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-emerald-50/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 font-bold shadow-2xs">
                  <PhoneCall className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    {callModalStudent.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="font-mono font-semibold text-slate-700">{callModalStudent.phone || 'Telefon yo‘q'}</span>
                    <span>•</span>
                    <span className="font-mono text-blue-600">{callModalStudent.id}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCallModalStudent(null)}
                className="p-1.5 hover:bg-slate-200/60 text-slate-400 hover:text-slate-800 rounded-lg transition cursor-pointer"
                id="btn-close-call-modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Status tanlash */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Qo‘ng‘iroq holati
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CALL_STATUS_OPTIONS.map((opt) => {
                    const isSelected = callModalStatus === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCallModalStatus(opt)}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          isSelected
                            ? opt === '🟢 Keladi'
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-500/20 shadow-xs'
                              : opt === '🔴 Ko‘tarmadi'
                              ? 'bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-500/20 shadow-xs'
                              : 'bg-amber-50 border-amber-400 text-amber-900 ring-2 ring-amber-500/20 shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-sm">{opt.split(' ')[0]}</span>
                        <span className="text-[11px] leading-tight text-center">{opt.split(' ').slice(1).join(' ')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kommentariya yozish */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Qo‘ng‘iroq kommentariyasi
                </label>
                <textarea
                  rows={3}
                  value={callModalComment}
                  onChange={(e) => setCallModalComment(e.target.value)}
                  placeholder="Masalan: Bugun soat 18:00 da keladi"
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                />
              </div>

              {/* Tezkor namunalar (Preset pills) */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 mb-1.5 block">
                  Tezkor sharh shablonlari:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Bugun soat 18:00 da keladi",
                    "Ertaga soat 14:00 da keladi",
                    "Ko‘tarmadi, qayta qo‘ng‘iroq qilinadi",
                    "Ochiq chiqdi, ulanmadi",
                    "Ota-onasi bilan maslahatlashadi",
                    "Sinov darsiga yozildi"
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCallModalComment(preset)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 border border-slate-200 rounded-lg text-[11px] text-slate-600 transition cursor-pointer font-medium"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCallModalStudent(null)}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleSaveCallModal}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                id="btn-save-call-modal"
              >
                <Check className="w-4 h-4" /> Saqlash
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
