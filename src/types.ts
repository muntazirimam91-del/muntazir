export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface AppUser {
  id: number;
  uid: string;
  username?: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
  linkedEntityId?: number | null;
  hasPassword?: boolean;
}

export interface GalleryPhotoItem {
  id: number;
  title: string;
  caption: string;
  category: string;
  imageData: string;
  uploadedBy: string;
  createdAt: string;
}

export interface SiteSettings {
  id: number;
  schoolName: string;
  tagline: string;
  establishedYear: string;
  affiliation: string;
  aboutTitle: string;
  aboutBody: string;
  principalName: string;
  principalTitle: string;
  principalMessage: string;
  address: string;
  phone: string;
  email: string;
  officeHours: string;
  academicYear: string;
  upiId: string;
  whatsappEnabled: boolean;
}

export interface ClassItem {
  id: number;
  name: string;
  gradeLevel: number;
  section: string;
  academicYear: string;
  monthlyFee: number;
  annualFee: number;
  roomNumber: string;
}

export interface SubjectItem {
  id: number;
  name: string;
  code: string;
  classId: number;
  className?: string;
  maxMarks: number;
  passingMarks: number;
}

export interface TeacherItem {
  id: number;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  qualification: string;
  specialization: string;
  assignedClassId: number | null;
  assignedClassName?: string | null;
  joiningDate: string;
  status: string;
}

export interface ParentItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  occupation: string;
  address: string;
}

export interface StudentItem {
  id: number;
  rollNumber: string;
  admissionNumber: string;
  name: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: string;
  classId: number | null;
  className?: string | null;
  parentId: number | null;
  parentName?: string | null;
  parentPhone?: string | null;
  email: string;
  phone: string;
  address: string;
  photoUrl: string;
  status: string;
}

export interface AdmissionItem {
  id: number;
  applicationNumber: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  applyingClass: string;
  mobile: string;
  email: string;
  address: string;
  photoData: string;
  documentsSummary: string;
  status: 'pending' | 'approved' | 'rejected';
  adminRemarks: string;
  whatsappSent: boolean;
  createdAt: string;
}

export interface FeeRecordItem {
  id: number;
  studentId: number;
  studentName?: string;
  rollNumber?: string;
  className?: string;
  parentName?: string;
  parentPhone?: string;
  title: string;
  feeType: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: 'paid' | 'pending' | 'partial' | 'overdue';
  paymentMethod: string;
  transactionId: string;
  receiptNumber: string;
  paidAt: string | null;
  reminderSentAt: string | null;
  createdAt: string;
}

export interface AttendanceRecord {
  id: number;
  studentId: number;
  studentName?: string;
  rollNumber?: string;
  classId: number;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  markedBy: string;
  remarks: string;
  parentNotified: boolean;
  notifiedAt: string | null;
}

export interface ExamItem {
  id: number;
  name: string;
  term: string;
  academicYear: string;
  classId: number;
  className?: string;
  startDate: string;
  endDate: string;
  published: boolean;
}

export interface SubjectResultRow {
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  marksObtained: number;
  maxMarks: number;
  passingMarks: number;
  grade: string;
  remarks: string;
}

export interface ReportCardData {
  student: StudentItem & { className: string };
  exam: ExamItem;
  subjects: SubjectResultRow[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  passed: boolean;
  attendanceSummary: {
    presentDays: number;
    totalDays: number;
    percentage: number;
  };
}

export interface NoticeItem {
  id: number;
  title: string;
  content: string;
  category: 'notice' | 'holiday' | 'event' | 'exam';
  eventDate: string;
  isHoliday: boolean;
  targetAudience: string;
  published: boolean;
  whatsappNotified: boolean;
  createdBy: string;
  createdAt: string;
}

export interface NotificationLogItem {
  id: number;
  channel: string;
  recipientName: string;
  recipientPhone: string;
  category: string;
  message: string;
  deliveryStatus: string;
  createdAt: string;
}
