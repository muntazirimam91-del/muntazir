import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  ClipboardList,
  CreditCard,
  Download,
  FileCheck,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Save,
  Send,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AdmissionItem,
  AppUser,
  ClassItem,
  ExamItem,
  FeeRecordItem,
  GalleryPhotoItem,
  NoticeItem,
  NotificationLogItem,
  ParentItem,
  SiteSettings,
  StudentItem,
  SubjectItem,
  TeacherItem,
  UserRole,
} from '../../types';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { downloadFeeReceiptPdf } from '../../lib/pdf';
import { MediaImage } from '../MediaImage';
import { PaymentModal } from '../PaymentModal';

type AdminTab =
  | 'overview'
  | 'admissions'
  | 'results'
  | 'gallery'
  | 'notices'
  | 'students'
  | 'teachers'
  | 'parents'
  | 'classes'
  | 'exams'
  | 'fees'
  | 'website'
  | 'users';

interface AdminOverviewData {
  metrics: {
    totalStudents: number;
    totalTeachers: number;
    totalAdmissions: number;
    pendingAdmissions: number;
    feeCollection: number;
    pendingFees: number;
    todayAttendance: {
      present: number;
      absent: number;
      marked: number;
      rate: number;
    };
  };
  recentAdmissions: AdmissionItem[];
  recentLogs: NotificationLogItem[];
}

interface PasswordTarget {
  role: UserRole;
  linkedEntityId: number | null;
  username: string;
  email: string;
  name: string;
  phone: string;
}

interface AdminDashboardProps {
  settings: SiteSettings;
  onSettingsUpdated: (updated: SiteSettings) => void;
}

