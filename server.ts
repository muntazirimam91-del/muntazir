import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  admissions,
  attendance,
  classes,
  examResults,
  exams,
  feeRecords,
  galleryPhotos,
  notices,
  notificationLogs,
  parents,
  siteSettings,
  students,
  subjects,
  teachers,
  users,
} from './src/db/schema.ts';
import { calculateGrade, ensureInitialSeed } from './src/db/seed.ts';
import { AuthRequest, requireAuth, requireRole } from './src/middleware/auth.ts';
import { sendWhatsAppNotification } from './src/server/whatsapp.ts';
import {
  createSessionToken,
  hashPassword,
  safeEqualString,
  verifyPassword,
} from './src/server/password.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Helper: sanitize DB errors per two-layer error handling rules
function handleRouteError(res: express.Response, error: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, error);
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      error: error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
  }
  return res.status(500).json({ error: fallbackMessage });
}

// ==========================================
// 1. PUBLIC SCHOOL WEBSITE & PORTAL ROUTES
// ==========================================

app.get('/api/public/overview', async (_req, res) => {
  try {
    await ensureInitialSeed();

    const [settingsRow] = await db.select().from(siteSettings).limit(1);
    const publishedNotices = await db
      .select()
      .from(notices)
      .where(eq(notices.published, true))
      .orderBy(desc(notices.createdAt))
      .limit(12);
    const allClasses = await db
      .select()
      .from(classes)
      .orderBy(classes.gradeLevel, classes.section);

    let gallery = await db
      .select()
      .from(galleryPhotos)
      .orderBy(desc(galleryPhotos.createdAt))
      .limit(24);

    if (gallery.length === 0) {
      gallery = await db
        .insert(galleryPhotos)
        .values([
          {
            title: 'Main Academic Quad',
            caption: 'Sunlit limestone courtyard connecting the primary, middle, and senior academic wings.',
            category: 'Campus',
            imageData: '/src/assets/images/hero_school_campus_1796487628803.jpg',
            uploadedBy: 'Administration',
          },
          {
            title: 'Athletics Track & Pavilion',
            caption: 'Eight-lane synthetic running track, regulation football pitch, and covered pavilion.',
            category: 'Sports',
            imageData: '/src/assets/images/gallery_sports_complex_1796487624314.jpg',
            uploadedBy: 'Administration',
          },
          {
            title: 'Performing Arts Auditorium',
            caption: '420-seat acoustic auditorium for debates, annual concerts, and science symposia.',
            category: 'Events',
            imageData: '/src/assets/images/gallery_auditorium_1796487625901.jpg',
            uploadedBy: 'Administration',
          },
          {
            title: 'Central Learning Commons',
            caption: 'Over 28,000 print volumes, digital research journals, and quiet seminar tables.',
            category: 'Academics',
            imageData: '/src/assets/images/facility_library_1796487626704.jpg',
            uploadedBy: 'Administration',
          },
        ])
        .returning();
    }

    const [{ studentCount }] = await db
      .select({ studentCount: sql<number>`count(*)::int` })
      .from(students);
    const [{ teacherCount }] = await db
      .select({ teacherCount: sql<number>`count(*)::int` })
      .from(teachers);

    res.json({
      settings: settingsRow ?? null,
      notices: publishedNotices,
      classes: allClasses,
      gallery,
      stats: {
        students: studentCount,
        teachers: teacherCount,
        classes: allClasses.length,
      },
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load school overview');
  }
});

const admissionSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  fatherName: z.string().trim().min(2).max(120),
  motherName: z.string().trim().min(2).max(120),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  applyingClass: z.string().trim().min(2).max(60),
  mobile: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().min(5).max(400),
  photoData: z
    .string()
    .max(700_000)
    .refine(
      (val) => val === '' || /^data:image\/(jpeg|jpg|png|webp);base64,/.test(val),
      'Photo must be a valid JPEG, PNG, or WebP image'
    )
    .optional()
    .default(''),
  documents: z.array(z.string().trim().max(120)).max(8).optional().default([]),
});

app.post('/api/public/admissions', async (req, res) => {
  try {
    await ensureInitialSeed();
    const parsed = admissionSchema.parse(req.body);

    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const year = new Date().getFullYear();
    const applicationNumber = `ADM-${year}-${randomCode}`;

    const [created] = await db
      .insert(admissions)
      .values({
        applicationNumber,
        studentName: parsed.studentName,
        fatherName: parsed.fatherName,
        motherName: parsed.motherName,
        dob: parsed.dob,
        applyingClass: parsed.applyingClass,
        mobile: parsed.mobile,
        email: parsed.email || '',
        address: parsed.address,
        photoData: parsed.photoData || '',
        documentsSummary: JSON.stringify(parsed.documents),
        status: 'pending',
        whatsappSent: true,
      })
      .returning();

    const [school] = await db.select().from(siteSettings).limit(1);
    const schoolName = school?.schoolName || 'Crestview Academy';
    const message = `${schoolName} Admissions: Application ${applicationNumber} for ${parsed.studentName} (${parsed.applyingClass}) has been submitted successfully. Our admissions office will review your documents shortly.`;

    const notification = await sendWhatsAppNotification({
      recipientName: parsed.fatherName,
      recipientPhone: parsed.mobile,
      category: 'admission',
      message,
    });

    res.status(201).json({
      admission: created,
      notification,
      whatsappMessage: message,
    });
  } catch (error) {
    handleRouteError(res, error, 'Unable to submit online admission application');
  }
});

app.get('/api/public/admissions/:applicationNumber', async (req, res) => {
  try {
    await ensureInitialSeed();
    const code = String(req.params.applicationNumber || '').trim();
    if (!code) {
      return res.status(400).json({ error: 'Application number is required' });
    }
    const [record] = await db
      .select({
        id: admissions.id,
        applicationNumber: admissions.applicationNumber,
        studentName: admissions.studentName,
        applyingClass: admissions.applyingClass,
        status: admissions.status,
        adminRemarks: admissions.adminRemarks,
        createdAt: admissions.createdAt,
      })
      .from(admissions)
      .where(ilike(admissions.applicationNumber, code))
      .limit(1);

    if (!record) {
      return res.status(404).json({ error: 'No application found with that number' });
    }
    res.json({ admission: record });
  } catch (error) {
    handleRouteError(res, error, 'Failed to check application status');
  }
});

