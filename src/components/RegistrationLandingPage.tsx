import React, { useState, useEffect } from 'react';
import { RegistrationLink, TargetologLead } from '../types';
import { 
  BookOpen, CheckCircle2, Phone, User, Sparkles, Building2, 
  ArrowRight, ShieldCheck, Clock, AlertCircle, Award
} from 'lucide-react';
import defaultPromoBanner from '../assets/images/magistr_promo_banner_1790488526595.webp';
import defaultIeltsBanner from '../assets/images/magistr_ielts_banner_1790488540012.webp';

interface RegistrationLandingPageProps {
  link: RegistrationLink;
  onRegisterLead: (leadData: Omit<TargetologLead, 'id' | 'createdAt' | 'status' | 'date'>) => Promise<{ success: boolean; isDuplicate?: boolean; message?: string }>;
  isSyncing?: boolean;
}

export default function RegistrationLandingPage({
  link,
  onRegisterLead,
  isSyncing = false
}: RegistrationLandingPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicateNotice, setDuplicateNotice] = useState(false);

  // Determine banner image
  const bannerImage = link.bannerUrl 
    ? link.bannerUrl 
    : (link.course.toLowerCase().includes('ielts') ? defaultIeltsBanner : defaultPromoBanner);

  // Phone number formatter: +998 (XX) XXX-XX-XX
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value;
    
    // Always start with +998
    if (!input.startsWith('+998')) {
      input = '+998 ';
    }

    // Extract digits only after 998
    const digits = input.replace(/\D/g, '').substring(3); // remove initial 998
    
    let formatted = '+998';
    if (digits.length > 0) {
      formatted += ' ' + digits.substring(0, 2);
    }
    if (digits.length >= 3) {
      formatted += ' ' + digits.substring(2, 5);
    }
    if (digits.length >= 6) {
      formatted += ' ' + digits.substring(5, 7);
    }
    if (digits.length >= 8) {
      formatted += ' ' + digits.substring(7, 9);
    }

    setPhone(formatted);
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    if (!cleanName || cleanName.length < 2) {
      setErrorMsg("Iltimos, ismingizni to'liq kiriting");
      return;
    }

    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length < 12) {
      setErrorMsg("Iltimos, telefon raqamingizni to'liq kiriting (+998 XX XXX XX XX)");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onRegisterLead({
        name: cleanName,
        phone: phone.trim(),
        subject: link.course,
        branchId: link.branchId,
        branchName: link.branchName,
        source: 'Target reklama',
        linkId: link.id,
        linkSlug: link.slug,
        linkTitle: link.title,
        targetologistId: link.targetologistId,
        targetologistName: link.targetologistName,
        targetologistUsername: link.targetologistUsername,
        comment: `[Meta Ads: "${link.title}"] orqali ro'yxatdan o'tdi`
      });

      if (res.success) {
        if (res.isDuplicate) {
          setDuplicateNotice(true);
        }
        setIsSuccess(true);
      } else {
        setErrorMsg(res.message || "Ro'yxatdan o'tishda xatolik yuz berdi. Qayta urinib ko'ring.");
      }
    } catch (err: any) {
      setErrorMsg("Aloqa xatosi. Iltimos qaytadan urinib ko'ring.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A1128] text-slate-900 font-sans flex flex-col items-center justify-start p-0 md:p-6 selection:bg-[#F59E0B] selection:text-[#0A1128]">
      
      {/* Mobile-first Container: max-w-md on mobile, cleanly centered */}
      <div className="w-full max-w-md bg-white md:rounded-3xl shadow-2xl overflow-hidden flex flex-col min-h-screen md:min-h-fit border border-slate-100">
        
        {/* MAGISTR Header Bar */}
        <header className="bg-[#0A1128] px-5 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-[#1E3A8A] border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-md">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-base font-black tracking-wider text-white">MAGISTR</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
              </div>
              <p className="text-[10px] text-amber-300/90 font-bold uppercase tracking-widest -mt-0.5">Ta'lim Markazi</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isSyncing && (
              <span className="inline-flex items-center gap-1 text-[10px] text-amber-300/80 bg-amber-400/10 px-2 py-0.5 rounded-full font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                <span>yangilanmoqda...</span>
              </span>
            )}
            <div className="flex items-center gap-1 bg-white/10 text-white/90 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-xs">
              <Building2 className="w-3.5 h-3.5 text-amber-300" />
              <span>{link.branchName}</span>
            </div>
          </div>
        </header>

        {/* Promo Banner Image Container */}
        <div className="relative w-full aspect-16/9 bg-slate-900 overflow-hidden shadow-inner">
          <img 
            src={bannerImage} 
            alt={link.title}
            className="w-full h-full object-cover object-center select-none"
            loading="eager"
            // @ts-ignore
            fetchPriority="high"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
          
          {/* Badge over image */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0A1128]/90 text-amber-300 font-extrabold text-xs backdrop-blur-md border border-amber-400/30 shadow-lg">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>{link.course} kursi</span>
            </span>

            <span className="text-[11px] font-bold text-white/90 bg-black/50 px-2 py-0.5 rounded-md backdrop-blur-xs">
              Qabul ochiq
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-5 md:p-6 flex flex-col justify-between">
          
          {isSuccess ? (
            /* Success Screen after registration */
            <div className="py-8 px-2 flex flex-col items-center text-center space-y-4 animate-fade-in my-auto">
              <div className="w-16 h-16 rounded-full bg-emerald-100 border-2 border-emerald-500/30 text-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-black text-slate-900">
                  {duplicateNotice ? "Arizangiz mavjud!" : "Arizangiz qabul qilindi!"}
                </h3>
                <p className="text-sm font-semibold text-slate-600 max-w-xs mx-auto leading-relaxed">
                  {duplicateNotice 
                    ? "Ushbu telefon raqami orqali ariza allaqachon ro'yxatga olingan. Tez orada mutaxassisimiz siz bilan bog'lanadi."
                    : "Ma'lumotlaringiz muvaffaqiyatli qabul qilindi. Tez orada o'quv bo'limi mutaxassisi siz bilan bog'lanadi."}
                </p>
              </div>

              {/* Summary ticket */}
              <div className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-2.5 mt-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500 font-bold">O'quvchi:</span>
                  <span className="font-extrabold text-slate-900">{name}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500 font-bold">Telefon:</span>
                  <span className="font-mono font-bold text-slate-900">{phone}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500 font-bold">Kurs:</span>
                  <span className="font-extrabold text-[#0A1128] bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                    {link.course}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">Filial:</span>
                  <span className="font-bold text-slate-800">{link.branchName}</span>
                </div>
              </div>

              <div className="pt-4 w-full">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="font-medium">Ish vaqti: 08:30 dan 20:00 gacha</span>
                </div>
              </div>
            </div>
          ) : (
            /* Registration Form */
            <div className="space-y-5">
              
              {/* Title & Subtitle */}
              <div className="text-left space-y-1">
                <h1 className="text-2xl font-black text-[#0A1128] tracking-tight">
                  Ro‘yxatdan o‘tish
                </h1>
                <p className="text-xs md:text-sm text-slate-500 font-medium">
                  Ma’lumotlaringizni qoldiring, tez orada siz bilan bog‘lanamiz.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                
                {/* Field 1: Ismingiz */}
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-black text-slate-700 tracking-wide uppercase flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#1E3A8A]" />
                    Ismingiz <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Ismingiz"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#1E3A8A] focus:bg-white rounded-2xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:ring-3 focus:ring-blue-500/20 transition placeholder:text-slate-400"
                      autoFocus
                    />
                  </div>
                </div>

                {/* Field 2: Telefon raqamingiz (+998 XX XXX XX XX) */}
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-black text-slate-700 tracking-wide uppercase flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#1E3A8A]" />
                    Telefon raqamingiz <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={handlePhoneChange}
                      placeholder="Telefon raqamingiz"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#1E3A8A] focus:bg-white rounded-2xl text-base font-bold font-mono text-slate-900 tracking-wide focus:outline-hidden focus:ring-3 focus:ring-blue-500/20 transition placeholder:text-slate-400"
                    />
                  </div>
                </div>

                {/* Error message if any */}
                {errorMsg && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center gap-2 animate-shake">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* CTA Button in MAGISTR colors */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 px-6 bg-gradient-to-r from-[#0A1128] via-[#1E3A8A] to-[#0A1128] hover:from-[#1E3A8A] hover:to-[#0A1128] active:scale-[0.98] text-white font-black text-base rounded-2xl transition shadow-xl shadow-blue-900/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 relative overflow-hidden group"
                  >
                    {/* Golden shine accent line */}
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-80" />

                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        <span>Yuborilmoqda...</span>
                      </span>
                    ) : (
                      <>
                        <span className="text-amber-300 font-extrabold tracking-wide">Ro‘yxatdan o‘tish</span>
                        <ArrowRight className="w-5 h-5 text-amber-300 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </button>
                </div>

                {/* Privacy and Trust note */}
                <div className="pt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Ma'lumotlaringiz maxfiyligi to'liq kafolatlanadi</span>
                </div>
              </form>
            </div>
          )}

          {/* Footer branding */}
          <footer className="pt-6 pb-2 text-center border-t border-slate-100 mt-6">
            <p className="text-[11px] font-bold text-slate-400">
              © {new Date().getFullYear()} MAGISTR Ta'lim Markazi. Barcha huquqlar himoyalangan.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
