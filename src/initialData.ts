import { Student, StudentStatus } from './types';

export const INITIAL_STUDENTS: Student[] = [
  {
    id: "STD-1001",
    name: "Asadbek Karimov",
    age: 16,
    phone: "+998 (93) 123-45-67",
    phone2: "+998 (90) 321-65-43",
    subject: "Ingliz tili (IELTS)",
    teacher: "Mr. Jasurbek",
    group: "IELTS-24",
    regDate: "2026-06-01",
    status: "🟢 O‘qishga qoldi",
    comment: "IELTS 7.5 guruhida o'qimoqda."
  },
  {
    id: "STD-1002",
    name: "Zuhra Alimova",
    age: 18,
    phone: "+998 (94) 876-54-32",
    phone2: "+998 (99) 555-11-22",
    subject: "Matematika",
    teacher: "Ustoz Azamat",
    group: "MAT-08",
    regDate: "2026-06-03",
    status: "🟠 Sinov darsiga keldi",
    comment: "Prezident maktabi guruhida sinovda."
  },
  {
    id: "STD-1003",
    name: "Dilshod Tojiyev",
    age: 17,
    phone: "+998 (90) 998-88-77",
    phone2: "+998 (93) 222-33-44",
    subject: "IT & Dasturlash",
    teacher: "Nodirbek Dasturchi",
    group: "FE-12",
    regDate: "2026-06-04",
    status: "🟡 Yangi murojaat",
    comment: "Frontend kursi bo'yicha murojaat qilgan."
  },
  {
    id: "STD-1004",
    name: "Malika Rahimova",
    age: 15,
    phone: "+998 (97) 444-55-66",
    phone2: "+998 (95) 777-88-99",
    subject: "Mental Arifmetika",
    teacher: "Gulnora Xonim",
    group: "MA-03",
    regDate: "2026-06-05",
    status: "⚪️ Keyinroq keladi",
    comment: "Keyingi oy darslarga qo'shilmoqchi."
  },
  {
    id: "STD-1005",
    name: "Jasur Olimov",
    age: 20,
    phone: "+998 (99) 111-22-33",
    phone2: "+998 (90) 444-55-55",
    subject: "Python Backend",
    teacher: "Nodirbek Dasturchi",
    group: "PY-05",
    regDate: "2026-06-06",
    status: "🔴 Rad etdi",
    comment: "Vaqti to'g'ri kelmadi."
  }
];

export const SUBJECTS = [
  "Ingliz tili (IELTS)",
  "General English",
  "Matematika",
  "Fizika",
  "IT & Dasturlash",
  "Python Backend",
  "Kimyo / Biologiya",
  "Mental Arifmetika",
  "Onyan Tillar (Rus/Koreys)"
];

export const TEACHERS = [
  "Mr. Jasurbek",
  "Ustoz Azamat",
  "Nodirbek Dasturchi",
  "Gulnora Xonim",
  "Shohrux Muallim",
  "Feruza Ustoz"
];

export const INITIAL_REMINDERS = [
  {
    id: "REM-101",
    title: "Dilshod Tojiyev bilan bog'lanib sinov darsi vaqtini belgilash",
    studentName: "Dilshod Tojiyev",
    dueDate: new Date().toISOString().split('T')[0],
    priority: "yuqori" as const,
    completed: false,
    createdAt: new Date().toISOString().split('T')[0]
  },
  {
    id: "REM-102",
    title: "Zuhra Alimova ota-onasi bilan dars jadvalini va sinov natijasini muhokama qilish",
    studentName: "Zuhra Alimova",
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    priority: "orta" as const,
    completed: false,
    createdAt: new Date().toISOString().split('T')[0]
  },
  {
    id: "REM-103",
    title: "Malika Rahimova bilan keyingi oy boshida qayta bog'lanish",
    studentName: "Malika Rahimova",
    dueDate: "2026-08-01",
    priority: "past" as const,
    completed: false,
    createdAt: new Date().toISOString().split('T')[0]
  }
];