async function buildStudentReportCards(studentId: number) {
  const [studentRow] = await db
    .select()
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);

  if (!studentRow) return null;

  let className = 'Unassigned';
  if (studentRow.classId) {
    const [cls] = await db
      .select()
      .from(classes)
      .where(eq(classes.id, studentRow.classId))
      .limit(1);
    if (cls) className = cls.name;
  }

  const allAtt = await db
    .select()
    .from(attendance)
    .where(eq(attendance.studentId, studentRow.id));
  const totalDays = allAtt.length;
  const presentDays = allAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;

  const resultRows = await db
    .select({
      resultId: examResults.id,
      examId: examResults.examId,
      subjectId: examResults.subjectId,
      marksObtained: examResults.marksObtained,
      maxMarks: examResults.maxMarks,
      grade: examResults.grade,
      remarks: examResults.remarks,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      passingMarks: subjects.passingMarks,
      examName: exams.name,
      examTerm: exams.term,
      examYear: exams.academicYear,
      examClassId: exams.classId,
      examStartDate: exams.startDate,
      examEndDate: exams.endDate,
      examPublished: exams.published,
    })
    .from(examResults)
    .innerJoin(subjects, eq(examResults.subjectId, subjects.id))
    .innerJoin(exams, eq(examResults.examId, exams.id))
    .where(and(eq(examResults.studentId, studentRow.id), eq(exams.published, true)));

  const grouped = new Map<
    number,
    {
      exam: {
        id: number;
        name: string;
        term: string;
        academicYear: string;
        classId: number;
        startDate: string;
        endDate: string;
        published: boolean;
      };
      subjects: Array<{
        subjectId: number;
        subjectName: string;
        subjectCode: string;
        marksObtained: number;
        maxMarks: number;
        passingMarks: number;
        grade: string;
        remarks: string;
      }>;
    }
  >();

  for (const row of resultRows) {
    if (!grouped.has(row.examId)) {
      grouped.set(row.examId, {
        exam: {
          id: row.examId,
          name: row.examName,
          term: row.examTerm,
          academicYear: row.examYear,
          classId: row.examClassId,
          startDate: row.examStartDate,
          endDate: row.examEndDate,
          published: row.examPublished,
        },
        subjects: [],
      });
    }
    grouped.get(row.examId)!.subjects.push({
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      subjectCode: row.subjectCode,
      marksObtained: row.marksObtained,
      maxMarks: row.maxMarks,
      passingMarks: row.passingMarks,
      grade: row.grade,
      remarks: row.remarks,
    });
  }

  return Array.from(grouped.values()).map(({ exam, subjects: subRows }) => {
    const totalObtained = subRows.reduce((acc, s) => acc + s.marksObtained, 0);
    const totalMax = subRows.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;
    const passed = subRows.every((s) => s.marksObtained >= s.passingMarks);
    return {
      student: { ...studentRow, className },
      exam,
      subjects: subRows,
      totalObtained,
      totalMax,
      percentage,
      overallGrade: calculateGrade(totalObtained, totalMax),
      passed,
      attendanceSummary: {
        presentDays,
        totalDays,
        percentage: attendancePct,
      },
    };
  });
}

app.get('/api/public/results', async (req, res) => {
  try {
    await ensureInitialSeed();
    const rollNumber = String(req.query.rollNumber || '').trim();
    if (!rollNumber) {
      return res.status(400).json({ error: 'Please enter a student roll number.' });
    }

    const [studentRow] = await db
      .select()
      .from(students)
      .where(ilike(students.rollNumber, rollNumber))
      .limit(1);

    if (!studentRow) {
      return res.status(404).json({
        error: `No student found for roll number "${rollNumber}". Try CA-1001, CA-1002, or CA-0901.`,
      });
    }

    const reportCards = await buildStudentReportCards(studentRow.id);
    res.json({ reportCards: reportCards ?? [] });
  } catch (error) {
    handleRouteError(res, error, 'Failed to retrieve examination results');
  }
});

// ==========================================
// 2. SIMPLE ROLE-BASED LOGIN & AUTH ROUTES
// ==========================================

async function upsertPortalCredential(params: {
  role: 'admin' | 'teacher' | 'student' | 'parent';
  linkedEntityId: number | null;
  username: string;
  email: string;
  name: string;
  phone?: string;
  password: string;
}) {
  const uid =
    params.role === 'admin'
      ? 'local-admin-primary'
      : `local-${params.role}-${params.linkedEntityId ?? Date.now()}`;
  const passwordHash = hashPassword(params.password);
  const [saved] = await db
    .insert(users)
    .values({
      uid,
      username: params.username.trim(),
      email: params.email.trim().toLowerCase(),
      name: params.name.trim(),
      role: params.role,
      phone: params.phone?.trim() || '',
      passwordHash,
      linkedEntityId: params.linkedEntityId,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        username: params.username.trim(),
        email: params.email.trim().toLowerCase(),
        name: params.name.trim(),
        phone: params.phone?.trim() || '',
        passwordHash,
        linkedEntityId: params.linkedEntityId,
      },
    })
    .returning({
      id: users.id,
      uid: users.uid,
      username: users.username,
      email: users.email,
      name: users.name,
      role: users.role,
      phone: users.phone,
      linkedEntityId: users.linkedEntityId,
    });
  return saved;
}

app.get('/api/auth/status', async (_req, res) => {
  try {
    await ensureInitialSeed();
    if (process.env.ADMIN_PASSWORD?.trim()) {
      return res.json({ adminSetupRequired: false });
    }
    const existingAdmins = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.role, 'admin'));
    const hasConfiguredAdmin = existingAdmins.some((a) => Boolean(a.passwordHash));
    res.json({ adminSetupRequired: !hasConfiguredAdmin });
  } catch (error) {
    handleRouteError(res, error, 'Failed to check auth status');
  }
});

const setupAdminSchema = z.object({
  username: z.string().trim().min(3).max(60).default('admin'),
  password: z.string().min(6).max(120),
});

app.post('/api/auth/setup-admin', async (req, res) => {
  try {
    await ensureInitialSeed();
    if (process.env.ADMIN_PASSWORD?.trim()) {
      return res.status(403).json({ error: 'Admin password is already configured via server secrets.' });
    }
    const existingAdmins = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.role, 'admin'));
    if (existingAdmins.some((a) => Boolean(a.passwordHash))) {
      return res.status(403).json({ error: 'Admin account is already initialized.' });
    }

    const parsed = setupAdminSchema.parse(req.body);
    const adminUser = await upsertPortalCredential({
      role: 'admin',
      linkedEntityId: null,
      username: parsed.username,
      email: 'admin@crestviewacademy.edu.in',
      name: 'School Administrator',
      password: parsed.password,
    });

    const token = createSessionToken({
      userId: adminUser.id,
      uid: adminUser.uid,
      role: 'admin',
    });

    res.status(201).json({ token, user: adminUser });
  } catch (error) {
    handleRouteError(res, error, 'Failed to complete admin setup');
  }
});

