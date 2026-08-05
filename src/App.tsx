import React, { useState, useEffect } from 'react';
import { Student, StudentStatus, STATUS_OPTIONS, Reminder } from './types';
import { INITIAL_STUDENTS, INITIAL_REMINDERS } from './initialData';
import ExcelTable from './components/ExcelTable';
import TopStats from './components/TopStats';
import RemindersSection from './components/RemindersSection';
import { 
  FileSpreadsheet, UserPlus, X, Calendar, User, Phone, Check, UserCheck, Clock, Trash2, Cloud, CloudOff, Loader2, BookOpen, GraduationCap, Tag, AlertTriangle, Download, RefreshCw, ShieldCheck, Lock, LogOut, Bell
} from 'lucide-react';
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, writeBatch, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { exportWeeklyStatsToExcel, exportAllStudentsToExcel } from './utils/excelExporter';
import { AdminLoginModal, AdminPanelModal } from './components/AdminPanel';

export default function App() {
  // Core Database synced with real-time Firestore
  const [students, setStudents] = useState<Student[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbStatus, setDbStatus] = useState<'connecting' | 'online' | 'offline'>('connecting');

  // Admin panel state & Auth
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return sessionStorage.getItem('magistr_admin_logged_in') === 'true';
  });
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [showAdminPanelModal, setShowAdminPanelModal] = useState<boolean>(false);

  // Admin login handler (Login: magistr, Password: 7777)
  const handleAdminLogin = (u: string, p: string): boolean => {
    if (u.trim().toLowerCase() === 'magistr' && p === '7777') {
      setIsAdminLoggedIn(true);
      sessionStorage.setItem('magistr_admin_logged_in', 'true');
      setShowAdminPanelModal(true);
      return true;
    }
    return false;
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    sessionStorage.removeItem('magistr_admin_logged_in');
    setShowAdminPanelModal(false);
  };

  // Clear data confirmation modal state
  const [showClearModal, setShowClearModal] = useState<boolean>(false);
  const [isClearing, setIsClearing] = useState<boolean>(false);

  // Top Statistics & Reminders Filter state
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [showRemindersPanel, setShowRemindersPanel] = useState<boolean>(true);
  const [activeMainTab, setActiveMainTab] = useState<'murojaatlar' | 'eslatmalar'>('murojaatlar');

  // Real-time clock state
  const [currentTime, setCurrentTime] = useState<string>("");

  // Student modal manual addition state
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [newStudent, setNewStudent] = useState<Omit<Student, 'id'>>({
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

  // Load and listen to Firestore real-time updates for Students
  useEffect(() => {
    const colRef = collection(db, 'students');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: Student[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Student);
      });
      
      const isCleared = localStorage.getItem('magistr_crm_cleared') === 'true';

      if (list.length === 0 && loading && !isCleared) {
        // If live Firestore is empty and not manually cleared, seed it with INITIAL_STUDENTS
        seedInitialData();
      } else {
        setStudents(list);
        setLoading(false);
        setDbStatus('online');
      }
    }, (error) => {
      console.error("Firestore real-time subscription error: ", error);
      setDbStatus('offline');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [loading]);

  // Load and listen to Firestore real-time updates for Reminders
  useEffect(() => {
    const colRef = collection(db, 'reminders');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const list: Reminder[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Reminder);
      });
      
      const isCleared = localStorage.getItem('magistr_crm_cleared') === 'true';

      if (list.length === 0 && !isCleared) {
        seedInitialReminders();
      } else {
        setReminders(list);
      }
    }, (error) => {
      console.error("Firestore reminders subscription error: ", error);
    });

    return () => unsubscribe();
  }, []);

  const seedInitialData = async () => {
    try {
      const batch = writeBatch(db);
      INITIAL_STUDENTS.forEach((student) => {
        const docRef = doc(db, 'students', student.id);
        batch.set(docRef, {
          id: student.id,
          name: student.name || '',
          age: Number(student.age) || 16,
          phone: student.phone || '',
          phone2: student.phone2 || student.parentPhone || '',
          subject: student.subject || student.course || '',
          teacher: student.teacher || '',
          group: student.group || '',
          regDate: student.regDate || new Date().toISOString().split('T')[0],
          status: student.status || '🟡 Yangi murojaat',
          comment: student.comment || ''
        });
      });
      await batch.commit();
      setDbStatus('online');
    } catch (err) {
      console.error("Error seeding initial data to Firestore: ", err);
      setDbStatus('offline');
    } finally {
      setLoading(false);
    }
  };

  const seedInitialReminders = async () => {
    try {
      const batch = writeBatch(db);
      INITIAL_REMINDERS.forEach((rem) => {
        const docRef = doc(db, 'reminders', rem.id);
        batch.set(docRef, rem);
      });
      await batch.commit();
    } catch (err) {
      console.error("Error seeding initial reminders: ", err);
    }
  };

  // Clear all data from Firestore database
  const handleClearAllData = async () => {
    try {
      setIsClearing(true);
      localStorage.setItem('magistr_crm_cleared', 'true');

      // 1. Delete all student documents from Firestore
      const studentSnap = await getDocs(collection(db, 'students'));
      if (!studentSnap.empty) {
        const batch1 = writeBatch(db);
        studentSnap.docs.forEach((d) => batch1.delete(d.ref));
        await batch1.commit();
      }

      // 2. Delete all reminder documents from Firestore
      const remSnap = await getDocs(collection(db, 'reminders'));
      if (!remSnap.empty) {
        const batch2 = writeBatch(db);
        remSnap.docs.forEach((r) => batch2.delete(r.ref));
        await batch2.commit();
      }

      setStudents([]);
      setReminders([]);
      setShowClearModal(false);
    } catch (error) {
      console.error("Error clearing database: ", error);
      handleFirestoreError(error, OperationType.DELETE, 'clear_all_database');
      alert("Ma'lumotlarni tozalashda xatolik yuz berdi.");
    } finally {
      setIsClearing(false);
    }
  };

  // Restore demo/sample data to Firestore
  const handleRestoreSampleData = async () => {
    try {
      setIsClearing(true);
      localStorage.removeItem('magistr_crm_cleared');
      await seedInitialData();
      await seedInitialReminders();
      setShowClearModal(false);
    } catch (error) {
      console.error("Error restoring sample data: ", error);
    } finally {
      setIsClearing(false);
    }
  };

  // Excel Exports
  const handleExportWeeklyStats = () => {
    exportWeeklyStatsToExcel(students, reminders);
  };

  const handleExportAllStudents = () => {
    exportAllStudentsToExcel(students);
  };

  // Handle live clock
  useEffect(() => {
    const getFormattedDate = () => {
      const now = new Date();
      return now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + 
        " | " + now.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' });
    };
    setCurrentTime(getFormattedDate());
    const minTimer = setInterval(() => {
      setCurrentTime(getFormattedDate());
    }, 1000);
    return () => clearInterval(minTimer);
  }, []);

  // CRUD Actions modifying live Firestore
  const handleAddStudent = async (studentData: Omit<Student, 'id'>) => {
    try {
      const maxIdValue = students.reduce((max, s) => {
        const parts = s.id.split('-');
        const num = parts[1] ? parseInt(parts[1], 10) : 1000;
        return num > max ? num : max;
      }, 1000);

      const generatedId = `STD-${maxIdValue + 1}`;
      const freshStudent: Student = {
        id: generatedId,
        name: studentData.name || '',
        age: Number(studentData.age) || 16,
        phone: studentData.phone || '',
        phone2: studentData.phone2 || '',
        subject: studentData.subject || '',
        teacher: studentData.teacher || '',
        group: studentData.group || '',
        regDate: studentData.regDate || new Date().toISOString().split('T')[0],
        status: studentData.status || '🟡 Yangi murojaat',
        comment: studentData.comment || ''
      };

      const docRef = doc(db, 'students', generatedId);
      await setDoc(docRef, freshStudent);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `students`);
    }
  };

  const handleUpdateStudent = async (id: string, updatedFields: Partial<Student>) => {
    try {
      const docRef = doc(db, 'students', id);
      const cleanedFields: Partial<Student> = {};
      
      if (updatedFields.name !== undefined) cleanedFields.name = updatedFields.name;
      if (updatedFields.age !== undefined) cleanedFields.age = Number(updatedFields.age) || 16;
      if (updatedFields.phone !== undefined) cleanedFields.phone = updatedFields.phone;
      if (updatedFields.phone2 !== undefined) cleanedFields.phone2 = updatedFields.phone2;
      if (updatedFields.subject !== undefined) cleanedFields.subject = updatedFields.subject;
      if (updatedFields.teacher !== undefined) cleanedFields.teacher = updatedFields.teacher;
      if (updatedFields.group !== undefined) cleanedFields.group = updatedFields.group;
      if (updatedFields.regDate !== undefined) cleanedFields.regDate = updatedFields.regDate;
      if (updatedFields.status !== undefined) cleanedFields.status = updatedFields.status;
      if (updatedFields.comment !== undefined) cleanedFields.comment = updatedFields.comment;

      await updateDoc(docRef, cleanedFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${id}`);
    }
  };

  const handleDeleteStudent = (id: string) => {
    const found = students.find(s => s.id === id);
    if (found) {
      setStudentToDelete(found);
    }
  };

  const handleImportStudents = async (imported: Student[]) => {
    try {
      const batch = writeBatch(db);
      const existingIds = new Set(students.map(s => s.id));
      
      imported.forEach((imp, idx) => {
        let finalId = imp.id;
        if (!finalId || existingIds.has(finalId)) {
          finalId = `STD-${2000 + idx + students.length}`;
        }
        
        const docRef = doc(db, 'students', finalId);
        batch.set(docRef, {
          id: finalId,
          name: imp.name || '',
          age: Number(imp.age) || 16,
          phone: imp.phone || '',
          phone2: imp.phone2 || imp.parentPhone || '',
          subject: imp.subject || imp.course || '',
          teacher: imp.teacher || '',
          group: imp.group || '',
          regDate: imp.regDate || new Date().toISOString().split('T')[0],
          status: imp.status || '🟡 Yangi murojaat',
          comment: imp.comment || ''
        });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students_import_batch');
    }
  };

  // Reminders CRUD handlers
  const handleAddReminder = async (remData: Omit<Reminder, 'id' | 'createdAt'>) => {
    try {
      const id = `REM-${Date.now()}`;
      const newRem: Reminder = {
        ...remData,
        id,
        createdAt: new Date().toISOString().split('T')[0]
      };
      await setDoc(doc(db, 'reminders', id), newRem);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reminders');
    }
  };

  const handleToggleReminder = async (id: string, completed: boolean) => {
    try {
      await updateDoc(doc(db, 'reminders', id), { completed });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reminders/${id}`);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'reminders', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reminders/${id}`);
    }
  };

  const handleModalStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name.trim() || !newStudent.phone.trim()) {
      alert("Iltimos, ism-familya va telefon 1 raqamini to'liq kiriting!");
      return;
    }

    handleAddStudent(newStudent);
    
    // Reset modal state
    setNewStudent({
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
    setShowStudentModal(false);
  };

  const activeRemindersCount = reminders.filter(r => !r.completed).length;

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#0F172A] flex flex-col md:flex-row font-sans select-text">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-[260px] bg-white border-b md:border-b-0 md:border-r border-slate-200 p-4 flex flex-col shrink-0 shadow-xs">
        <div className="font-bold tracking-tight text-lg mb-6 flex items-center gap-2.5 text-slate-900">
          <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-2xs">
            <BookOpen className="w-4.5 h-4.5" />
          </div>
          <span className="font-mono text-base tracking-wider font-extrabold text-slate-900">MAGISTR CRM</span>
        </div>

        <nav className="space-y-1.5">
          <button
            onClick={() => setActiveMainTab('murojaatlar')}
            className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
              activeMainTab === 'murojaatlar'
                ? 'bg-blue-50 text-blue-600 font-bold border border-blue-200 shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
            id="nav-murojaatlar"
          >
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              <span>Murojaatlar</span>
            </div>
            <span className="pill pill-blue">{students.length}</span>
          </button>

          <button
            onClick={() => setActiveMainTab('eslatmalar')}
            className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
              activeMainTab === 'eslatmalar'
                ? 'bg-blue-50 text-blue-600 font-bold border border-blue-200 shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
            id="nav-eslatmalar"
          >
            <div className="flex items-center gap-2.5">
              <Bell className={`w-4 h-4 ${activeRemindersCount > 0 ? 'text-amber-500 animate-bounce' : 'text-slate-500'}`} />
              <span>Eslatmalar</span>
            </div>
            <span className={`pill ${activeRemindersCount > 0 ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'pill-blue'}`}>
              {activeRemindersCount}
            </span>
          </button>

          <button
            onClick={() => setShowStudentModal(true)}
            className="w-full px-3 py-2.5 mt-3 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-2 justify-center cursor-pointer shadow-xs"
            id="btn-sidebar-add-student"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Yangi Murojaat</span>
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-200 space-y-2 hidden md:block">
          <div className="meta mb-1 text-slate-400">Xizmatlar & Admin</div>
          {isAdminLoggedIn ? (
            <button
              onClick={() => setShowAdminPanelModal(true)}
              className="w-full px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between hover:bg-emerald-100 transition shadow-2xs cursor-pointer"
              id="btn-sidebar-admin-panel"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Admin: magistr</span>
              </div>
              <span className="text-[10px] text-emerald-700 font-bold font-mono">FAOL</span>
            </button>
          ) : (
            <button
              onClick={() => setShowAdminLoginModal(true)}
              className="w-full px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2 hover:bg-slate-100 transition shadow-2xs cursor-pointer"
              id="btn-sidebar-admin-login"
            >
              <Lock className="w-4 h-4 text-slate-500" />
              <span>Admin Kirish</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Viewport Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Bar Header */}
        <header className="px-4 md:px-6 py-3 border-b border-slate-200 bg-white/90 backdrop-blur-md flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <span className="meta text-slate-800 font-bold">
              {isAdminLoggedIn ? "Administrator: magistr" : "Mehmon rejimi (O'qish)"}
            </span>
            <span className="text-slate-300 hidden sm:inline">•</span>
            <span className="meta hidden sm:inline text-slate-500">
              O'quvchilarni ro'yxatga olish va monitoring tizimi
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="meta bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 text-slate-700 font-mono font-semibold">
              {currentTime || "14:39:20 | 2026 M07 31"}
            </div>
            
            <div className={`pill ${dbStatus === 'online' ? 'pill-blue' : dbStatus === 'connecting' ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-rose-50 text-rose-600 border border-rose-200'}`}>
              {dbStatus === 'online' ? 'ONLINE' : dbStatus === 'connecting' ? 'CONNECTING' : 'OFFLINE'}
            </div>
          </div>
        </header>

        {/* Dynamic Page Views Container */}
        <main className="flex-1 p-4 md:p-6 space-y-6 overflow-y-auto">
          {activeMainTab === 'eslatmalar' ? (
            <section className="animate-fade-in space-y-4">
              <RemindersSection 
                reminders={reminders}
                students={students}
                onAddReminder={handleAddReminder}
                onToggleReminder={handleToggleReminder}
                onDeleteReminder={handleDeleteReminder}
                onClose={() => setActiveMainTab('murojaatlar')}
                isFullPage={true}
              />
            </section>
          ) : (
            <>
              {/* Top Analytical Metric Cards */}
              <section className="animate-fade-in">
                <TopStats 
                  students={students}
                  selectedStatusFilter={selectedStatusFilter}
                  onSelectStatusFilter={setSelectedStatusFilter}
                  activeRemindersCount={activeRemindersCount}
                  showReminders={showRemindersPanel}
                  onToggleReminders={() => setActiveMainTab('eslatmalar')}
                  onExportWeeklyStats={handleExportWeeklyStats}
                  onExportAllStudents={handleExportAllStudents}
                  onClearAllData={() => setShowClearModal(true)}
                />
              </section>

              {/* Reminders Collapsible Panel */}
              {showRemindersPanel && (
                <section className="animate-fade-in">
                  <RemindersSection 
                    reminders={reminders}
                    students={students}
                    onAddReminder={handleAddReminder}
                    onToggleReminder={handleToggleReminder}
                    onDeleteReminder={handleDeleteReminder}
                    onClose={() => setShowRemindersPanel(false)}
                    isFullPage={false}
                  />
                </section>
              )}

              {/* Core Spreadsheet Table */}
              <section className="animate-fade-in">
                <ExcelTable 
                  students={students}
                  onAddStudent={handleAddStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onImportStudents={handleImportStudents}
                  selectedStatusFilter={selectedStatusFilter}
                  onSelectStatusFilter={setSelectedStatusFilter}
                  onExportWeeklyStats={handleExportWeeklyStats}
                  onExportAllStudents={handleExportAllStudents}
                />
              </section>
            </>
          )}
        </main>

        {/* Footer Bar */}
        <footer className="px-4 md:px-6 py-3 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 select-none shadow-2xs">
          <div>© 2026 MAGISTR CRM SYSTEM • Version 4.3.0</div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <span>DATABASE: <strong className="text-blue-600">STABLE</strong></span>
            <span>SYNC: <strong className="text-emerald-600">CONNECTED</strong></span>
          </div>
        </footer>
      </div>

      {/* Manual Advanced Student Addition Overlay Modal */}
      {showStudentModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden animate-slide-up">
            
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-600" />
                <h3 className="text-md font-bold text-slate-800">Yangi Murojaat va O'quvchi Qo'shish</h3>
              </div>
              <button 
                onClick={() => setShowStudentModal(false)}
                className="p-1 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleModalStudentSubmit} className="p-6 space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ism-familya *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="Masalan: Jasur Ergashev"
                      value={newStudent.name}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Yosh</label>
                  <input
                    type="number"
                    min="3"
                    max="100"
                    placeholder="16"
                    value={newStudent.age}
                    onChange={(e) => setNewStudent(prev => ({ ...prev, age: parseInt(e.target.value, 10) || 16 }))}
                    className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition"
                    id="modal-student-age"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Telefon 1 *</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="+998 (99) 987-65-43"
                      value={newStudent.phone}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-mono"
                      id="modal-student-phone"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Telefon 2</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="+998 (90) 111-22-33"
                      value={newStudent.phone2}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, phone2: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-mono"
                      id="modal-student-phone2"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Fan</label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Ingliz tili"
                      value={newStudent.subject}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, subject: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-subject"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ustoz</label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Mr. Jasurbek"
                      value={newStudent.teacher}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, teacher: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-teacher"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Guruh</label>
                  <input
                    type="text"
                    placeholder="IELTS-12"
                    value={newStudent.group}
                    onChange={(e) => setNewStudent(prev => ({ ...prev, group: e.target.value }))}
                    className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition font-semibold"
                    id="modal-student-group"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Kelish kuni *</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="date"
                      required
                      value={newStudent.regDate}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, regDate: e.target.value }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition"
                      id="modal-student-regdate"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Status *</label>
                  <div className="relative">
                    <Tag className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <select
                      value={newStudent.status}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, status: e.target.value as StudentStatus }))}
                      className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none transition font-medium cursor-pointer"
                      id="modal-student-status"
                    >
                      {STATUS_OPTIONS.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Sharh / Izoh</label>
                <textarea
                  placeholder="Sinov darslari va qo'shimcha eslatmalar..."
                  value={newStudent.comment}
                  onChange={(e) => setNewStudent(prev => ({ ...prev, comment: e.target.value }))}
                  rows={2}
                  className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg px-3 py-2 text-slate-800 focus:outline-none transition"
                  id="modal-student-comment"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-semibold rounded-lg hover:bg-slate-50 transition"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition inline-flex items-center gap-1.5 shadow-sm"
                  id="modal-student-submit-btn"
                >
                  <Check className="w-4 h-4" /> CRM Bazasiga Saqlash
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* Custom Student Deletion Confirmation Overlay Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-rose-50 text-rose-800">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600 animate-pulse" />
                <h3 className="text-md font-bold">O'quvchini ro'yxatdan o'chirish</h3>
              </div>
              <button 
                onClick={() => setStudentToDelete(null)}
                className="p-1 hover:bg-rose-100 text-rose-500 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                Haqiqatan ham <strong className="text-slate-950 font-bold">{studentToDelete.name}</strong> (ID: {studentToDelete.id}) ismli o'quvchini tizimdan o'chirib tashlamoqchimisiz?
              </p>
              
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2">
                <div><span className="font-semibold text-slate-400">Fan:</span> <span className="font-semibold text-slate-800">{studentToDelete.subject || studentToDelete.course || '—'}</span></div>
                <div><span className="font-semibold text-slate-400">Telefon 1:</span> <span className="font-mono text-slate-800">{studentToDelete.phone || '—'}</span></div>
                <div><span className="font-semibold text-slate-400">Status:</span> <span className="font-semibold text-slate-800">{studentToDelete.status || '—'}</span></div>
              </div>
              
              <p className="text-xs text-red-500 font-semibold bg-rose-50/50 p-2.5 rounded-lg border border-rose-100/30">
                ⚠️ Diqqat: Ushbu ma'lumot bulutli ma'lumotlar bazasidan (Firebase) o'chiriladi.
              </p>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-semibold rounded-lg hover:bg-slate-100 transition"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteDoc(doc(db, 'students', studentToDelete.id));
                    setStudentToDelete(null);
                  } catch (error) {
                    handleFirestoreError(error, OperationType.DELETE, `students/${studentToDelete.id}`);
                  }
                }}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition shadow-sm inline-flex items-center gap-1.5"
                id="btn-confirm-delete-student"
              >
                <Trash2 className="w-4 h-4" /> Ha, o'chirilsin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Database Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up p-6 space-y-5">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Barcha ma'lumotlarni tozalash</h3>
                <p className="text-xs text-slate-500">Ushbu amal bazadagi barcha murojaatlarni o'chirib tashlaydi</p>
              </div>
            </div>

            <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 leading-relaxed">
              Haqiqatan ham bazadagi barcha <strong>{students.length} ta</strong> o'quvchi va eslamalarni bulutli bazadan tozalab tashlamoqchimisiz?
            </p>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleClearAllData}
                disabled={isClearing}
                className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                id="btn-confirm-clear-database"
              >
                {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {isClearing ? "Tozalanmoqda..." : "Ha, barcha ma'lumotlarni tozalash"}
              </button>

              <button
                type="button"
                onClick={handleRestoreSampleData}
                disabled={isClearing}
                className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                id="btn-restore-demo-data"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                Namuna (demo) ma'lumotlarni yuklash
              </button>

              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                disabled={isClearing}
                className="w-full py-2 px-4 text-slate-500 hover:text-slate-800 text-xs font-medium transition cursor-pointer"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Login Modal */}
      <AdminLoginModal
        isOpen={showAdminLoginModal}
        onClose={() => setShowAdminLoginModal(false)}
        onLoginSuccess={handleAdminLogin}
      />

      {/* Admin Panel Modal */}
      <AdminPanelModal
        isOpen={showAdminPanelModal}
        onClose={() => setShowAdminPanelModal(false)}
        students={students}
        reminders={reminders}
        isAdminLoggedIn={isAdminLoggedIn}
        onLogin={handleAdminLogin}
        onLogout={handleAdminLogout}
        onClearAllData={() => {
          setShowClearModal(true);
        }}
        onRestoreSampleData={handleRestoreSampleData}
        onExportWeeklyStats={handleExportWeeklyStats}
        onExportAllStudents={handleExportAllStudents}
        dbStatus={dbStatus}
      />

    </div>
  );
}