export function AdminDashboard({ settings, onSettingsUpdated }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [parents, setParents] = useState<ParentItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionItem[]>([]);
  const [fees, setFees] = useState<FeeRecordItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [gallery, setGallery] = useState<GalleryPhotoItem[]>([]);
  const [usersList, setUsersList] = useState<AppUser[]>([]);
  const [payingFee, setPayingFee] = useState<FeeRecordItem | null>(null);

  // Set/Reset Password Modal
  const [passwordTarget, setPasswordTarget] = useState<PasswordTarget | null>(null);
  const [passwordDraft, setPasswordDraft] = useState('');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [feeFilter, setFeeFilter] = useState<'all' | 'paid' | 'pending' | 'overdue'>('all');
  const [admissionRemarks, setAdmissionRemarks] = useState<Record<number, string>>({});

  // Results Upload State (Admin direct upload)
  const [resClassId, setResClassId] = useState<number>(0);
  const [resExamId, setResExamId] = useState<number>(0);
  const [resSubjectId, setResSubjectId] = useState<number>(0);
  const [resMarksMap, setResMarksMap] = useState<Record<number, number>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  // Gallery Upload State
  const [galleryForm, setGalleryForm] = useState({
    title: '',
    caption: '',
    category: 'Campus' as 'Campus' | 'Events' | 'Sports' | 'Academics',
    imageData: '',
    fileName: '',
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Forms
  const [newStudent, setNewStudent] = useState({
    rollNumber: '',
    name: '',
    fatherName: '',
    motherName: '',
    dob: '2012-05-15',
    gender: 'Male',
    classId: '',
    parentId: '',
    email: '',
    phone: '',
    address: '',
    portalPassword: '',
  });

  const [newTeacher, setNewTeacher] = useState({
    employeeId: '',
    name: '',
    email: '',
    phone: '',
    qualification: 'M.Sc., B.Ed.',
    specialization: 'Mathematics',
    assignedClassId: '',
    portalPassword: '',
  });

  const [newParent, setNewParent] = useState({
    name: '',
    email: '',
    phone: '',
    whatsappNumber: '',
    occupation: '',
    address: '',
    portalPassword: '',
  });

  const [newClass, setNewClass] = useState({
    name: '',
    gradeLevel: '7',
    section: 'A',
    monthlyFee: '4200',
    annualFee: '48000',
    roomNumber: 'A-105',
  });

  const [newSubject, setNewSubject] = useState({
    name: '',
    code: '',
    classId: '',
    maxMarks: '100',
    passingMarks: '35',
  });

  const [newExam, setNewExam] = useState({
    name: 'Final Examination 2027',
    term: 'Term 2',
    academicYear: settings.academicYear,
    classId: '',
    startDate: '2027-02-15',
    endDate: '2027-02-26',
  });

  const [newFee, setNewFee] = useState({
    scope: 'class' as 'class' | 'student',
    classId: '',
    studentId: '',
    title: 'Monthly Tuition Fee — January 2027',
    feeType: 'monthly' as 'monthly' | 'quarterly' | 'annual' | 'exam' | 'transport',
    amount: '4800',
    dueDate: '2027-01-15',
  });

  const [newNotice, setNewNotice] = useState({
    title: '',
    content: '',
    category: 'notice' as 'notice' | 'holiday' | 'event' | 'exam',
    eventDate: new Date().toISOString().slice(0, 10),
    targetAudience: 'all' as 'all' | 'parents' | 'teachers' | 'students',
    notifyParentsWhatsapp: true,
  });

  const [siteForm, setSiteForm] = useState<SiteSettings>(settings);

  useEffect(() => {
    setSiteForm(settings);
  }, [settings]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, st, tc, pr, cl, sb, ex, ad, fe, nt, gl, us] = await Promise.all([
        apiFetch<AdminOverviewData>('/api/admin/overview', { requireAuth: true }),
        apiFetch<{ students: StudentItem[] }>('/api/admin/students', { requireAuth: true }),
        apiFetch<{ teachers: TeacherItem[] }>('/api/admin/teachers', { requireAuth: true }),
        apiFetch<{ parents: ParentItem[] }>('/api/admin/parents', { requireAuth: true }),
        apiFetch<{ classes: ClassItem[] }>('/api/admin/classes', { requireAuth: true }),
        apiFetch<{ subjects: SubjectItem[] }>('/api/admin/subjects', { requireAuth: true }),
        apiFetch<{ exams: ExamItem[] }>('/api/admin/exams', { requireAuth: true }),
        apiFetch<{ admissions: AdmissionItem[] }>('/api/admin/admissions', { requireAuth: true }),
        apiFetch<{ fees: FeeRecordItem[] }>('/api/admin/fees', { requireAuth: true }),
        apiFetch<{ notices: NoticeItem[] }>('/api/admin/notices', { requireAuth: true }),
        apiFetch<{ gallery: GalleryPhotoItem[] }>('/api/admin/gallery', { requireAuth: true }),
        apiFetch<{ users: AppUser[] }>('/api/admin/users', { requireAuth: true }),
      ]);
      setOverview(ov);
      setStudents(st.students);
      setTeachers(tc.teachers);
      setParents(pr.parents);
      setClasses(cl.classes);
      setSubjects(sb.subjects);
      setExams(ex.exams);
      setAdmissions(ad.admissions);
      setFees(fe.fees);
      setNotices(nt.notices);
      setGallery(gl.gallery);
      setUsersList(us.users);

      if (cl.classes.length > 0) {
        const firstId = String(cl.classes[0].id);
        setNewStudent((p) => (p.classId ? p : { ...p, classId: firstId }));
        setNewSubject((p) => (p.classId ? p : { ...p, classId: firstId }));
        setNewExam((p) => (p.classId ? p : { ...p, classId: firstId }));
        setNewFee((p) => (p.classId ? p : { ...p, classId: firstId }));
        setResClassId((prev) => prev || cl.classes[0].id);
      }
      if (st.students.length > 0) {
        setNewFee((p) => (p.studentId ? p : { ...p, studentId: String(st.students[0].id) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Results tab dependent selectors
  const resClassStudents = students.filter((s) => s.classId === resClassId);
  const resClassSubjects = subjects.filter((s) => s.classId === resClassId);
  const resClassExams = exams.filter((e) => e.classId === resClassId);

  useEffect(() => {
    if (resClassExams.length > 0 && !resClassExams.some((e) => e.id === resExamId)) {
      setResExamId(resClassExams[0].id);
    }
    if (resClassSubjects.length > 0 && !resClassSubjects.some((s) => s.id === resSubjectId)) {
      setResSubjectId(resClassSubjects[0].id);
    }
  }, [resClassExams, resClassSubjects, resExamId, resSubjectId]);

  useEffect(() => {
    if (tab !== 'results' || !resExamId || !resSubjectId) return;
    let active = true;
    apiFetch<{ marks: Array<{ studentId: number; subjectId: number; marksObtained: number }> }>(
      `/api/marks?examId=${resExamId}`,
      { requireAuth: true }
    )
      .then((res) => {
        if (!active) return;
        const nextMap: Record<number, number> = {};
        for (const row of res.marks) {
          if (row.subjectId === resSubjectId) {
            nextMap[row.studentId] = row.marksObtained;
          }
        }
        setResMarksMap(nextMap);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, resExamId, resSubjectId]);

  const openPasswordModal = (target: PasswordTarget) => {
    setPasswordTarget(target);
    setUsernameDraft(target.username);
    setPasswordDraft('');
  };

  const handleSaveCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget || !passwordDraft.trim()) return;
    setSavingPassword(true);
    setError(null);
    try {
      await apiFetch('/api/admin/credentials', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          role: passwordTarget.role,
          linkedEntityId: passwordTarget.linkedEntityId,
          username: usernameDraft.trim() || passwordTarget.username,
          email: passwordTarget.email,
          name: passwordTarget.name,
          phone: passwordTarget.phone,
          password: passwordDraft,
        }),
      });
      showToast(
        `Portal login password saved for ${passwordTarget.name} (${passwordTarget.role.toUpperCase()} · ID: ${usernameDraft.trim() || passwordTarget.username}).`
      );
      setPasswordTarget(null);
      setPasswordDraft('');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveResults = async () => {
    if (!resExamId || !resSubjectId || resClassStudents.length === 0) return;
    setSavingMarks(true);
    setError(null);
    try {
      const subObj = resClassSubjects.find((s) => s.id === resSubjectId);
      const maxMarks = subObj?.maxMarks ?? 100;
      const entries = resClassStudents.map((stu) => ({
        studentId: stu.id,
        subjectId: resSubjectId,
        marksObtained: Number(resMarksMap[stu.id] ?? 0),
        maxMarks,
      }));
      const res = await apiFetch<{ saved: number }>('/api/marks/save', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ examId: resExamId, entries }),
      });
      showToast(`Uploaded & published marks for ${res.saved} students. Report cards updated live.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload marks');
    } finally {
      setSavingMarks(false);
    }
  };

  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 900_000) {
      setError('Photo must be under 900 KB for fast website loading.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setGalleryForm((prev) => ({
          ...prev,
          imageData: reader.result as string,
          fileName: file.name,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadGalleryPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryForm.imageData) {
      setError('Please select an image file to upload.');
      return;
    }
    setUploadingPhoto(true);
    setError(null);
    try {
      await apiFetch('/api/admin/gallery', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          title: galleryForm.title,
          caption: galleryForm.caption,
          category: galleryForm.category,
          imageData: galleryForm.imageData,
        }),
      });
      setGalleryForm({
        title: '',
        caption: '',
        category: 'Campus',
        imageData: '',
        fileName: '',
      });
      showToast('Photo uploaded to website gallery.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload gallery photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReviewAdmission = async (id: number, status: 'approved' | 'rejected') => {
    try {
      const customRemarks = admissionRemarks[id]?.trim();
      const res = await apiFetch<{ enrolledStudent?: { rollNumber: string } | null }>(
        `/api/admin/admissions/${id}`,
        {
          method: 'PATCH',
          requireAuth: true,
          body: JSON.stringify({
            status,
            adminRemarks:
              customRemarks ||
              (status === 'approved'
                ? 'Application verified and accepted for enrollment.'
                : 'Seat unavailable for selected session.'),
            enrollStudent: status === 'approved',
          }),
        }
      );
      showToast(
        status === 'approved'
          ? `Admission accepted${res.enrolledStudent ? ` · Enrolled as ${res.enrolledStudent.rollNumber}` : ''} & WhatsApp sent.`
          : 'Admission rejected & applicant notified via WhatsApp.'
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/students', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          ...newStudent,
          classId: newStudent.classId ? Number(newStudent.classId) : null,
          parentId: newStudent.parentId ? Number(newStudent.parentId) : null,
        }),
      });
      setNewStudent({
        rollNumber: '',
        name: '',
        fatherName: '',
        motherName: '',
        dob: '2012-05-15',
        gender: 'Male',
        classId: classes[0] ? String(classes[0].id) : '',
        parentId: '',
        email: '',
        phone: '',
        address: '',
        portalPassword: '',
      });
      showToast('Student added successfully.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add student');
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/teachers', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          ...newTeacher,
          assignedClassId: newTeacher.assignedClassId ? Number(newTeacher.assignedClassId) : null,
        }),
      });
      setNewTeacher({
        employeeId: '',
        name: '',
        email: '',
        phone: '',
        qualification: 'M.Sc., B.Ed.',
        specialization: 'Mathematics',
        assignedClassId: '',
        portalPassword: '',
      });
      showToast('Teacher added successfully.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add teacher');
    }
  };

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/parents', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(newParent),
      });
      setNewParent({
        name: '',
        email: '',
        phone: '',
        whatsappNumber: '',
        occupation: '',
        address: '',
        portalPassword: '',
      });
      showToast('Parent profile created.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add parent');
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/classes', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(newClass),
      });
      setNewClass({
        name: '',
        gradeLevel: '7',
        section: 'A',
        monthlyFee: '4200',
        annualFee: '48000',
        roomNumber: 'A-105',
      });
      showToast('Class added.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add class');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/subjects', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(newSubject),
      });
      setNewSubject((p) => ({ ...p, name: '', code: '' }));
      showToast('Subject created.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add subject');
    }
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/exams', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(newExam),
      });
      showToast('Examination scheduled.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create exam');
    }
  };

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload =
        newFee.scope === 'class'
          ? {
              classId: Number(newFee.classId),
              title: newFee.title,
              feeType: newFee.feeType,
              amount: Number(newFee.amount),
              dueDate: newFee.dueDate,
            }
          : {
              studentId: Number(newFee.studentId),
              title: newFee.title,
              feeType: newFee.feeType,
              amount: Number(newFee.amount),
              dueDate: newFee.dueDate,
            };
      const res = await apiFetch<{ createdCount: number }>('/api/admin/fees', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(payload),
      });
      showToast(`Generated ${res.createdCount} fee invoice(s).`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create fee record');
    }
  };

  const handleSendFeeReminder = async (id: number) => {
    try {
      await apiFetch(`/api/admin/fees/${id}/remind`, { method: 'POST', requireAuth: true });
      showToast('WhatsApp fee due reminder dispatched to parent.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reminder failed');
    }
  };

  const handleBulkReminders = async () => {
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/admin/fees/remind-all', {
        method: 'POST',
        requireAuth: true,
      });
      showToast(`Sent ${res.sentCount} automatic WhatsApp fee due reminder(s).`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk reminder failed');
    }
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ notifiedCount: number }>('/api/admin/notices', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          ...newNotice,
          isHoliday: newNotice.category === 'holiday',
        }),
      });
      setNewNotice({
        title: '',
        content: '',
        category: 'notice',
        eventDate: new Date().toISOString().slice(0, 10),
        targetAudience: 'all',
        notifyParentsWhatsapp: true,
      });
      showToast(
        `Notice published${res.notifiedCount > 0 ? ` · Notified ${res.notifiedCount} parents on WhatsApp` : ''}.`
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish notice');
    }
  };

  const handleSaveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/admin/site-settings', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify(siteForm),
      });
      onSettingsUpdated(res.settings);
      showToast('Website content updated live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update website settings');
    }
  };

  const handleDelete = async (endpoint: string, label: string) => {
    try {
      await apiFetch(endpoint, { method: 'DELETE', requireAuth: true });
      showToast(`${label} removed.`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to remove ${label}`);
    }
  };

  const pendingAdmissionCount = admissions.filter((a) => a.status === 'pending').length;

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'admissions', label: 'Admissions', icon: FileCheck, count: pendingAdmissionCount },
    { id: 'results', label: 'Upload Results', icon: ClipboardList },
    { id: 'notices', label: 'Notices & Holidays', icon: Bell },
    { id: 'gallery', label: 'Photo Gallery', icon: ImageIcon },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'teachers', label: 'Teachers', icon: UserCheck },
    { id: 'parents', label: 'Parents', icon: Users },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
    { id: 'classes', label: 'Classes & Subjects', icon: BookOpen },
    { id: 'exams', label: 'Exams', icon: FileCheck },
    { id: 'website', label: 'Website Content', icon: Globe },
    { id: 'users', label: 'Logins & Passwords', icon: Shield },
  ];

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.rollNumber.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.className || '').toLowerCase().includes(studentSearch.toLowerCase())
  );

  const filteredFees = feeFilter === 'all' ? fees : fees.filter((f) => f.status === feeFilter);

  const hasCredential = (role: UserRole, entityId: number, email?: string) =>
    usersList.some(
      (u) =>
        u.role === role &&
        u.hasPassword &&
        (u.linkedEntityId === entityId || (email && u.email.toLowerCase() === email.toLowerCase()))
    );

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4">
        <p className="text-xs font-semibold text-slate-500 px-3 mb-3">Admin Modules</p>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.count ? (
                  <span className="font-mono text-xs font-bold text-amber-700">{item.count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 bg-slate-50 p-5 sm:p-8 overflow-x-hidden">
        {/* Pending Admission Notification Banner */}
        {pendingAdmissionCount > 0 && tab !== 'admissions' && (
          <div className="mb-5 p-4 bg-blue-50 border border-blue-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-blue-900">
                New Admission Notification · {pendingAdmissionCount} pending application
                {pendingAdmissionCount > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-blue-700 mt-0.5">
                Review submitted online admission forms to accept & enroll or reject applicants.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('admissions')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
            >
              Review Admissions
            </button>
          </div>
        )}

        {toast && (
          <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm font-medium text-emerald-800 flex items-center justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm font-medium text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loading && !overview ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {tab === 'overview' && overview && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-slate-900">
                      School Administration Overview
                    </h1>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Live metrics & quick upload actions for Session {settings.academicYear}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('results')}
                      className="px-3.5 py-2 text-xs font-semibold text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 rounded-lg"
                    >
                      Upload Results
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('notices')}
                      className="px-3.5 py-2 text-xs font-semibold text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 rounded-lg"
                    >
                      Post Notice
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('gallery')}
                      className="px-3.5 py-2 text-xs font-semibold text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 rounded-lg"
                    >
                      Upload Gallery Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      Create Login Passwords
                    </button>
                  </div>
                </div>

                {/* 6 Core KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Total Students</p>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                      {overview.metrics.totalStudents}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Active across {classes.length} classes</p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Total Teachers</p>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                      {overview.metrics.totalTeachers}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Faculty & class mentors</p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Total Admissions</p>
                    <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
                      {overview.metrics.totalAdmissions}
                    </p>
                    <p className="text-xs text-amber-700 font-medium mt-1">
                      {overview.metrics.pendingAdmissions} pending approval
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Fee Collection</p>
                    <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                      {formatCurrency(overview.metrics.feeCollection)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Total verified receipts</p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Pending Fees</p>
                    <p className="font-mono text-2xl font-bold text-red-700 tabular-nums mt-1">
                      {formatCurrency(overview.metrics.pendingFees)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Outstanding student balance</p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">Today’s Attendance</p>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                      {overview.metrics.todayAttendance.rate}%
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {overview.metrics.todayAttendance.present} present ·{' '}
                      {overview.metrics.todayAttendance.absent} absent
                    </p>
                  </div>
                </div>

                {/* Recent Admissions + WhatsApp Dispatch Log */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="font-display font-semibold text-slate-900 text-sm">
                        Admission Notifications & Applications
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('admissions')}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Manage All
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {overview.recentAdmissions.map((adm) => (
                        <div key={adm.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{adm.studentName}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{adm.applicationNumber}</span> ·{' '}
                              {adm.applyingClass} · {adm.mobile}
                            </p>
                          </div>
                          {adm.status === 'pending' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleReviewAdmission(adm.id, 'approved')}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewAdmission(adm.id, 'rejected')}
                                className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`text-xs font-semibold capitalize ${
                                adm.status === 'approved' ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {adm.status}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="font-display font-semibold text-slate-900 text-sm">
                        WhatsApp & SMS Notification Activity
                      </h2>
                      <MessageSquare className="w-4 h-4 text-blue-700" />
                    </div>
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {overview.recentLogs.length === 0 ? (
                        <p className="p-6 text-xs text-slate-500 text-center">
                          No notifications dispatched yet.
                        </p>
                      ) : (
                        overview.recentLogs.map((log) => (
                          <div key={log.id} className="px-5 py-3 text-xs">
                            <div className="flex items-center justify-between text-slate-500 mb-1">
                              <span className="font-semibold text-slate-800">
                                {log.recipientName} ({log.recipientPhone})
                              </span>
                              <span className="capitalize">
                                {log.category.replace('_', ' ')} · {log.deliveryStatus}
                              </span>
                            </div>
                            <p className="text-slate-600 line-clamp-2">{log.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ADMISSIONS MANAGEMENT */}
            {tab === 'admissions' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Online Admission Applications & Notifications
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Accepting an application automatically enrolls the student, creates the parent
                    profile, issues the initial fee invoice, and sends WhatsApp confirmation.
                  </p>
                </div>

                <div className="space-y-4">
                  {admissions.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                      No online admission applications submitted yet.
                    </div>
                  ) : (
                    admissions.map((adm) => {
                      let docs: string[] = [];
                      try {
                        docs = JSON.parse(adm.documentsSummary || '[]');
                      } catch {
                        docs = [];
                      }
                      return (
                        <div
                          key={adm.id}
                          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                        >
                          <div className="flex items-start gap-4">
                            {adm.photoData ? (
                              <img
                                src={adm.photoData}
                                alt={adm.studentName}
                                className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center font-display font-bold text-blue-700 text-lg shrink-0">
                                {adm.studentName.charAt(0)}
                              </div>
                            )}
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                <span className="font-mono font-semibold text-blue-700">
                                  {adm.applicationNumber}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-slate-800">
                                  {adm.applyingClass}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>Submitted {formatDate(adm.createdAt)}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold capitalize ${
                                    adm.status === 'approved'
                                      ? 'text-emerald-700'
                                      : adm.status === 'rejected'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {adm.status}
                                </span>
                              </div>
                              <h3 className="font-display font-bold text-slate-900">
                                {adm.studentName}
                              </h3>
                              <p className="text-xs text-slate-600">
                                Father: {adm.fatherName} · Mother: {adm.motherName} · DOB: {adm.dob}
                              </p>
                              <p className="text-xs text-slate-600">
                                Mobile: <span className="font-mono">{adm.mobile}</span>
                                {adm.email ? ` · ${adm.email}` : ''} · {adm.address}
                              </p>
                              {docs.length > 0 && (
                                <p className="text-xs text-slate-500">
                                  Documents attached: {docs.join(', ')}
                                </p>
                              )}
                            </div>
                          </div>

                          {adm.status === 'pending' ? (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-96 shrink-0">
                              <input
                                type="text"
                                value={admissionRemarks[adm.id] || ''}
                                onChange={(e) =>
                                  setAdmissionRemarks((p) => ({ ...p, [adm.id]: e.target.value }))
                                }
                                placeholder="Optional remarks..."
                                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => handleReviewAdmission(adm.id, 'approved')}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Accept & Enroll
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewAdmission(adm.id, 'rejected')}
                                className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500 lg:text-right">
                              <p className="font-semibold text-slate-700 capitalize">
                                Decision: {adm.status}
                              </p>
                              {adm.adminRemarks && <p className="mt-0.5">{adm.adminRemarks}</p>}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* UPLOAD RESULTS (DIRECTLY FROM ADMIN) */}
            {tab === 'results' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Upload & Publish Examination Results
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Select Class, Exam, and Subject to upload marks. Grades, totals, percentages,
                    and downloadable PDF report cards update immediately.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-5 border-b border-slate-200 flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-wrap gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Class
                        </label>
                        <select
                          value={resClassId}
                          onChange={(e) => setResClassId(Number(e.target.value))}
                          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Examination
                        </label>
                        <select
                          value={resExamId}
                          onChange={(e) => setResExamId(Number(e.target.value))}
                          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {resClassExams.length === 0 ? (
                            <option value={0}>Create an Exam first in Exams tab</option>
                          ) : (
                            resClassExams.map((ex) => (
                              <option key={ex.id} value={ex.id}>
                                {ex.name} ({ex.term})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Subject
                        </label>
                        <select
                          value={resSubjectId}
                          onChange={(e) => setResSubjectId(Number(e.target.value))}
                          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {resClassSubjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.name} (Max {sub.maxMarks})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingMarks || !resExamId || !resSubjectId || resClassStudents.length === 0}
                      onClick={handleSaveResults}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      {savingMarks ? 'Publishing...' : 'Upload & Publish Marks'}
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-5">Roll No.</th>
                          <th className="py-3 px-5">Student Name</th>
                          <th className="py-3 px-5 text-right">Marks Obtained</th>
                          <th className="py-3 px-5 text-center">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {resClassStudents.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500 text-sm">
                              No students enrolled in this class yet.
                            </td>
                          </tr>
                        ) : (
                          resClassStudents.map((stu) => {
                            const score = resMarksMap[stu.id] ?? 0;
                            const max =
                              resClassSubjects.find((s) => s.id === resSubjectId)?.maxMarks ?? 100;
                            const pct = (score / max) * 100;
                            const grade =
                              pct >= 90
                                ? 'A+'
                                : pct >= 80
                                ? 'A'
                                : pct >= 70
                                ? 'B+'
                                : pct >= 60
                                ? 'B'
                                : pct >= 50
                                ? 'C'
                                : pct >= 35
                                ? 'D'
                                : 'F';
                            return (
                              <tr key={stu.id}>
                                <td className="py-3 px-5 font-mono text-xs font-semibold text-blue-700">
                                  {stu.rollNumber}
                                </td>
                                <td className="py-3 px-5 font-medium text-slate-900">{stu.name}</td>
                                <td className="py-3 px-5 text-right">
                                  <input
                                    type="number"
                                    min={0}
                                    max={max}
                                    value={resMarksMap[stu.id] ?? ''}
                                    onChange={(e) =>
                                      setResMarksMap((prev) => ({
                                        ...prev,
                                        [stu.id]: Number(e.target.value),
                                      }))
                                    }
                                    className="w-24 px-3 py-1.5 text-right font-mono text-sm border border-slate-300 rounded-md"
                                  />
                                  <span className="text-xs text-slate-400 ml-1.5">/ {max}</span>
                                </td>
                                <td className="py-3 px-5 text-center font-mono font-bold text-blue-700">
                                  {grade}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* PHOTO GALLERY MANAGEMENT */}
            {tab === 'gallery' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Manage Campus Photo Gallery
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Upload school event, sports, classroom, or campus photos directly to the public
                    website gallery.
                  </p>
                </div>

                <form
                  onSubmit={handleUploadGalleryPhoto}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input
                      required
                      placeholder="Photo Title (e.g. Annual Sports Day 2026)"
                      value={galleryForm.title}
                      onChange={(e) => setGalleryForm((p) => ({ ...p, title: e.target.value }))}
                      className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg md:col-span-2"
                    />
                    <select
                      value={galleryForm.category}
                      onChange={(e) =>
                        setGalleryForm((p) => ({
                          ...p,
                          category: e.target.value as 'Campus' | 'Events' | 'Sports' | 'Academics',
                        }))
                      }
                      className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="Campus">Campus</option>
                      <option value="Events">Events</option>
                      <option value="Sports">Sports</option>
                      <option value="Academics">Academics</option>
                    </select>
                  </div>

                  <input
                    placeholder="Short caption describing the photograph..."
                    value={galleryForm.caption}
                    onChange={(e) => setGalleryForm((p) => ({ ...p, caption: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-600 hover:bg-blue-50/40">
                      {galleryForm.imageData ? (
                        <img
                          src={galleryForm.imageData}
                          alt="Preview"
                          className="w-12 h-9 object-cover rounded border border-slate-200"
                        />
                      ) : (
                        <Upload className="w-5 h-5 text-blue-700" />
                      )}
                      <span className="text-xs font-medium text-slate-700">
                        {galleryForm.fileName || 'Select JPEG / PNG / WebP image (max 900 KB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleGalleryFileChange}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={uploadingPhoto || !galleryForm.imageData}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                    >
                      {uploadingPhoto ? 'Uploading...' : 'Upload to Gallery'}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {gallery.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <MediaImage
                          src={item.imageData}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-blue-700">{item.category}</p>
                          <p className="font-display font-semibold text-sm text-slate-900 mt-0.5">
                            {item.title}
                          </p>
                          {item.caption && (
                            <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                              {item.caption}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(`/api/admin/gallery/${item.id}`, item.title)}
                          className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STUDENTS MANAGEMENT */}
            {tab === 'students' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Manage Students & Student Passwords
                  </h1>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, roll no, class..."
                    className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg w-full sm:w-64 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <form
                  onSubmit={handleAddStudent}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    required
                    placeholder="Roll Number (e.g. CA-1009)"
                    value={newStudent.rollNumber}
                    onChange={(e) => setNewStudent((p) => ({ ...p, rollNumber: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    required
                    placeholder="Student Full Name"
                    value={newStudent.name}
                    onChange={(e) => setNewStudent((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Father's Name"
                    value={newStudent.fatherName}
                    onChange={(e) => setNewStudent((p) => ({ ...p, fatherName: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Mother's Name"
                    value={newStudent.motherName}
                    onChange={(e) => setNewStudent((p) => ({ ...p, motherName: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="date"
                    required
                    value={newStudent.dob}
                    onChange={(e) => setNewStudent((p) => ({ ...p, dob: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <select
                    value={newStudent.classId}
                    onChange={(e) => setNewStudent((p) => ({ ...p, classId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Assign Class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newStudent.parentId}
                    onChange={(e) => setNewStudent((p) => ({ ...p, parentId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Link Parent (Optional)</option>
                    {parents.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.phone})
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    placeholder="Set Student Password (Optional)"
                    value={newStudent.portalPassword}
                    onChange={(e) =>
                      setNewStudent((p) => ({ ...p, portalPassword: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 lg:col-span-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                    Enroll Student
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Roll No.</th>
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Class</th>
                          <th className="py-3 px-4">Portal Login</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStudents.map((s) => {
                          const hasPass = hasCredential('student', s.id, s.email);
                          return (
                            <tr key={s.id}>
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-700">
                                {s.rollNumber}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">{s.name}</p>
                                <p className="text-xs text-slate-500">
                                  F: {s.fatherName} · DOB: {s.dob}
                                </p>
                              </td>
                              <td className="py-3 px-4 text-slate-700">{s.className || '—'}</td>
                              <td className="py-3 px-4 text-xs">
                                <span
                                  className={
                                    hasPass
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-slate-400'
                                  }
                                >
                                  {hasPass ? 'Password Active' : 'No Password Set'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openPasswordModal({
                                        role: 'student',
                                        linkedEntityId: s.id,
                                        username: s.rollNumber,
                                        email:
                                          s.email ||
                                          `${s.rollNumber.toLowerCase()}@student.crestview.edu.in`,
                                        name: s.name,
                                        phone: s.phone || s.parentPhone || '',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    {hasPass ? 'Reset Password' : 'Create Password'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(`/api/admin/students/${s.id}`, s.name)}
                                    className="p-1.5 text-slate-400 hover:text-red-600"
                                    aria-label={`Delete ${s.name}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TEACHERS MANAGEMENT */}
            {tab === 'teachers' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Manage Teachers & Teacher Passwords
                </h1>

                <form
                  onSubmit={handleAddTeacher}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    required
                    placeholder="Employee ID (e.g. TCH-2026-12)"
                    value={newTeacher.employeeId}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, employeeId: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    required
                    placeholder="Full Name"
                    value={newTeacher.name}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Teacher Email"
                    value={newTeacher.email}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, email: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Phone Number"
                    value={newTeacher.phone}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, phone: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Specialization"
                    value={newTeacher.specialization}
                    onChange={(e) =>
                      setNewTeacher((p) => ({ ...p, specialization: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <select
                    value={newTeacher.assignedClassId}
                    onChange={(e) =>
                      setNewTeacher((p) => ({ ...p, assignedClassId: e.target.value }))
                    }
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Assigned Class Teacher Of...</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    placeholder="Set Teacher Password"
                    value={newTeacher.portalPassword}
                    onChange={(e) =>
                      setNewTeacher((p) => ({ ...p, portalPassword: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                    Add Teacher
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Emp ID</th>
                          <th className="py-3 px-4">Teacher</th>
                          <th className="py-3 px-4">Assigned Class</th>
                          <th className="py-3 px-4">Portal Login</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {teachers.map((t) => {
                          const hasPass = hasCredential('teacher', t.id, t.email);
                          return (
                            <tr key={t.id}>
                              <td className="py-3 px-4 font-mono text-xs text-blue-700 font-semibold">
                                {t.employeeId}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">{t.name}</p>
                                <p className="text-xs text-slate-500">
                                  {t.specialization} · {t.email}
                                </p>
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {t.assignedClassName || 'All Classes'}
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <span
                                  className={
                                    hasPass ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                                  }
                                >
                                  {hasPass ? 'Password Active' : 'No Password Set'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openPasswordModal({
                                        role: 'teacher',
                                        linkedEntityId: t.id,
                                        username: t.employeeId,
                                        email: t.email,
                                        name: t.name,
                                        phone: t.phone,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    {hasPass ? 'Reset Password' : 'Create Password'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(`/api/admin/teachers/${t.id}`, t.name)}
                                    className="p-1.5 text-slate-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* PARENTS MANAGEMENT */}
            {tab === 'parents' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Manage Parents & Parent Passwords
                </h1>
                <form
                  onSubmit={handleAddParent}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                >
                  <input
                    required
                    placeholder="Parent Full Name"
                    value={newParent.name}
                    onChange={(e) => setNewParent((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Parent Login Email"
                    value={newParent.email}
                    onChange={(e) => setNewParent((p) => ({ ...p, email: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    placeholder="Mobile / WhatsApp Number"
                    value={newParent.phone}
                    onChange={(e) =>
                      setNewParent((p) => ({
                        ...p,
                        phone: e.target.value,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Occupation"
                    value={newParent.occupation}
                    onChange={(e) => setNewParent((p) => ({ ...p, occupation: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="password"
                    placeholder="Set Parent Password"
                    value={newParent.portalPassword}
                    onChange={(e) =>
                      setNewParent((p) => ({ ...p, portalPassword: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                    Add Parent
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Parent Name</th>
                          <th className="py-3 px-4">Email & WhatsApp</th>
                          <th className="py-3 px-4">Portal Login</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parents.map((pr) => {
                          const hasPass = hasCredential('parent', pr.id, pr.email);
                          return (
                            <tr key={pr.id}>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">{pr.name}</p>
                                <p className="text-xs text-slate-500">{pr.occupation || 'Parent'}</p>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                <p>{pr.email}</p>
                                <p className="font-mono">{pr.whatsappNumber}</p>
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <span
                                  className={
                                    hasPass ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                                  }
                                >
                                  {hasPass ? 'Password Active' : 'No Password Set'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openPasswordModal({
                                        role: 'parent',
                                        linkedEntityId: pr.id,
                                        username: pr.email,
                                        email: pr.email,
                                        name: pr.name,
                                        phone: pr.whatsappNumber || pr.phone,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    {hasPass ? 'Reset Password' : 'Create Password'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(`/api/admin/parents/${pr.id}`, pr.name)}
                                    className="p-1.5 text-slate-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* CLASSES & SUBJECTS */}
            {tab === 'classes' && (
              <div className="space-y-8">
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Manage Classes & Fee Structure
                  </h1>
                  <form
                    onSubmit={handleAddClass}
                    className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3"
                  >
                    <input
                      required
                      placeholder="Class Name (Grade 7 - A)"
                      value={newClass.name}
                      onChange={(e) => setNewClass((p) => ({ ...p, name: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg sm:col-span-2"
                    />
                    <input
                      required
                      type="number"
                      min={1}
                      max={12}
                      placeholder="Grade Level"
                      value={newClass.gradeLevel}
                      onChange={(e) => setNewClass((p) => ({ ...p, gradeLevel: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      required
                      type="number"
                      placeholder="Monthly Fee (INR)"
                      value={newClass.monthlyFee}
                      onChange={(e) => setNewClass((p) => ({ ...p, monthlyFee: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      required
                      type="number"
                      placeholder="Annual Fee (INR)"
                      value={newClass.annualFee}
                      onChange={(e) => setNewClass((p) => ({ ...p, annualFee: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      Add Class
                    </button>
                  </form>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Class</th>
                          <th className="py-3 px-4">Room</th>
                          <th className="py-3 px-4 text-right">Monthly Fee</th>
                          <th className="py-3 px-4 text-right">Annual Fee</th>
                          <th className="py-3 px-4 text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {classes.map((c) => (
                          <tr key={c.id}>
                            <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600">{c.roomNumber}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(c.monthlyFee)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700">
                              {formatCurrency(c.annualFee)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDelete(`/api/admin/classes/${c.id}`, c.name)}
                                className="p-1.5 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="font-display text-xl font-bold text-slate-900">Manage Subjects</h2>
                  <form
                    onSubmit={handleAddSubject}
                    className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
                  >
                    <select
                      required
                      value={newSubject.classId}
                      onChange={(e) => setNewSubject((p) => ({ ...p, classId: e.target.value }))}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Subject Name (e.g. Biology)"
                      value={newSubject.name}
                      onChange={(e) => setNewSubject((p) => ({ ...p, name: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      required
                      placeholder="Code (BIO-10)"
                      value={newSubject.code}
                      onChange={(e) => setNewSubject((p) => ({ ...p, code: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      required
                      type="number"
                      placeholder="Max Marks"
                      value={newSubject.maxMarks}
                      onChange={(e) => setNewSubject((p) => ({ ...p, maxMarks: e.target.value }))}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      Add Subject
                    </button>
                  </form>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Code</th>
                          <th className="py-3 px-4">Subject</th>
                          <th className="py-3 px-4">Class</th>
                          <th className="py-3 px-4 text-right">Max / Pass</th>
                          <th className="py-3 px-4 text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subjects.map((sub) => (
                          <tr key={sub.id}>
                            <td className="py-2.5 px-4 font-mono text-xs text-blue-700">{sub.code}</td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">{sub.name}</td>
                            <td className="py-2.5 px-4 text-slate-600">{sub.className}</td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                              {sub.maxMarks} / {sub.passingMarks}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDelete(`/api/admin/subjects/${sub.id}`, sub.name)}
                                className="p-1 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* EXAMS */}
            {tab === 'exams' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-900">Manage Examinations</h1>
                <form
                  onSubmit={handleAddExam}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
                >
                  <input
                    required
                    placeholder="Exam Name"
                    value={newExam.name}
                    onChange={(e) => setNewExam((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg lg:col-span-2"
                  />
                  <select
                    required
                    value={newExam.classId}
                    onChange={(e) => setNewExam((p) => ({ ...p, classId: e.target.value }))}
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    required
                    value={newExam.startDate}
                    onChange={(e) => setNewExam((p) => ({ ...p, startDate: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="date"
                    required
                    value={newExam.endDate}
                    onChange={(e) => setNewExam((p) => ({ ...p, endDate: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    Create Exam
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Examination</th>
                        <th className="py-3 px-4">Class</th>
                        <th className="py-3 px-4">Term</th>
                        <th className="py-3 px-4">Schedule</th>
                        <th className="py-3 px-4 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {exams.map((ex) => (
                        <tr key={ex.id}>
                          <td className="py-3 px-4 font-semibold text-slate-900">{ex.name}</td>
                          <td className="py-3 px-4 text-slate-700">{ex.className}</td>
                          <td className="py-3 px-4 text-slate-600">{ex.term}</td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {ex.startDate} → {ex.endDate}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete(`/api/admin/exams/${ex.id}`, ex.name)}
                              className="p-1.5 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* FEES MANAGEMENT */}
            {tab === 'fees' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Fees Management & Automatic Reminders
                  </h1>
                  <button
                    type="button"
                    onClick={handleBulkReminders}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg self-start sm:self-auto"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send All Pending Fee Reminders (WhatsApp)
                  </button>
                </div>

                <form
                  onSubmit={handleCreateFee}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
                >
                  <select
                    value={newFee.scope}
                    onChange={(e) =>
                      setNewFee((p) => ({ ...p, scope: e.target.value as 'class' | 'student' }))
                    }
                    className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="class">Generate for Entire Class</option>
                    <option value="student">Single Student</option>
                  </select>

                  {newFee.scope === 'class' ? (
                    <select
                      value={newFee.classId}
                      onChange={(e) => setNewFee((p) => ({ ...p, classId: e.target.value }))}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={newFee.studentId}
                      onChange={(e) => setNewFee((p) => ({ ...p, studentId: e.target.value }))}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.rollNumber} — {s.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    required
                    placeholder="Fee Title"
                    value={newFee.title}
                    onChange={(e) => setNewFee((p) => ({ ...p, title: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg lg:col-span-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Amount (INR)"
                    value={newFee.amount}
                    onChange={(e) => setNewFee((p) => ({ ...p, amount: e.target.value }))}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    Issue Fee
                  </button>
                </form>

                <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(['all', 'pending', 'overdue', 'paid'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFeeFilter(status)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
                        feeFilter === status
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Invoice Title</th>
                          <th className="py-3 px-4">Due Date</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredFees.map((f) => (
                          <tr key={f.id}>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{f.studentName}</p>
                              <p className="text-xs text-slate-500">
                                <span className="font-mono">{f.rollNumber}</span> · {f.className}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              <p>{f.title}</p>
                              {f.receiptNumber && (
                                <p className="font-mono text-xs text-slate-500">
                                  Receipt: {f.receiptNumber}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600">
                              {f.dueDate}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                              {formatCurrency(f.amount)}
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold capitalize">
                              <span
                                className={
                                  f.status === 'paid'
                                    ? 'text-emerald-700'
                                    : f.status === 'overdue'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }
                              >
                                {f.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {f.status === 'paid' ? (
                                <button
                                  type="button"
                                  onClick={() => downloadFeeReceiptPdf(f, settings)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Receipt PDF
                                </button>
                              ) : (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPayingFee(f)}
                                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                                  >
                                    Record / Pay
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSendFeeReminder(f.id)}
                                    className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                                  >
                                    Remind
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* NOTICES & HOLIDAYS */}
            {tab === 'notices' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Notices & Holiday Management
                </h1>

                <form
                  onSubmit={handleCreateNotice}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input
                      required
                      placeholder="Notice or Holiday Headline"
                      value={newNotice.title}
                      onChange={(e) => setNewNotice((p) => ({ ...p, title: e.target.value }))}
                      className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg md:col-span-2"
                    />
                    <select
                      value={newNotice.category}
                      onChange={(e) =>
                        setNewNotice((p) => ({
                          ...p,
                          category: e.target.value as 'notice' | 'holiday' | 'event' | 'exam',
                        }))
                      }
                      className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="notice">School Notice</option>
                      <option value="holiday">Holiday Announcement</option>
                      <option value="event">School Event</option>
                      <option value="exam">Examination Circular</option>
                    </select>
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="Write full announcement details..."
                    value={newNotice.content}
                    onChange={(e) => setNewNotice((p) => ({ ...p, content: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <input
                        type="date"
                        value={newNotice.eventDate}
                        onChange={(e) =>
                          setNewNotice((p) => ({ ...p, eventDate: e.target.value }))
                        }
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={newNotice.notifyParentsWhatsapp}
                          onChange={(e) =>
                            setNewNotice((p) => ({
                              ...p,
                              notifyParentsWhatsapp: e.target.checked,
                            }))
                          }
                          className="rounded border-slate-300 text-blue-700"
                        />
                        Automatically notify all parents via WhatsApp
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      Publish Announcement
                    </button>
                  </div>
                </form>

                <div className="space-y-3">
                  {notices.map((n) => (
                    <div
                      key={n.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-blue-700 capitalize">
                            {n.isHoliday ? 'Holiday' : n.category}
                          </span>{' '}
                          · {formatDate(n.eventDate || n.createdAt)} ·{' '}
                          {n.whatsappNotified ? 'WhatsApp Sent' : 'Website Only'}
                        </p>
                        <h3 className="font-display font-semibold text-slate-900 mt-1">
                          {n.title}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">{n.content}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(`/api/admin/notices/${n.id}`, 'Notice')}
                        className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* WEBSITE CONTENT MANAGEMENT */}
            {tab === 'website' && (
              <form
                onSubmit={handleSaveWebsite}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-4xl"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Manage Website Content
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Changes saved here update the public homepage, PDF receipts, report cards, and
                    UPI payment details immediately.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      School Name
                    </label>
                    <input
                      value={siteForm.schoolName}
                      onChange={(e) => setSiteForm((p) => ({ ...p, schoolName: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Academic Year
                    </label>
                    <input
                      value={siteForm.academicYear}
                      onChange={(e) =>
                        setSiteForm((p) => ({ ...p, academicYear: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Hero Headline / Tagline
                    </label>
                    <input
                      value={siteForm.tagline}
                      onChange={(e) => setSiteForm((p) => ({ ...p, tagline: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      About School Headline
                    </label>
                    <input
                      value={siteForm.aboutTitle}
                      onChange={(e) => setSiteForm((p) => ({ ...p, aboutTitle: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      About School Description
                    </label>
                    <textarea
                      rows={3}
                      value={siteForm.aboutBody}
                      onChange={(e) => setSiteForm((p) => ({ ...p, aboutBody: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Principal Name
                    </label>
                    <input
                      value={siteForm.principalName}
                      onChange={(e) =>
                        setSiteForm((p) => ({ ...p, principalName: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Principal Title
                    </label>
                    <input
                      value={siteForm.principalTitle}
                      onChange={(e) =>
                        setSiteForm((p) => ({ ...p, principalTitle: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Principal’s Message
                    </label>
                    <textarea
                      rows={3}
                      value={siteForm.principalMessage}
                      onChange={(e) =>
                        setSiteForm((p) => ({ ...p, principalMessage: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Phone
                    </label>
                    <input
                      value={siteForm.phone}
                      onChange={(e) => setSiteForm((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Email
                    </label>
                    <input
                      value={siteForm.email}
                      onChange={(e) => setSiteForm((p) => ({ ...p, email: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official UPI ID (for Fee Payments)
                    </label>
                    <input
                      value={siteForm.upiId}
                      onChange={(e) => setSiteForm((p) => ({ ...p, upiId: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Office Hours
                    </label>
                    <input
                      value={siteForm.officeHours}
                      onChange={(e) => setSiteForm((p) => ({ ...p, officeHours: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Campus Address
                    </label>
                    <input
                      value={siteForm.address}
                      onChange={(e) => setSiteForm((p) => ({ ...p, address: e.target.value }))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Save Website Changes
                </button>
              </form>
            )}

            {/* LOGINS & PASSWORDS MANAGEMENT */}
            {tab === 'users' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-slate-900">
                      Portal Logins & Password Management
                    </h1>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Create or reset passwords for Teachers, Parents, Students, or update your
                      Admin password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openPasswordModal({
                        role: 'admin',
                        linkedEntityId: null,
                        username: 'admin',
                        email: 'admin@crestviewacademy.edu.in',
                        name: 'School Administrator',
                        phone: settings.phone,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg self-start sm:self-auto"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Change Admin Password
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display font-semibold text-slate-900 text-sm mb-3">
                      Teachers ({teachers.length})
                    </h2>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {teachers.map((t) => (
                        <div key={t.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                          <div>
                            <p className="font-semibold text-slate-900">{t.name}</p>
                            <p className="font-mono text-slate-500">{t.employeeId}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openPasswordModal({
                                role: 'teacher',
                                linkedEntityId: t.id,
                                username: t.employeeId,
                                email: t.email,
                                name: t.name,
                                phone: t.phone,
                              })
                            }
                            className="text-blue-700 font-semibold hover:underline"
                          >
                            {hasCredential('teacher', t.id, t.email) ? 'Reset' : 'Set Pass'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display font-semibold text-slate-900 text-sm mb-3">
                      Parents ({parents.length})
                    </h2>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {parents.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                            <p className="text-slate-500 truncate">{p.email}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openPasswordModal({
                                role: 'parent',
                                linkedEntityId: p.id,
                                username: p.email,
                                email: p.email,
                                name: p.name,
                                phone: p.whatsappNumber || p.phone,
                              })
                            }
                            className="text-blue-700 font-semibold hover:underline shrink-0"
                          >
                            {hasCredential('parent', p.id, p.email) ? 'Reset' : 'Set Pass'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display font-semibold text-slate-900 text-sm mb-3">
                      Students ({students.length})
                    </h2>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {students.map((s) => (
                        <div key={s.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                          <div>
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="font-mono text-slate-500">{s.rollNumber}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openPasswordModal({
                                role: 'student',
                                linkedEntityId: s.id,
                                username: s.rollNumber,
                                email:
                                  s.email ||
                                  `${s.rollNumber.toLowerCase()}@student.crestview.edu.in`,
                                name: s.name,
                                phone: s.phone || s.parentPhone || '',
                              })
                            }
                            className="text-blue-700 font-semibold hover:underline"
                          >
                            {hasCredential('student', s.id, s.email) ? 'Reset' : 'Set Pass'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200">
                    <h2 className="font-display font-semibold text-sm text-slate-900">
                      Active Portal Accounts
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Name</th>
                          <th className="py-3 px-4">Login ID / Username</th>
                          <th className="py-3 px-4">Email</th>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4 text-right">Password</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {usersList.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 px-4 font-medium text-slate-900">{u.name || '—'}</td>
                            <td className="py-3 px-4 font-mono text-xs text-blue-700 font-semibold">
                              {u.username || u.email}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                            <td className="py-3 px-4 text-xs font-semibold capitalize text-slate-800">
                              {u.role}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  openPasswordModal({
                                    role: u.role,
                                    linkedEntityId: u.linkedEntityId ?? null,
                                    username: u.username || u.email,
                                    email: u.email,
                                    name: u.name,
                                    phone: u.phone,
                                  })
                                }
                                className="text-xs font-semibold text-blue-700 hover:underline"
                              >
                                Reset Password
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create / Reset Portal Password Modal */}
      {passwordTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPasswordTarget(null)}
        >
          <div
            className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-slate-900">
                  Set Portal Login Password
                </h3>
                <p className="text-xs text-slate-500 capitalize">
                  {passwordTarget.role} · {passwordTarget.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCredential} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Login ID / Username
                </label>
                <input
                  type="text"
                  required
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Share this Login ID and password with the {passwordTarget.role} to sign in.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (min 4 characters)
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={passwordDraft}
                  onChange={(e) => setPasswordDraft(e.target.value)}
                  placeholder="Enter password to assign"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
                >
                  {savingPassword ? 'Saving...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payingFee && (
        <PaymentModal
          fee={payingFee}
          settings={settings}
          onClose={() => setPayingFee(null)}
          onSuccess={() => {
            loadAll();
          }}
        />
      )}
    </div>
  );
}
