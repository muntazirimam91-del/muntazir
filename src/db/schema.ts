import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').notNull().default(''),
  email: text('email').notNull(),
  name: text('name').notNull().default(''),
  role: text('role').notNull().default('parent'), // 'admin' | 'teacher' | 'student' | 'parent'
  phone: text('phone').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  linkedEntityId: integer('linked_entity_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  schoolName: text('school_name').notNull().default('Crestview Academy'),
  tagline: text('tagline').notNull().default('Excellence in Scholarship, Character, and Community'),
  establishedYear: text('established_year').notNull().default('1998'),
  affiliation: text('affiliation').notNull().default('CBSE Senior Secondary · K–12 Co-Educational'),
  aboutTitle: text('about_title').notNull().default('Building thoughtful, capable learners from Grade 1 to Grade 12'),
  aboutBody: text('about_body')
    .notNull()
    .default(
      'Crestview Academy combines rigorous academics, hands-on STEM laboratories, athletics, and individualized mentorship. Across 14 acres of purpose-built classrooms and learning spaces, our faculty guide students to think clearly, collaborate honestly, and lead with discipline.'
    ),
  principalName: text('principal_name').notNull().default('Dr. Meera Deshmukh'),
  principalTitle: text('principal_title').notNull().default('Principal · M.Ed., Ph.D. in Educational Leadership'),
  principalMessage: text('principal_message')
    .notNull()
    .default(
      'Every child enters our campus with natural curiosity. Our responsibility as educators and parents working together is to protect that curiosity while building strong habits of reading, analytical reasoning, and empathy. Through transparent communication, timely attendance tracking, and clear academic milestones, we ensure no student is ever left behind.'
    ),
  address: text('address').notNull().default('42 Knowledge Park Avenue, Sector 18, Bengaluru 560103'),
  phone: text('phone').notNull().default('+91 80 4128 9400'),
  email: text('email').notNull().default('admissions@crestviewacademy.edu.in'),
  officeHours: text('office_hours').notNull().default('Mon – Sat · 8:00 AM – 4:00 PM'),
  academicYear: text('academic_year').notNull().default('2026–2027'),
  upiId: text('upi_id').notNull().default('crestview.fees@sbi'),
  whatsappEnabled: boolean('whatsapp_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(), // e.g., "Grade 10 - A"
  gradeLevel: integer('grade_level').notNull(),
  section: text('section').notNull().default('A'),
  academicYear: text('academic_year').notNull().default('2026–2027'),
  monthlyFee: integer('monthly_fee').notNull().default(4500),
  annualFee: integer('annual_fee').notNull().default(52000),
  roomNumber: text('room_number').notNull().default('B-101'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  classId: integer('class_id')
    .references(() => classes.id, { onDelete: 'cascade' })
    .notNull(),
  maxMarks: integer('max_marks').notNull().default(100),
  passingMarks: integer('passing_marks').notNull().default(35),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teachers = pgTable('teachers', {
  id: serial('id').primaryKey(),
  employeeId: text('employee_id').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  qualification: text('qualification').notNull().default('M.Sc., B.Ed.'),
  specialization: text('specialization').notNull().default('Mathematics'),
  assignedClassId: integer('assigned_class_id').references(() => classes.id, {
    onDelete: 'set null',
  }),
  joiningDate: text('joining_date').notNull().default('2022-06-01'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  whatsappNumber: text('whatsapp_number').notNull(),
  occupation: text('occupation').notNull().default(''),
  address: text('address').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  rollNumber: text('roll_number').notNull().unique(),
  admissionNumber: text('admission_number').notNull().unique(),
  name: text('name').notNull(),
  fatherName: text('father_name').notNull(),
  motherName: text('mother_name').notNull(),
  dob: text('dob').notNull(), // YYYY-MM-DD
  gender: text('gender').notNull().default('Other'),
  classId: integer('class_id')
    .references(() => classes.id, { onDelete: 'set null' }),
  parentId: integer('parent_id').references(() => parents.id, {
    onDelete: 'set null',
  }),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  address: text('address').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const admissions = pgTable('admissions', {
  id: serial('id').primaryKey(),
  applicationNumber: text('application_number').notNull().unique(),
  studentName: text('student_name').notNull(),
  fatherName: text('father_name').notNull(),
  motherName: text('mother_name').notNull(),
  dob: text('dob').notNull(),
  applyingClass: text('applying_class').notNull(),
  mobile: text('mobile').notNull(),
  email: text('email').notNull().default(''),
  address: text('address').notNull(),
  photoData: text('photo_data').notNull().default(''),
  documentsSummary: text('documents_summary').notNull().default('[]'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  adminRemarks: text('admin_remarks').notNull().default(''),
  whatsappSent: boolean('whatsapp_sent').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feeRecords = pgTable('fee_records', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  feeType: text('fee_type').notNull().default('monthly'), // 'monthly' | 'quarterly' | 'annual' | 'exam' | 'transport'
  amount: integer('amount').notNull(),
  paidAmount: integer('paid_amount').notNull().default(0),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('pending'), // 'paid' | 'pending' | 'partial' | 'overdue'
  paymentMethod: text('payment_method').notNull().default(''),
  transactionId: text('transaction_id').notNull().default(''),
  receiptNumber: text('receipt_number').notNull().default(''),
  paidAt: timestamp('paid_at'),
  reminderSentAt: timestamp('reminder_sent_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendance = pgTable(
  'attendance',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    classId: integer('class_id')
      .references(() => classes.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('present'), // 'present' | 'absent' | 'late' | 'excused'
    markedBy: text('marked_by').notNull().default(''),
    remarks: text('remarks').notNull().default(''),
    parentNotified: boolean('parent_notified').notNull().default(false),
    notifiedAt: timestamp('notified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('attendance_student_date_idx').on(table.studentId, table.date)]
);

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  term: text('term').notNull().default('Term 1'),
  academicYear: text('academic_year').notNull().default('2026–2027'),
  classId: integer('class_id')
    .references(() => classes.id, { onDelete: 'cascade' })
    .notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  published: boolean('published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const examResults = pgTable(
  'exam_results',
  {
    id: serial('id').primaryKey(),
    examId: integer('exam_id')
      .references(() => exams.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    marksObtained: integer('marks_obtained').notNull(),
    maxMarks: integer('max_marks').notNull().default(100),
    grade: text('grade').notNull().default('B'),
    remarks: text('remarks').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('exam_results_exam_student_subject_idx').on(
      table.examId,
      table.studentId,
      table.subjectId
    ),
  ]
);

export const notices = pgTable('notices', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('notice'), // 'notice' | 'holiday' | 'event' | 'exam'
  eventDate: text('event_date').notNull().default(''),
  isHoliday: boolean('is_holiday').notNull().default(false),
  targetAudience: text('target_audience').notNull().default('all'),
  published: boolean('published').notNull().default(true),
  whatsappNotified: boolean('whatsapp_notified').notNull().default(false),
  createdBy: text('created_by').notNull().default('Administration'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationLogs = pgTable('notification_logs', {
  id: serial('id').primaryKey(),
  channel: text('channel').notNull().default('whatsapp'), // 'whatsapp' | 'sms'
  recipientName: text('recipient_name').notNull(),
  recipientPhone: text('recipient_phone').notNull(),
  category: text('category').notNull(), // 'admission' | 'attendance' | 'fee_reminder' | 'notice' | 'payment_receipt'
  message: text('message').notNull(),
  deliveryStatus: text('delivery_status').notNull().default('queued'), // 'sent' | 'queued'
  externalMessageId: text('external_message_id').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const galleryPhotos = pgTable('gallery_photos', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  caption: text('caption').notNull().default(''),
  category: text('category').notNull().default('Campus'), // 'Campus' | 'Events' | 'Sports' | 'Academics'
  imageData: text('image_data').notNull(),
  uploadedBy: text('uploaded_by').notNull().default('Administration'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