const loginSchema = z.object({
  role: z.enum(['admin', 'teacher', 'student', 'parent']),
  identifier: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(120),
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureInitialSeed();
    const parsed = loginSchema.parse(req.body);
    const idLower = parsed.identifier.toLowerCase();

    if (parsed.role === 'admin') {
      const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
      const adminRows = await db
        .select()
        .from(users)
        .where(eq(users.role, 'admin'));

      const matchedAdmin = adminRows.find(
        (u) =>
          u.username.toLowerCase() === idLower ||
          u.email.toLowerCase() === idLower ||
          idLower === 'admin'
      );

      if (envAdminPass) {
        if (!safeEqualString(parsed.password, envAdminPass)) {
          return res.status(401).json({ error: 'Invalid admin username or password.' });
        }
        let adminUser = matchedAdmin;
        if (!adminUser) {
          const created = await upsertPortalCredential({
            role: 'admin',
            linkedEntityId: null,
            username: 'admin',
            email: 'admin@crestviewacademy.edu.in',
            name: 'School Administrator',
            password: envAdminPass,
          });
          const token = createSessionToken({
            userId: created.id,
            uid: created.uid,
            role: 'admin',
          });
          return res.json({ token, user: created });
        }
        const token = createSessionToken({
          userId: adminUser.id,
          uid: adminUser.uid,
          role: 'admin',
        });
        return res.json({
          token,
          user: {
            id: adminUser.id,
            uid: adminUser.uid,
            username: adminUser.username,
            email: adminUser.email,
            name: adminUser.name,
            role: adminUser.role,
            phone: adminUser.phone,
          },
        });
      }

      if (!matchedAdmin || !verifyPassword(parsed.password, matchedAdmin.passwordHash)) {
        return res.status(401).json({ error: 'Invalid admin username or password.' });
      }

      const token = createSessionToken({
        userId: matchedAdmin.id,
        uid: matchedAdmin.uid,
        role: 'admin',
      });
      return res.json({
        token,
        user: {
          id: matchedAdmin.id,
          uid: matchedAdmin.uid,
          username: matchedAdmin.username,
          email: matchedAdmin.email,
          name: matchedAdmin.name,
          role: matchedAdmin.role,
          phone: matchedAdmin.phone,
        },
      });
    }

    // Teacher, Parent, or Student login
    const roleUsers = await db
      .select()
      .from(users)
      .where(eq(users.role, parsed.role));

    const matched = roleUsers.find(
      (u) =>
        (u.username && u.username.toLowerCase() === idLower) ||
        (u.email && u.email.toLowerCase() === idLower) ||
        (u.phone && u.phone.replace(/[^\d]/g, '') === parsed.identifier.replace(/[^\d]/g, '') && u.phone.replace(/[^\d]/g, '').length >= 8)
    );

    if (!matched || !matched.passwordHash || !verifyPassword(parsed.password, matched.passwordHash)) {
      return res.status(401).json({
        error: `Invalid ${parsed.role} login ID or password. Ask the School Admin to create or reset your password.`,
      });
    }

    const token = createSessionToken({
      userId: matched.id,
      uid: matched.uid,
      role: matched.role as 'admin' | 'teacher' | 'student' | 'parent',
    });

    res.json({
      token,
      user: {
        id: matched.id,
        uid: matched.uid,
        username: matched.username,
        email: matched.email,
        name: matched.name,
        role: matched.role,
        phone: matched.phone,
        linkedEntityId: matched.linkedEntityId,
      },
    });
  } catch (error) {
    handleRouteError(res, error, 'Login failed');
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureInitialSeed();
    const user = req.appUser!;
    const lowerEmail = user.email.toLowerCase();

    const [linkedTeacher] = user.role === 'teacher' && user.linkedEntityId
      ? await db.select().from(teachers).where(eq(teachers.id, user.linkedEntityId)).limit(1)
      : await db.select().from(teachers).where(sql`lower(${teachers.email}) = ${lowerEmail}`).limit(1);

    const [linkedParent] = user.role === 'parent' && user.linkedEntityId
      ? await db.select().from(parents).where(eq(parents.id, user.linkedEntityId)).limit(1)
      : await db.select().from(parents).where(sql`lower(${parents.email}) = ${lowerEmail}`).limit(1);

    const [linkedStudent] = user.role === 'student' && user.linkedEntityId
      ? await db.select().from(students).where(eq(students.id, user.linkedEntityId)).limit(1)
      : await db.select().from(students).where(sql`lower(${students.email}) = ${lowerEmail}`).limit(1);

    let adminLists;
    if (user.role === 'admin') {
      const [allTeachers, allParents, allStudents] = await Promise.all([
        db.select().from(teachers).orderBy(teachers.name),
        db.select().from(parents).orderBy(parents.name),
        db.select().from(students).orderBy(students.rollNumber),
      ]);
      adminLists = {
        teachers: allTeachers,
        parents: allParents,
        students: allStudents,
      };
    }

    res.json({
      user,
      linkedTeacher: linkedTeacher ?? null,
      linkedParent: linkedParent ?? null,
      linkedStudent: linkedStudent ?? null,
      adminLists,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch user profile');
  }
});

// ==========================================
// 3. ADMIN DASHBOARD ROUTES
// ==========================================

app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    await ensureInitialSeed();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [
      [{ totalStudents }],
      [{ totalTeachers }],
      [{ totalAdmissions }],
      [{ pendingAdmissions }],
      feeRows,
      todayAttendanceRows,
      recentAdmissions,
      recentLogs,
    ] = await Promise.all([
      db.select({ totalStudents: sql<number>`count(*)::int` }).from(students),
      db.select({ totalTeachers: sql<number>`count(*)::int` }).from(teachers),
      db.select({ totalAdmissions: sql<number>`count(*)::int` }).from(admissions),
      db
        .select({ pendingAdmissions: sql<number>`count(*)::int` })
        .from(admissions)
        .where(eq(admissions.status, 'pending')),
      db.select().from(feeRecords),
      db.select().from(attendance).where(eq(attendance.date, todayStr)),
      db.select().from(admissions).orderBy(desc(admissions.createdAt)).limit(5),
      db.select().from(notificationLogs).orderBy(desc(notificationLogs.createdAt)).limit(8),
    ]);

    const feeCollection = feeRows.reduce((sum, f) => sum + (f.paidAmount || 0), 0);
    const pendingFees = feeRows.reduce(
      (sum, f) => sum + Math.max(0, f.amount - (f.paidAmount || 0)),
      0
    );
    const presentToday = todayAttendanceRows.filter(
      (a) => a.status === 'present' || a.status === 'late'
    ).length;
    const absentToday = todayAttendanceRows.filter((a) => a.status === 'absent').length;
    const attendanceRate =
      todayAttendanceRows.length > 0
        ? Math.round((presentToday / todayAttendanceRows.length) * 100)
        : 0;

    res.json({
      metrics: {
        totalStudents,
        totalTeachers,
        totalAdmissions,
        pendingAdmissions,
        feeCollection,
        pendingFees,
        todayAttendance: {
          present: presentToday,
          absent: absentToday,
          marked: todayAttendanceRows.length,
          rate: attendanceRate,
        },
      },
      recentAdmissions,
      recentLogs,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load admin overview');
  }
});

// --- Classes CRUD ---
app.get('/api/admin/classes', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
  try {
    const rows = await db.select().from(classes).orderBy(classes.gradeLevel, classes.section);
    res.json({ classes: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load classes');
  }
});

const classSchema = z.object({
  name: z.string().trim().min(2).max(60),
  gradeLevel: z.coerce.number().int().min(1).max(12),
  section: z.string().trim().min(1).max(10).default('A'),
  academicYear: z.string().trim().min(4).max(20).default('2026–2027'),
  monthlyFee: z.coerce.number().int().min(0),
  annualFee: z.coerce.number().int().min(0),
  roomNumber: z.string().trim().max(30).default('A-101'),
});

app.post('/api/admin/classes', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = classSchema.parse(req.body);
    const [created] = await db.insert(classes).values(parsed).returning();
    res.status(201).json({ classItem: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to create class');
  }
});

app.delete('/api/admin/classes/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(classes).where(eq(classes.id, id));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete class');
  }
});

// --- Subjects CRUD ---
app.get('/api/admin/subjects', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
        classId: subjects.classId,
        className: classes.name,
        maxMarks: subjects.maxMarks,
        passingMarks: subjects.passingMarks,
      })
      .from(subjects)
      .leftJoin(classes, eq(subjects.classId, classes.id))
      .orderBy(classes.gradeLevel, subjects.name);
    res.json({ subjects: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load subjects');
  }
});

const subjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20),
  classId: z.coerce.number().int().positive(),
  maxMarks: z.coerce.number().int().min(10).max(500).default(100),
  passingMarks: z.coerce.number().int().min(1).max(400).default(35),
});

app.post('/api/admin/subjects', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = subjectSchema.parse(req.body);
    const [created] = await db.insert(subjects).values(parsed).returning();
    res.status(201).json({ subject: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to create subject');
  }
});

app.delete('/api/admin/subjects/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(subjects).where(eq(subjects.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete subject');
  }
});

