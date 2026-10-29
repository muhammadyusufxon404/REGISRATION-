import React, { useState } from 'react';
import { Student, StudentStatus, STATUS_OPTIONS, LEAD_SOURCES, CALL_STATUS_OPTIONS, CallStatus } from '../types';
import ModalOverlay from './ModalOverlay';
import { 
  X, User, Phone, BookOpen, GraduationCap, UserCheck, Calendar, 
  Tag, MessageSquare, Trash2, Edit3, Check, PhoneCall, AlertCircle, 
  Clock, Share2, Lock, ShieldCheck, Instagram
} from 'lucide-react';
import { getStudentRegistrationDateTime, formatKelishKuni } from '../utils/dateUtils';

interface StudentDetailModalProps {
  student: Student | null;
  onClose: () => void;
  onUpdateStudent: (id: string, updatedFields: Partial<Student>) => void;
  onDeleteStudent: (id: string) => void;
  readOnly?: boolean;
}

export default function StudentDetailModal({
  student,
  onClose,
  onUpdateStudent,
  onDeleteStudent,
  readOnly = false
}: StudentDetailModalProps) {
  if (!student) return null;

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Student>({ ...student });
  
  // Custom source state for "Boshqa..." option
  const standardSources = LEAD_SOURCES.filter(s => s !== 'Boshqa...');
  const initialIsCustom = !!(
    student.source && 
    !standardSources.some(s => s.toLowerCase() === (student.source || '').trim().toLowerCase())
  );
  const [selectedSource, setSelectedSource] = useState<string>(
    initialIsCustom ? 'Boshqa...' : (student.source || 'Telegram')
  );
  const [customSourceText, setCustomSourceText] = useState<string>(
    initialIsCustom ? (student.source || '').replace(/^Boshqa:\s*/i, '') : ''
  );

  const handleSave = () => {
    if (readOnly) return;
    if (!formData.name?.trim() || !formData.phone?.trim() || !formData.phone2?.trim()) {
      alert("Iltimos, ism-familiya, telefon 1 va telefon 2 (ikkinchi telefon) raqamlarini to'liq kiriting!");
      return;
    }

    const finalSource = selectedSource === 'Boshqa...'
      ? (customSourceText.trim() ? `Boshqa: ${customSourceText.trim()}` : 'Boshqa')
      : selectedSource;

    // Note: registeredAt is NEVER updated to preserve immutability
    const { registeredAt, ...updatable } = formData;
    onUpdateStudent(student.id, {
      ...updatable,
      source: finalSource
    });
    setIsEditing(false);
  };

  const handleStatusChange = (newStatus: StudentStatus) => {
    if (readOnly) return;
    if (student.targetLeadId && student.targetStatusState === 'pending_admin') {
      alert("Xatolik: Admin Target bo‘limida «O‘qishga qoldi» tugmasini bosmaguncha status belgilash bloklangan!");
      return;
    }
    setFormData(prev => ({ ...prev, status: newStatus }));
    onUpdateStudent(student.id, { 
      status: newStatus,
      ...(student.targetLeadId ? { targetStatusState: 'status_assigned' } : {})
    });
  };

  const handleDelete = () => {
    if (readOnly) return;
    if (window.confirm(`Haqiqatan ham ${student.name} ma'lumotlarini o'chirmoqchimisiz?`)) {
      onDeleteStudent(student.id);
      onClose();
    }
  };

  const regInfo = getStudentRegistrationDateTime(student);
  const displayPhone2 = student.phone2 || student.parentPhone || '';
  const displaySubject = student.subject || student.course || '';

  // Clean phone numbers for tel: links
  const cleanPhone1 = student.phone ? student.phone.replace(/[^0-9+]/g, '') : '';
  const cleanPhone2 = displayPhone2 ? displayPhone2.replace(/[^0-9+]/g, '') : '';

  return (
    <ModalOverlay isOpen={true} onClose={onClose} maxWidth="max-w-xl">
      <div 
        className="bg-white border border-slate-200 text-slate-900 rounded-2xl shadow-xl w-full overflow-hidden flex flex-col max-h-[90vh] animate-slide-up my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 font-bold text-lg shadow-2xs">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">{student.name}</h3>
                <span className="meta px-2 py-0.5 rounded bg-slate-200/80 border border-slate-300 text-slate-700 font-mono">
                  {student.id}
                </span>
                {student.targetLeadId && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-white flex items-center gap-1 shadow-2xs">
                    <Instagram className="w-2.5 h-2.5" /> INSTAGRAM
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">O'quvchi haqida batafsil ma'lumot kartochkasi</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200/60 text-slate-500 hover:text-slate-900 rounded-lg transition cursor-pointer"
            id="btn-close-student-detail-modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 bg-white">
          
          {/* Status selector banner */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
            <div>
              <span className="meta text-slate-500 block mb-1">Hozirgi Status:</span>
              {student.targetLeadId && student.targetStatusState === 'pending_admin' && student.status !== '🔴 Rad etdi' ? (
                <div className="flex items-center gap-1.5 text-pink-700 font-black text-sm">
                  <Instagram className="w-4 h-4 text-pink-600" />
                  <span>INSTAGRAM</span>
                  <span className="text-xs font-semibold text-slate-500">(Admin tasdiqlashi kutilmoqda)</span>
                </div>
              ) : (
                <span className={`text-sm font-extrabold ${student.status === '🔴 Rad etdi' ? 'text-rose-600' : 'text-blue-600'}`}>
                  {student.status}
                </span>
              )}
            </div>

            {student.targetLeadId && student.targetStatusState === 'pending_admin' && student.status !== '🔴 Rad etdi' ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-50 border border-pink-200 text-pink-800 rounded-lg text-xs font-bold shadow-2xs">
                <Lock className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                <span>Status bloklangan: Admin Target bo‘limida «O‘qishga qoldi» tugmasini bosishi kerak</span>
              </div>
            ) : !readOnly ? (
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600 font-semibold">O'zgartirish:</label>
                <select
                  value={student.status}
                  onChange={(e) => handleStatusChange(e.target.value as StudentStatus)}
                  className="bg-white border border-slate-300 text-slate-900 text-xs font-bold rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
                  id="modal-select-student-status"
                >
                  {STATUS_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-lg">
                Faqat ko‘rish (Statistika kuzatuvchisi)
              </span>
            )}
          </div>

          {isEditing ? (
            /* Editing Form */
            <div className="space-y-4">
              {/* Immutable Registration Indicator */}
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-blue-900">
                  <Lock className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    <strong>REGISTRATSIYA (Avtomatik):</strong> {regInfo.display}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                  O'zgarmas yozuv
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block meta mb-1 text-slate-600">Ism-Familiya *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">Yosh</label>
                  <input
                    type="number"
                    value={formData.age}
                    onChange={(e) => setFormData(prev => ({ ...prev, age: parseInt(e.target.value, 10) || 16 }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">
                    Telefon 1 <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">
                    Telefon 2 <span className="text-rose-500 font-bold">* (Majburiy)</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+998 (90) 111-22-33"
                    value={formData.phone2}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone2: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">Fan / Kurs</label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">Ustoz</label>
                  <input
                    type="text"
                    value={formData.teacher}
                    onChange={(e) => setFormData(prev => ({ ...prev, teacher: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">Guruh</label>
                  <input
                    type="text"
                    value={formData.group}
                    onChange={(e) => setFormData(prev => ({ ...prev, group: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block meta mb-1 text-slate-600">Kelish kuni *</label>
                  <input
                    type="date"
                    value={formData.regDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, regDate: e.target.value }))}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Kursga qanday keldi field */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <label className="block meta text-slate-700 font-bold flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-blue-600" /> Kursga qanday keldi?
                </label>
                <select
                  value={selectedSource}
                  onChange={(e) => {
                    setSelectedSource(e.target.value);
                    if (e.target.value !== 'Boshqa...') {
                      setCustomSourceText('');
                    }
                  }}
                  className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500 font-semibold cursor-pointer"
                >
                  {LEAD_SOURCES.map(ls => (
                    <option key={ls} value={ls}>{ls}</option>
                  ))}
                </select>

                {selectedSource === 'Boshqa...' && (
                  <div>
                    <label className="block text-[11px] font-bold text-blue-700 mb-1">Qanday kelganini yozing *</label>
                    <input
                      type="text"
                      placeholder="Masalan: Tashqi reklama, Banner orqali kelgan"
                      value={customSourceText}
                      onChange={(e) => setCustomSourceText(e.target.value)}
                      className="w-full text-xs bg-white border border-blue-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block meta mb-1 text-slate-600">Qo‘ng‘iroq natijasi</label>
                <select
                  value={formData.callStatus || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, callStatus: e.target.value as CallStatus }))}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                >
                  <option value="">— Qo‘ng‘iroq holatini tanlang —</option>
                  {CALL_STATUS_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block meta mb-1 text-slate-600">Qo‘ng‘iroq kommentariyasi</label>
                <input
                  type="text"
                  placeholder="Masalan: Bugun soat 18:00 da keladi"
                  value={formData.callComment || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, callComment: e.target.value }))}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block meta mb-1 text-slate-600">Sharh / Izoh</label>
                <textarea
                  rows={3}
                  value={formData.comment || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, comment: e.target.value }))}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-3 text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Saqlash
                </button>
              </div>
            </div>
          ) : (
            /* Detailed View Grid */
            <div className="space-y-5">
              
              {/* Main Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {/* QO‘NG‘IROQ NATIJASI VA KOMMENTARIYASI */}
                <div className={`p-3.5 rounded-xl border col-span-1 sm:col-span-2 ${
                  student.callStatus === '🟢 Keladi'
                    ? 'bg-emerald-50/80 border-emerald-200'
                    : student.callStatus === '🔴 Ko‘tarmadi'
                    ? 'bg-rose-50/80 border-rose-200'
                    : student.callStatus === '🟡 Ochiq chiqdi'
                    ? 'bg-amber-50/80 border-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="meta flex items-center gap-1.5 font-bold text-slate-700">
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-600" /> QO‘NG‘IROQ NATIJASI
                    </span>
                    {student.callStatus ? (
                      <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        student.callStatus === '🟢 Keladi'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : student.callStatus === '🔴 Ko‘tarmadi'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}>
                        {student.callStatus}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">Qo‘ng‘iroq qilinmagan</span>
                    )}
                  </div>
                  {student.callComment ? (
                    <div className="mt-1.5 p-2 bg-white/90 rounded-lg border border-slate-200/80 text-xs text-slate-800 flex items-start gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-slate-600">Kommentariya: </strong>
                        {student.callComment}
                      </span>
                    </div>
                  ) : null}
                </div>
                
                {/* 1. REGISTRATSIYA (Avtomatik olingan sana va vaqt) */}
                <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-blue-700 font-bold">
                    <Clock className="w-3.5 h-3.5 text-blue-600" /> REGISTRATSIYA (Sana va vaqt)
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-sm font-extrabold font-mono text-slate-900">{regInfo.date}</span>
                    <span className="text-xs font-extrabold font-mono text-blue-600">{regInfo.time}</span>
                  </div>
                  <span className="text-[10px] text-blue-600 mt-1 block flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> Avtomatik qayd etilgan, o'zgarmas
                  </span>
                </div>

                {/* 2. QANDAY KELDI */}
                <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-indigo-700 font-bold">
                    <Share2 className="w-3.5 h-3.5 text-indigo-600" /> QANDAY KELDI
                  </span>
                  <p className="text-sm font-bold text-indigo-900 mt-0.5">
                    {student.source || 'Ko‘rsatilmagan'}
                  </p>
                  <span className="text-[10px] text-indigo-500 mt-1 block">Murojaat manbasi</span>
                </div>

                {/* 3. KELISH KUNI */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" /> Kelish kuni
                  </span>
                  <p className="text-sm font-semibold text-slate-900 font-mono">
                    {formatKelishKuni(student.regDate)}
                  </p>
                </div>

                {/* 4. Yosh */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <User className="w-3.5 h-3.5 text-blue-600" /> Yosh
                  </span>
                  <p className="text-sm font-semibold text-slate-900">{student.age ? `${student.age} yosh` : '—'}</p>
                </div>

                {/* Telefon 1 */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" /> Asosiy Telefon
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 font-mono">{student.phone || '—'}</span>
                    {cleanPhone1 && (
                      <a
                        href={`tel:${cleanPhone1}`}
                        className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-xs font-semibold flex items-center gap-1 hover:bg-emerald-100 transition shadow-2xs"
                      >
                        <Phone className="w-3 h-3" /> Qo'ng'iroq
                      </a>
                    )}
                  </div>
                </div>

                {/* Telefon 2 */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <Phone className="w-3.5 h-3.5 text-purple-600" /> Qo'shimcha Telefon (Ota-ona)
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 font-mono">{displayPhone2 || '—'}</span>
                    {cleanPhone2 && (
                      <a
                        href={`tel:${cleanPhone2}`}
                        className="px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded text-xs font-semibold flex items-center gap-1 hover:bg-purple-100 transition shadow-2xs"
                      >
                        <Phone className="w-3 h-3" /> Qo'ng'iroq
                      </a>
                    )}
                  </div>
                </div>

                {/* Fan */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" /> Tanlangan Fan
                  </span>
                  <p className="text-sm font-bold text-blue-700">{displaySubject || '—'}</p>
                </div>

                {/* Ustoz */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-600" /> Ustoz
                  </span>
                  <p className="text-sm font-semibold text-slate-900">{student.teacher || '—'}</p>
                </div>

                {/* Guruh */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <UserCheck className="w-3.5 h-3.5 text-teal-600" /> Guruh
                  </span>
                  <p className="text-sm font-semibold text-slate-900 font-mono">{student.group || '—'}</p>
                </div>

                {/* ID Reference */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="meta flex items-center gap-1.5 mb-1 text-slate-500">
                    <Tag className="w-3.5 h-3.5 text-slate-400" /> Tizimdagi ID
                  </span>
                  <p className="text-sm font-bold text-blue-600 font-mono">{student.id}</p>
                </div>

              </div>

              {/* Sharh / Izoh Block */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="meta flex items-center gap-1.5 mb-2 text-slate-500">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600" /> Sharh va Izohlar
                </span>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">
                  {student.comment && student.comment.trim() ? student.comment : "Ushbu o'quvchi bo'yicha qo'shimcha izoh kiritilmagan."}
                </p>
              </div>

            </div>
          )}

        </div>

        {/* Footer actions */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          {!readOnly ? (
            <button
              onClick={handleDelete}
              className="px-3.5 py-2 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              id="btn-modal-delete-student"
            >
              <Trash2 className="w-4 h-4" /> O'chirish
            </button>
          ) : (
            <div className="text-xs text-slate-500 font-medium italic">
              O‘zgartirish huquqi mavjud emas
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isEditing && !readOnly ? (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition shadow-xs cursor-pointer"
                id="btn-modal-edit-student"
              >
                <Edit3 className="w-4 h-4" /> Tahrirlash
              </button>
            ) : null}
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>

      </div>
    </ModalOverlay>
  );
}
