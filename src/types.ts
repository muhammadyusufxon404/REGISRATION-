export type StudentStatus = 
  | '🟡 Yangi murojaat'
  | '🟠 Sinov darsiga keldi'
  | '🟢 O‘qishga qoldi'
  | '🔴 Rad etdi'
  | '⚪️ Keyinroq keladi';

export const STATUS_OPTIONS: StudentStatus[] = [
  '🟡 Yangi murojaat',
  '🟠 Sinov darsiga keldi',
  '🟢 O‘qishga qoldi',
  '🔴 Rad etdi',
  '⚪️ Keyinroq keladi'
];

export interface Student {
  id: string;          // ID: STD-1001
  name: string;        // Ism-familya
  age: number;         // Yosh
  phone: string;       // Telefon 1
  phone2: string;      // Telefon 2
  subject: string;     // Fan
  teacher: string;     // Ustoz
  group: string;       // Guruh
  regDate: string;     // Kelish kuni (YYYY-MM-DD)
  status: StudentStatus; // Status (tanlash orqali)
  comment?: string;    // Sharh / Izoh

  // Backward-compatibility properties
  parentPhone?: string;
  course?: string;
}

export interface Reminder {
  id: string;
  title: string;
  studentName?: string;
  dueDate: string;
  priority: 'yuqori' | 'orta' | 'past';
  completed: boolean;
  createdAt: string;
}