// --- Teachers CRUD ---
app.get('/api/admin/teachers', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: teachers.id,
        employeeId: teachers.employeeId,
        name: teachers.name,
        email: teachers.email,
        phone: teachers.phone,
        qualification: teachers.qualification,
        specialization: teachers.specialization,
        assignedClassId: teachers.assignedClassId,
        assignedClassName: classes.name,
        joiningDate: teachers.joiningDate,
        status: teachers.status,
      })
      .from(teachers)
      .leftJoin(classes, eq(teachers.assignedClassId, classes.id))
      .orderBy(teachers.name);
    res.json({ teachers: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load teachers');
  }
});

const teacherSchema = z.object({
  employeeId: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  qualification: z.string().trim().max(120).default('M.Sc., B.Ed.'),
  specialization: z.string().trim().max(100).default('General'),
  assignedClassId: z.coerce.number().int().positive().nullable().optional(),
  joiningDate: z.string().default(() => new Date().toISOString().slice(0, 10)),
  portalPassword: z.string().min(4).max(120).optional().or(z.literal('')),
});

app.post('/api/admin/teachers', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = teacherSchema.parse(req.body);
    const { portalPassword, ...teacherData } = parsed;
    const [created] = await db
      .insert(teachers)
      .values({
        ...teacherData,
        assignedClassId: teacherData.assignedClassId ?? null,
      })
      .returning();

    if (portalPassword) {
      await upsertPortalCredential({
        role: 'teacher',
        linkedEntityId: created.id,
        username: created.employeeId,
        email: created.email,
        name: created.name,
        phone: created.phone,
        password: portalPassword,
      });
    }

    res.status(201).json({ teacher: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to add teacher');
  }
});

app.delete('/api/admin/teachers/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(teachers).where(eq(teachers.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete teacher');
  }
});

// --- Parents CRUD ---
app.get('/api/admin/parents', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db.select().from(parents).orderBy(parents.name);
    res.json({ parents: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load parents');
  }
});

const parentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  whatsappNumber: z.string().trim().min(8).max(20),
  occupation: z.string().trim().max(100).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  portalPassword: z.string().min(4).max(120).optional().or(z.literal('')),
});

app.post('/api/admin/parents', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = parentSchema.parse(req.body);
    const { portalPassword, ...parentData } = parsed;
    const [created] = await db.insert(parents).values(parentData).returning();

    if (portalPassword) {
      await upsertPortalCredential({
        role: 'parent',
        linkedEntityId: created.id,
        username: created.email,
        email: created.email,
        name: created.name,
        phone: created.phone,
        password: portalPassword,
      });
    }

    res.status(201).json({ parent: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to add parent');
  }
});

app.delete('/api/admin/parents/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(parents).where(eq(parents.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete parent');
  }
});

// --- Students CRUD ---
app.get('/api/admin/students', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: students.id,
        rollNumber: students.rollNumber,
        admissionNumber: students.admissionNumber,
        name: students.name,
        fatherName: students.fatherName,
        motherName: students.motherName,
        dob: students.dob,
        gender: students.gender,
        classId: students.classId,
        className: classes.name,
        parentId: students.parentId,
        parentName: parents.name,
        parentPhone: parents.whatsappNumber,
        email: students.email,
        phone: students.phone,
        address: students.address,
        photoUrl: students.photoUrl,
        status: students.status,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .leftJoin(parents, eq(students.parentId, parents.id))
      .orderBy(students.rollNumber);
    res.json({ students: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load students');
  }
});

const studentSchema = z.object({
  rollNumber: z.string().trim().min(2).max(40),
  admissionNumber: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(120),
  fatherName: z.string().trim().min(2).max(120),
  motherName: z.string().trim().min(2).max(120),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.string().trim().max(20).default('Other'),
  classId: z.coerce.number().int().positive().nullable().optional(),
  parentId: z.coerce.number().int().positive().nullable().optional(),
  email: z.string().trim().optional().default(''),
  phone: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  portalPassword: z.string().min(4).max(120).optional().or(z.literal('')),
});

app.post('/api/admin/students', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = studentSchema.parse(req.body);
    const { portalPassword, ...studentData } = parsed;
    const admissionNumber =
      studentData.admissionNumber ||
      `CRV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(students)
      .values({
        ...studentData,
        admissionNumber,
        classId: studentData.classId ?? null,
        parentId: studentData.parentId ?? null,
      })
      .returning();

    if (portalPassword) {
      await upsertPortalCredential({
        role: 'student',
        linkedEntityId: created.id,
        username: created.rollNumber,
        email: created.email || `${created.rollNumber.toLowerCase()}@student.crestview.edu.in`,
        name: created.name,
        phone: created.phone,
        password: portalPassword,
      });
    }

    res.status(201).json({ student: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to enroll student');
  }
});

app.delete('/api/admin/students/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(students).where(eq(students.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete student');
  }
});

// --- Admissions Review (Approve/Reject) ---
app.get('/api/admin/admissions', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db.select().from(admissions).orderBy(desc(admissions.createdAt));
    res.json({ admissions: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load admission applications');
  }
});

const reviewAdmissionSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']),
  adminRemarks: z.string().trim().max(300).optional().default(''),
  enrollStudent: z.boolean().optional().default(true),
});

app.patch('/api/admin/admissions/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = reviewAdmissionSchema.parse(req.body);

    const [existing] = await db
      .select()
      .from(admissions)
      .where(eq(admissions.id, id))
      .limit(1);
    if (!existing) {
      return res.status(404).json({ error: 'Admission application not found' });
    }

    const [updated] = await db
      .update(admissions)
      .set({
        status: parsed.status,
        adminRemarks: parsed.adminRemarks,
      })
      .where(eq(admissions.id, id))
      .returning();

    let enrolledStudent = null;
    if (parsed.status === 'approved' && parsed.enrollStudent && existing.status !== 'approved') {
      const [matchedClass] = await db
        .select()
        .from(classes)
        .where(ilike(classes.name, existing.applyingClass))
        .limit(1);

      const [parentRec] = await db
        .insert(parents)
        .values({
          name: existing.fatherName,
          email: existing.email || `${existing.applicationNumber.toLowerCase()}@parent.crestview.edu.in`,
          phone: existing.mobile,
          whatsappNumber: existing.mobile,
          address: existing.address,
        })
        .returning();

      const rollNumber = `CA-${Math.floor(2000 + Math.random() * 7999)}`;
      const [stu] = await db
        .insert(students)
        .values({
          rollNumber,
          admissionNumber: existing.applicationNumber,
          name: existing.studentName,
          fatherName: existing.fatherName,
          motherName: existing.motherName,
          dob: existing.dob,
          classId: matchedClass?.id ?? null,
          parentId: parentRec.id,
          phone: existing.mobile,
          email: existing.email,
          address: existing.address,
          photoUrl: existing.photoData,
          status: 'active',
        })
        .returning();
      enrolledStudent = stu;

      // Create initial tuition fee invoice
      if (matchedClass) {
        await db.insert(feeRecords).values({
          studentId: stu.id,
          title: `Admission & Term 1 Tuition — ${matchedClass.name}`,
          feeType: 'annual',
          amount: matchedClass.monthlyFee * 3,
          paidAmount: 0,
          dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
          status: 'pending',
        });
      }
    }

    if (parsed.status === 'approved' || parsed.status === 'rejected') {
      const statusMsg =
        parsed.status === 'approved'
          ? `Congratulations! Admission application ${existing.applicationNumber} for ${existing.studentName} has been APPROVED.${enrolledStudent ? ` Assigned Roll No: ${enrolledStudent.rollNumber}.` : ''} ${parsed.adminRemarks}`
          : `Update on admission application ${existing.applicationNumber} for ${existing.studentName}: Status is currently NOT APPROVED. ${parsed.adminRemarks}`;

      await sendWhatsAppNotification({
        recipientName: existing.fatherName,
        recipientPhone: existing.mobile,
        category: 'admission',
        message: statusMsg.trim(),
      });
    }

    res.json({ admission: updated, enrolledStudent });
  } catch (error) {
    handleRouteError(res, error, 'Failed to update admission status');
  }
});

// --- Exams CRUD ---
app.get('/api/admin/exams', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: exams.id,
        name: exams.name,
        term: exams.term,
        academicYear: exams.academicYear,
        classId: exams.classId,
        className: classes.name,
        startDate: exams.startDate,
        endDate: exams.endDate,
        published: exams.published,
      })
      .from(exams)
      .leftJoin(classes, eq(exams.classId, classes.id))
      .orderBy(desc(exams.createdAt));
    res.json({ exams: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load exams');
  }
});

const examSchema = z.object({
  name: z.string().trim().min(2).max(120),
  term: z.string().trim().min(2).max(40).default('Term 1'),
  academicYear: z.string().trim().min(4).max(20).default('2026–2027'),
  classId: z.coerce.number().int().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  published: z.boolean().default(true),
});

app.post('/api/admin/exams', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = examSchema.parse(req.body);
    const [created] = await db.insert(exams).values(parsed).returning();
    res.status(201).json({ exam: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to create exam');
  }
});

app.delete('/api/admin/exams/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(exams).where(eq(exams.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete exam');
  }
});

// --- Fees Management ---
app.get('/api/admin/fees', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: feeRecords.id,
        studentId: feeRecords.studentId,
        studentName: students.name,
        rollNumber: students.rollNumber,
        className: classes.name,
        parentName: parents.name,
        parentPhone: parents.whatsappNumber,
        title: feeRecords.title,
        feeType: feeRecords.feeType,
        amount: feeRecords.amount,
        paidAmount: feeRecords.paidAmount,
        dueDate: feeRecords.dueDate,
        status: feeRecords.status,
        paymentMethod: feeRecords.paymentMethod,
        transactionId: feeRecords.transactionId,
        receiptNumber: feeRecords.receiptNumber,
        paidAt: feeRecords.paidAt,
        reminderSentAt: feeRecords.reminderSentAt,
        createdAt: feeRecords.createdAt,
      })
      .from(feeRecords)
      .innerJoin(students, eq(feeRecords.studentId, students.id))
      .leftJoin(classes, eq(students.classId, classes.id))
      .leftJoin(parents, eq(students.parentId, parents.id))
      .orderBy(desc(feeRecords.createdAt));

    res.json({ fees: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load fee records');
  }
});

const createFeeSchema = z.object({
  studentId: z.coerce.number().int().positive().optional(),
  classId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(3).max(160),
  feeType: z.enum(['monthly', 'quarterly', 'annual', 'exam', 'transport']).default('monthly'),
  amount: z.coerce.number().int().positive(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

app.post('/api/admin/fees', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = createFeeSchema.parse(req.body);
    if (parsed.studentId) {
      const [created] = await db
        .insert(feeRecords)
        .values({
          studentId: parsed.studentId,
          title: parsed.title,
          feeType: parsed.feeType,
          amount: parsed.amount,
          paidAmount: 0,
          dueDate: parsed.dueDate,
          status: 'pending',
        })
        .returning();
      return res.status(201).json({ createdCount: 1, fee: created });
    }

    if (parsed.classId) {
      const classStudents = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.classId, parsed.classId));
      if (classStudents.length === 0) {
        return res.status(400).json({ error: 'No students enrolled in the selected class' });
      }
      const inserted = await db
        .insert(feeRecords)
        .values(
          classStudents.map((s) => ({
            studentId: s.id,
            title: parsed.title,
            feeType: parsed.feeType,
            amount: parsed.amount,
            paidAmount: 0,
            dueDate: parsed.dueDate,
            status: 'pending',
          }))
        )
        .returning();
      return res.status(201).json({ createdCount: inserted.length });
    }

    return res.status(400).json({ error: 'Provide either a studentId or classId' });
  } catch (error) {
    handleRouteError(res, error, 'Failed to create fee record');
  }
});

app.delete('/api/admin/fees/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(feeRecords).where(eq(feeRecords.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete fee record');
  }
});

app.post('/api/admin/fees/:id/remind', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [row] = await db
      .select({
        fee: feeRecords,
        studentName: students.name,
        rollNumber: students.rollNumber,
        parentName: parents.name,
        parentPhone: parents.whatsappNumber,
        studentPhone: students.phone,
      })
      .from(feeRecords)
      .innerJoin(students, eq(feeRecords.studentId, students.id))
      .leftJoin(parents, eq(students.parentId, parents.id))
      .where(eq(feeRecords.id, id))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: 'Fee record not found' });
    }

    const balance = Math.max(0, row.fee.amount - row.fee.paidAmount);
    const phone = row.parentPhone || row.studentPhone || '+91 98801 44510';
    const recipient = row.parentName || row.studentName;
    const msg = `Crestview Academy Fee Reminder: Rs. ${balance.toLocaleString('en-IN')} is due for ${row.studentName} (${row.rollNumber}) — "${row.fee.title}" by ${row.fee.dueDate}. Pay online via UPI or Card in the Parent Portal.`;

    await sendWhatsAppNotification({
      recipientName: recipient,
      recipientPhone: phone,
      category: 'fee_reminder',
      message: msg,
    });

    await db
      .update(feeRecords)
      .set({ reminderSentAt: new Date() })
      .where(eq(feeRecords.id, id));

    res.json({ reminded: true, message: msg });
  } catch (error) {
    handleRouteError(res, error, 'Failed to send fee reminder');
  }
});

app.post('/api/admin/fees/remind-all', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const unpaid = await db
      .select({
        fee: feeRecords,
        studentName: students.name,
        rollNumber: students.rollNumber,
        parentName: parents.name,
        parentPhone: parents.whatsappNumber,
        studentPhone: students.phone,
      })
      .from(feeRecords)
      .innerJoin(students, eq(feeRecords.studentId, students.id))
      .leftJoin(parents, eq(students.parentId, parents.id))
      .where(inArray(feeRecords.status, ['pending', 'overdue', 'partial']));

    let sentCount = 0;
    for (const row of unpaid) {
      const balance = Math.max(0, row.fee.amount - row.fee.paidAmount);
      const phone = row.parentPhone || row.studentPhone;
      if (!phone) continue;
      await sendWhatsAppNotification({
        recipientName: row.parentName || row.studentName,
        recipientPhone: phone,
        category: 'fee_reminder',
        message: `Crestview Academy Fee Reminder: Rs. ${balance.toLocaleString('en-IN')} is due for ${row.studentName} (${row.rollNumber}) — "${row.fee.title}" (Due: ${row.fee.dueDate}).`,
      });
      await db
        .update(feeRecords)
        .set({ reminderSentAt: new Date() })
        .where(eq(feeRecords.id, row.fee.id));
      sentCount++;
    }

    res.json({ sentCount });
  } catch (error) {
    handleRouteError(res, error, 'Failed to dispatch bulk fee reminders');
  }
});

// --- Notices & Holiday Management ---
app.get('/api/admin/notices', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db.select().from(notices).orderBy(desc(notices.createdAt));
    res.json({ notices: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load notices');
  }
});

const noticeSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(1500),
  category: z.enum(['notice', 'holiday', 'event', 'exam']).default('notice'),
  eventDate: z.string().optional().default(''),
  isHoliday: z.boolean().optional().default(false),
  targetAudience: z.enum(['all', 'parents', 'teachers', 'students']).default('all'),
  notifyParentsWhatsapp: z.boolean().optional().default(true),
});

app.post('/api/admin/notices', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const parsed = noticeSchema.parse(req.body);
    const isHoliday = parsed.isHoliday || parsed.category === 'holiday';

    const [created] = await db
      .insert(notices)
      .values({
        title: parsed.title,
        content: parsed.content,
        category: parsed.category,
        eventDate: parsed.eventDate || new Date().toISOString().slice(0, 10),
        isHoliday,
        targetAudience: parsed.targetAudience,
        published: true,
        whatsappNotified: parsed.notifyParentsWhatsapp,
        createdBy: req.appUser?.name || 'Administration',
      })
      .returning();

    let notifiedCount = 0;
    if (parsed.notifyParentsWhatsapp) {
      const allParents = await db.select().from(parents);
      const prefix = isHoliday ? 'HOLIDAY ANNOUNCEMENT' : 'SCHOOL NOTICE';
      for (const p of allParents) {
        if (!p.whatsappNumber) continue;
        await sendWhatsAppNotification({
          recipientName: p.name,
          recipientPhone: p.whatsappNumber,
          category: 'notice',
          message: `Crestview Academy ${prefix}: ${parsed.title}${parsed.eventDate ? ` (${parsed.eventDate})` : ''} — ${parsed.content}`,
        });
        notifiedCount++;
      }
    }

    res.status(201).json({ notice: created, notifiedCount });
  } catch (error) {
    handleRouteError(res, error, 'Failed to publish notice');
  }
});

app.delete('/api/admin/notices/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(notices).where(eq(notices.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete notice');
  }
});

// --- Website Content / Settings Management ---
const siteSettingsSchema = z.object({
  schoolName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().min(2).max(220),
  establishedYear: z.string().trim().max(12),
  affiliation: z.string().trim().max(180),
  aboutTitle: z.string().trim().min(4).max(200),
  aboutBody: z.string().trim().min(10).max(1500),
  principalName: z.string().trim().min(2).max(120),
  principalTitle: z.string().trim().max(160),
  principalMessage: z.string().trim().min(10).max(1500),
  address: z.string().trim().min(5).max(300),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email(),
  officeHours: z.string().trim().max(120),
  academicYear: z.string().trim().max(24),
  upiId: z.string().trim().min(3).max(80),
  whatsappEnabled: z.boolean().default(true),
});

app.put('/api/admin/site-settings', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = siteSettingsSchema.parse(req.body);
    const [existing] = await db.select().from(siteSettings).limit(1);
    if (!existing) {
      const [inserted] = await db.insert(siteSettings).values(parsed).returning();
      return res.json({ settings: inserted });
    }
    const [updated] = await db
      .update(siteSettings)
      .set({ ...parsed, updatedAt: new Date() })
      .where(eq(siteSettings.id, existing.id))
      .returning();
    res.json({ settings: updated });
  } catch (error) {
    handleRouteError(res, error, 'Failed to update website settings');
  }
});

// --- Photo Gallery Management ---
app.get('/api/admin/gallery', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(galleryPhotos)
      .orderBy(desc(galleryPhotos.createdAt));
    res.json({ gallery: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load gallery photos');
  }
});

const galleryPhotoSchema = z.object({
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().max(300).optional().default(''),
  category: z.enum(['Campus', 'Events', 'Sports', 'Academics']).default('Campus'),
  imageData: z
    .string()
    .min(10)
    .max(1_400_000)
    .refine(
      (val) =>
        /^data:image\/(jpeg|jpg|png|webp);base64,/.test(val) ||
        val.startsWith('/src/assets/images/'),
      'Upload a valid JPEG, PNG, or WebP image'
    ),
});

app.post('/api/admin/gallery', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const parsed = galleryPhotoSchema.parse(req.body);
    const [created] = await db
      .insert(galleryPhotos)
      .values({
        title: parsed.title,
        caption: parsed.caption,
        category: parsed.category,
        imageData: parsed.imageData,
        uploadedBy: req.appUser?.name || 'Administration',
      })
      .returning();
    res.status(201).json({ photo: created });
  } catch (error) {
    handleRouteError(res, error, 'Failed to upload gallery photo');
  }
});

app.delete('/api/admin/gallery/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await db.delete(galleryPhotos).where(eq(galleryPhotos.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete gallery photo');
  }
});

// --- Users, Passwords & Notification Logs ---
app.get('/api/admin/users', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        name: users.name,
        role: users.role,
        phone: users.phone,
        linkedEntityId: users.linkedEntityId,
        passwordHash: users.passwordHash,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    res.json({
      users: rows.map(({ passwordHash, ...rest }) => ({
        ...rest,
        hasPassword: Boolean(passwordHash),
      })),
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load users');
  }
});

const credentialSchema = z.object({
  role: z.enum(['admin', 'teacher', 'student', 'parent']),
  linkedEntityId: z.coerce.number().int().positive().nullable().optional(),
  username: z.string().trim().min(2).max(120),
  email: z.string().trim().max(120).optional().default(''),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(4).max(120),
});

app.post('/api/admin/credentials', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const parsed = credentialSchema.parse(req.body);
    const saved = await upsertPortalCredential({
      role: parsed.role,
      linkedEntityId: parsed.linkedEntityId ?? null,
      username: parsed.username,
      email: parsed.email || `${parsed.username.toLowerCase().replace(/[^a-z0-9]/g, '')}@portal.crestview.edu.in`,
      name: parsed.name,
      phone: parsed.phone,
      password: parsed.password,
    });
    res.json({ user: { ...saved, hasPassword: true } });
  } catch (error) {
    handleRouteError(res, error, 'Failed to save portal login credentials');
  }
});

app.patch('/api/admin/users/:id/role', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { role } = z.object({ role: z.enum(['admin', 'teacher', 'student', 'parent']) }).parse(req.body);
    const [updated] = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        name: users.name,
        role: users.role,
        phone: users.phone,
      });
    res.json({ user: updated });
  } catch (error) {
    handleRouteError(res, error, 'Failed to update user role');
  }
});

app.get('/api/admin/notifications', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(notificationLogs)
      .orderBy(desc(notificationLogs.createdAt))
      .limit(50);
    res.json({ logs: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load notification logs');
  }
});

// ==========================================
// 4. TEACHER WORKSPACE, ATTENDANCE & MARKS
// ==========================================

app.get('/api/teacher/workspace', requireAuth, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
  try {
    await ensureInitialSeed();
    const user = req.appUser!;
    let teacherProfile = null;

    if (user.role === 'admin' && req.query.teacherId) {
      const [t] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.id, Number(req.query.teacherId)))
        .limit(1);
      teacherProfile = t ?? null;
    } else if (user.role === 'teacher') {
      const [t] = user.linkedEntityId
        ? await db.select().from(teachers).where(eq(teachers.id, user.linkedEntityId)).limit(1)
        : await db
            .select()
            .from(teachers)
            .where(sql`lower(${teachers.email}) = ${user.email.toLowerCase()}`)
            .limit(1);
      teacherProfile = t ?? null;
    }

    const allClasses = await db
      .select()
      .from(classes)
      .orderBy(classes.gradeLevel, classes.section);

    const assignedClasses =
      user.role === 'teacher' && teacherProfile?.assignedClassId
        ? allClasses.filter((c) => c.id === teacherProfile!.assignedClassId)
        : allClasses;

    const classIds = assignedClasses.map((c) => c.id);
    const classStudents =
      classIds.length > 0
        ? await db
            .select({
              id: students.id,
              rollNumber: students.rollNumber,
              admissionNumber: students.admissionNumber,
              name: students.name,
              fatherName: students.fatherName,
              motherName: students.motherName,
              dob: students.dob,
              gender: students.gender,
              classId: students.classId,
              className: classes.name,
              parentId: students.parentId,
              parentName: parents.name,
              parentPhone: parents.whatsappNumber,
              email: students.email,
              phone: students.phone,
              address: students.address,
              photoUrl: students.photoUrl,
              status: students.status,
            })
            .from(students)
            .leftJoin(classes, eq(students.classId, classes.id))
            .leftJoin(parents, eq(students.parentId, parents.id))
            .where(inArray(students.classId, classIds))
            .orderBy(students.rollNumber)
        : [];

    const classSubjects =
      classIds.length > 0
        ? await db.select().from(subjects).where(inArray(subjects.classId, classIds))
        : [];

    const classExams =
      classIds.length > 0
        ? await db
            .select()
            .from(exams)
            .where(inArray(exams.classId, classIds))
            .orderBy(desc(exams.createdAt))
        : [];

    res.json({
      teacher: teacherProfile,
      classes: assignedClasses,
      students: classStudents,
      subjects: classSubjects,
      exams: classExams,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load teacher workspace');
  }
});

app.get('/api/attendance', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const classId = Number(req.query.classId);
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const monthPrefix = String(req.query.month || date.slice(0, 7)); // YYYY-MM

    if (!classId) {
      return res.status(400).json({ error: 'classId is required' });
    }

    const dailyRecords = await db
      .select()
      .from(attendance)
      .where(and(eq(attendance.classId, classId), eq(attendance.date, date)));

    const monthlyRecords = await db
      .select()
      .from(attendance)
      .where(
        and(eq(attendance.classId, classId), sql`${attendance.date} LIKE ${`${monthPrefix}%`}`)
      );

    res.json({ dailyRecords, monthlyRecords, date, month: monthPrefix });
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch attendance');
  }
});

const markAttendanceSchema = z.object({
  classId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notifyAbsentParents: z.boolean().default(true),
  entries: z.array(
    z.object({
      studentId: z.coerce.number().int().positive(),
      status: z.enum(['present', 'absent', 'late', 'excused']),
      remarks: z.string().max(200).optional().default(''),
    })
  ),
});

app.post('/api/attendance/mark', requireAuth, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
  try {
    const parsed = markAttendanceSchema.parse(req.body);
    const markedBy = req.appUser?.name || 'Teacher';

    const [cls] = await db
      .select()
      .from(classes)
      .where(eq(classes.id, parsed.classId))
      .limit(1);

    let notifiedCount = 0;

    for (const entry of parsed.entries) {
      let parentNotified = false;
      let notifiedAt: Date | null = null;

      if (entry.status === 'absent' && parsed.notifyAbsentParents) {
        const [existingRow] = await db
          .select()
          .from(attendance)
          .where(
            and(
              eq(attendance.studentId, entry.studentId),
              eq(attendance.date, parsed.date)
            )
          )
          .limit(1);

        if (!existingRow?.parentNotified) {
          const [stu] = await db
            .select({
              studentName: students.name,
              rollNumber: students.rollNumber,
              studentPhone: students.phone,
              parentName: parents.name,
              parentPhone: parents.whatsappNumber,
            })
            .from(students)
            .leftJoin(parents, eq(students.parentId, parents.id))
            .where(eq(students.id, entry.studentId))
            .limit(1);

          if (stu && (stu.parentPhone || stu.studentPhone)) {
            await sendWhatsAppNotification({
              recipientName: stu.parentName || stu.studentName,
              recipientPhone: stu.parentPhone || stu.studentPhone,
              category: 'attendance',
              message: `Crestview Academy Morning Attendance Alert (Before 10:00 AM): ${stu.studentName} (${stu.rollNumber}, ${cls?.name || 'Class'}) was marked ABSENT on ${parsed.date}. Please contact the school office if your child is on planned leave.`,
            });
            parentNotified = true;
            notifiedAt = new Date();
            notifiedCount++;
          }
        } else {
          parentNotified = true;
          notifiedAt = existingRow.notifiedAt;
        }
      }

      await db
        .insert(attendance)
        .values({
          studentId: entry.studentId,
          classId: parsed.classId,
          date: parsed.date,
          status: entry.status,
          markedBy,
          remarks: entry.remarks || '',
          parentNotified,
          notifiedAt,
        })
        .onConflictDoUpdate({
          target: [attendance.studentId, attendance.date],
          set: {
            status: entry.status,
            markedBy,
            remarks: entry.remarks || '',
            parentNotified,
            notifiedAt,
          },
        });
    }

    res.json({
      saved: parsed.entries.length,
      notifiedCount,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to save attendance');
  }
});

// --- Marks Entry ---
app.get('/api/marks', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const examId = Number(req.query.examId);
    if (!examId) {
      return res.status(400).json({ error: 'examId is required' });
    }
    const rows = await db
      .select()
      .from(examResults)
      .where(eq(examResults.examId, examId));
    res.json({ marks: rows });
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch marks');
  }
});

const saveMarksSchema = z.object({
  examId: z.coerce.number().int().positive(),
  entries: z.array(
    z.object({
      studentId: z.coerce.number().int().positive(),
      subjectId: z.coerce.number().int().positive(),
      marksObtained: z.coerce.number().int().min(0).max(500),
      maxMarks: z.coerce.number().int().min(10).max(500).default(100),
      remarks: z.string().max(120).optional().default(''),
    })
  ),
});

app.post('/api/marks/save', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const parsed = saveMarksSchema.parse(req.body);
    for (const item of parsed.entries) {
      const clampedMarks = Math.min(item.marksObtained, item.maxMarks);
      const grade = calculateGrade(clampedMarks, item.maxMarks);
      await db
        .insert(examResults)
        .values({
          examId: parsed.examId,
          studentId: item.studentId,
          subjectId: item.subjectId,
          marksObtained: clampedMarks,
          maxMarks: item.maxMarks,
          grade,
          remarks: item.remarks || (clampedMarks >= 85 ? 'Excellent' : clampedMarks >= 60 ? 'Good' : 'Keep Improving'),
        })
        .onConflictDoUpdate({
          target: [examResults.examId, examResults.studentId, examResults.subjectId],
          set: {
            marksObtained: clampedMarks,
            maxMarks: item.maxMarks,
            grade,
            remarks: item.remarks || (clampedMarks >= 85 ? 'Excellent' : clampedMarks >= 60 ? 'Good' : 'Keep Improving'),
          },
        });
    }
    res.json({ saved: parsed.entries.length });
  } catch (error) {
    handleRouteError(res, error, 'Failed to save examination marks');
  }
});

// ==========================================
// 5. PARENT, STUDENT & ONLINE PAYMENT ROUTES
// ==========================================

app.get('/api/portal/parent', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureInitialSeed();
    const user = req.appUser!;
    let parentRow = null;

    if (user.role === 'admin' && req.query.parentId) {
      const [p] = await db
        .select()
        .from(parents)
        .where(eq(parents.id, Number(req.query.parentId)))
        .limit(1);
      parentRow = p ?? null;
    } else if (user.role === 'admin') {
      const [firstP] = await db.select().from(parents).orderBy(parents.id).limit(1);
      parentRow = firstP ?? null;
    } else {
      const [p] = user.linkedEntityId
        ? await db.select().from(parents).where(eq(parents.id, user.linkedEntityId)).limit(1)
        : await db
            .select()
            .from(parents)
            .where(sql`lower(${parents.email}) = ${user.email.toLowerCase()}`)
            .limit(1);
      parentRow = p ?? null;
    }

    const publishedNotices = await db
      .select()
      .from(notices)
      .where(eq(notices.published, true))
      .orderBy(desc(notices.createdAt))
      .limit(15);

    if (!parentRow) {
      return res.json({
        parent: null,
        children: [],
        notices: publishedNotices,
        notifications: [],
      });
    }

    const childrenRows = await db
      .select({
        id: students.id,
        rollNumber: students.rollNumber,
        admissionNumber: students.admissionNumber,
        name: students.name,
        fatherName: students.fatherName,
        motherName: students.motherName,
        dob: students.dob,
        gender: students.gender,
        classId: students.classId,
        className: classes.name,
        parentId: students.parentId,
        email: students.email,
        phone: students.phone,
        address: students.address,
        photoUrl: students.photoUrl,
        status: students.status,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(eq(students.parentId, parentRow.id));

    const childrenDetailed = await Promise.all(
      childrenRows.map(async (child) => {
        const [attRows, feeRows, reportCards] = await Promise.all([
          db
            .select()
            .from(attendance)
            .where(eq(attendance.studentId, child.id))
            .orderBy(desc(attendance.date))
            .limit(30),
          db
            .select()
            .from(feeRecords)
            .where(eq(feeRecords.studentId, child.id))
            .orderBy(desc(feeRecords.dueDate)),
          buildStudentReportCards(child.id),
        ]);

        return {
          student: child,
          attendance: attRows,
          fees: feeRows.map((f) => ({
            ...f,
            studentName: child.name,
            rollNumber: child.rollNumber,
            className: child.className || 'Unassigned',
          })),
          reportCards: reportCards ?? [],
        };
      })
    );

    const parentNotifications = await db
      .select()
      .from(notificationLogs)
      .where(eq(notificationLogs.recipientPhone, parentRow.whatsappNumber))
      .orderBy(desc(notificationLogs.createdAt))
      .limit(15);

    res.json({
      parent: parentRow,
      children: childrenDetailed,
      notices: publishedNotices,
      notifications: parentNotifications,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load parent dashboard');
  }
});

app.get('/api/portal/student', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureInitialSeed();
    const user = req.appUser!;
    let studentRow = null;

    if (user.role === 'admin' && req.query.studentId) {
      const [s] = await db
        .select()
        .from(students)
        .where(eq(students.id, Number(req.query.studentId)))
        .limit(1);
      studentRow = s ?? null;
    } else if (user.role === 'admin') {
      const [firstS] = await db.select().from(students).orderBy(students.id).limit(1);
      studentRow = firstS ?? null;
    } else {
      const [s] = user.linkedEntityId
        ? await db.select().from(students).where(eq(students.id, user.linkedEntityId)).limit(1)
        : await db
            .select()
            .from(students)
            .where(sql`lower(${students.email}) = ${user.email.toLowerCase()}`)
            .limit(1);
      studentRow = s ?? null;
    }

    const publishedNotices = await db
      .select()
      .from(notices)
      .where(eq(notices.published, true))
      .orderBy(desc(notices.createdAt))
      .limit(15);

    if (!studentRow) {
      return res.json({
        student: null,
        classInfo: null,
        subjects: [],
        attendance: [],
        fees: [],
        reportCards: [],
        notices: publishedNotices,
      });
    }

    const [classInfo] = studentRow.classId
      ? await db.select().from(classes).where(eq(classes.id, studentRow.classId)).limit(1)
      : [null];

    const [classSubjects, attRows, feeRows, reportCards] = await Promise.all([
      studentRow.classId
        ? db.select().from(subjects).where(eq(subjects.classId, studentRow.classId))
        : Promise.resolve([]),
      db
        .select()
        .from(attendance)
        .where(eq(attendance.studentId, studentRow.id))
        .orderBy(desc(attendance.date))
        .limit(30),
      db
        .select()
        .from(feeRecords)
        .where(eq(feeRecords.studentId, studentRow.id))
        .orderBy(desc(feeRecords.dueDate)),
      buildStudentReportCards(studentRow.id),
    ]);

    res.json({
      student: { ...studentRow, className: classInfo?.name || 'Unassigned' },
      classInfo,
      subjects: classSubjects,
      attendance: attRows,
      fees: feeRows.map((f) => ({
        ...f,
        studentName: studentRow.name,
        rollNumber: studentRow.rollNumber,
        className: classInfo?.name || 'Unassigned',
      })),
      reportCards: reportCards ?? [],
      notices: publishedNotices,
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to load student dashboard');
  }
});

// --- Online Fee Payment (UPI / Payment Gateway) ---
const payFeeSchema = z.object({
  paymentMethod: z.enum(['UPI', 'Card', 'NetBanking', 'Cash']).default('UPI'),
  upiReference: z.string().trim().max(80).optional().default(''),
});

app.post('/api/fees/:id/pay', requireAuth, async (req: AuthRequest, res) => {
  try {
    const feeId = Number(req.params.id);
    const parsed = payFeeSchema.parse(req.body);
    const user = req.appUser!;

    const [row] = await db
      .select({
        fee: feeRecords,
        student: students,
        parent: parents,
        className: classes.name,
      })
      .from(feeRecords)
      .innerJoin(students, eq(feeRecords.studentId, students.id))
      .leftJoin(parents, eq(students.parentId, parents.id))
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(eq(feeRecords.id, feeId))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: 'Fee record not found' });
    }

    // Strict ownership verification
    const userEmail = user.email.toLowerCase();
    const isOwner =
      user.role === 'admin' ||
      (user.role === 'student' && (user.linkedEntityId === row.student.id || row.student.email.toLowerCase() === userEmail)) ||
      (user.role === 'parent' && row.parent && (user.linkedEntityId === row.parent.id || row.parent.email.toLowerCase() === userEmail));

    if (!isOwner) {
      return res.status(403).json({ error: 'Forbidden: You cannot pay another student’s fee record' });
    }

    if (row.fee.status === 'paid') {
      return res.status(400).json({ error: 'This fee invoice has already been paid' });
    }

    const prefix = parsed.paymentMethod === 'UPI' ? 'UPI' : parsed.paymentMethod === 'Card' ? 'CRD' : parsed.paymentMethod === 'NetBanking' ? 'NBK' : 'CSH';
    const transactionId =
      parsed.upiReference ||
      `${prefix}${Date.now().toString().slice(-8)}${Math.floor(100 + Math.random() * 899)}`;
    const receiptNumber = `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const [updated] = await db
      .update(feeRecords)
      .set({
        paidAmount: row.fee.amount,
        status: 'paid',
        paymentMethod: parsed.paymentMethod,
        transactionId,
        receiptNumber,
        paidAt: new Date(),
      })
      .where(eq(feeRecords.id, feeId))
      .returning();

    const phone = row.parent?.whatsappNumber || row.student.phone;
    if (phone) {
      await sendWhatsAppNotification({
        recipientName: row.parent?.name || row.student.name,
        recipientPhone: phone,
        category: 'payment_receipt',
        message: `Crestview Academy Payment Confirmed: Received Rs. ${row.fee.amount.toLocaleString('en-IN')} via ${parsed.paymentMethod} for ${row.student.name} (${row.student.rollNumber}). Receipt No: ${receiptNumber} | Ref: ${transactionId}.`,
      });
    }

    res.json({
      fee: {
        ...updated,
        studentName: row.student.name,
        rollNumber: row.student.rollNumber,
        className: row.className || 'Unassigned',
      },
    });
  } catch (error) {
    handleRouteError(res, error, 'Failed to process fee payment');
  }
});

// ==========================================
// 6. VITE DEV / PRODUCTION STATIC SERVING
// ==========================================

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`School Management System running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
