import { sql } from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';

let seededChecked = false;

export function calculateGrade(marksObtained: number, maxMarks: number): string {
  const pct = maxMarks > 0 ? (marksObtained / maxMarks) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 35) return 'D';
  return 'F';
}

export async function ensureInitialSeed(): Promise<void> {
  if (seededChecked) return;

  try {
    // Ensure site settings exist
    const [{ count: settingsCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(siteSettings);

    if (settingsCount === 0) {
      await db.insert(siteSettings).values({
        schoolName: 'Crestview Academy',
        tagline: 'Excellence in Scholarship, Character, and Community',
        establishedYear: '1998',
        affiliation: 'CBSE Senior Secondary · K–12 Co-Educational',
        aboutTitle: 'Building thoughtful, capable learners from Grade 1 to Grade 12',
        aboutBody:
          'Crestview Academy combines rigorous academics, hands-on STEM laboratories, athletics, and individualized mentorship. Across 14 acres of purpose-built classrooms and learning spaces, our faculty guide students to think clearly, collaborate honestly, and lead with discipline.',
        principalName: 'Dr. Meera Deshmukh',
        principalTitle: 'Principal · M.Ed., Ph.D. in Educational Leadership',
        principalMessage:
          'Every child enters our campus with natural curiosity. Our responsibility as educators and parents working together is to protect that curiosity while building strong habits of reading, analytical reasoning, and empathy. Through transparent communication, timely attendance tracking, and clear academic milestones, we ensure no student is ever left behind.',
        address: '42 Knowledge Park Avenue, Sector 18, Bengaluru 560103',
        phone: '+91 80 4128 9400',
        email: 'admissions@crestviewacademy.edu.in',
        officeHours: 'Mon – Sat · 8:00 AM – 4:00 PM',
        academicYear: '2026–2027',
        upiId: 'crestview.fees@sbi',
        whatsappEnabled: true,
      });
    }

    const [{ count: classCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(classes);

    if (classCount > 0) {
      seededChecked = true;
      return;
    }

    // Seed Classes
    const insertedClasses = await db
      .insert(classes)
      .values([
        { name: 'Grade 8 - A', gradeLevel: 8, section: 'A', academicYear: '2026–2027', monthlyFee: 4200, annualFee: 48000, roomNumber: 'A-204' },
        { name: 'Grade 9 - A', gradeLevel: 9, section: 'A', academicYear: '2026–2027', monthlyFee: 4500, annualFee: 52000, roomNumber: 'B-102' },
        { name: 'Grade 10 - A', gradeLevel: 10, section: 'A', academicYear: '2026–2027', monthlyFee: 4800, annualFee: 56000, roomNumber: 'B-201' },
        { name: 'Grade 11 - Science', gradeLevel: 11, section: 'S', academicYear: '2026–2027', monthlyFee: 5400, annualFee: 62000, roomNumber: 'C-301' },
        { name: 'Grade 12 - Science', gradeLevel: 12, section: 'S', academicYear: '2026–2027', monthlyFee: 5600, annualFee: 65000, roomNumber: 'C-305' },
      ])
      .returning();

    const [c8, c9, c10, c11, c12] = insertedClasses;

    // Seed Subjects for each class
    const subjectTemplates = [
      { name: 'Mathematics', code: 'MATH' },
      { name: 'Physics & Science', code: 'SCI' },
      { name: 'English Literature', code: 'ENG' },
      { name: 'Computer Science', code: 'CS' },
      { name: 'Social Studies', code: 'SST' },
    ];

    const allSubjectsPayload = insertedClasses.flatMap((cls) =>
      subjectTemplates.map((sub) => ({
        name: sub.name,
        code: `${sub.code}-${cls.gradeLevel}`,
        classId: cls.id,
        maxMarks: 100,
        passingMarks: 35,
      }))
    );

    const insertedSubjects = await db.insert(subjects).values(allSubjectsPayload).returning();

    // Seed Teachers
    await db.insert(teachers).values([
      {
        employeeId: 'TCH-2019-01',
        name: 'Rajeshwari Nair',
        email: 'r.nair@crestviewacademy.edu.in',
        phone: '+91 98450 22101',
        qualification: 'M.Sc. Mathematics, B.Ed.',
        specialization: 'Mathematics',
        assignedClassId: c10.id,
        joiningDate: '2019-06-10',
        status: 'active',
      },
      {
        employeeId: 'TCH-2020-04',
        name: 'Arvind Kulkarni',
        email: 'a.kulkarni@crestviewacademy.edu.in',
        phone: '+91 98450 22102',
        qualification: 'M.Sc. Physics, B.Ed.',
        specialization: 'Physics & STEM',
        assignedClassId: c9.id,
        joiningDate: '2020-07-01',
        status: 'active',
      },
      {
        employeeId: 'TCH-2021-08',
        name: 'Farhana Siddiqui',
        email: 'f.siddiqui@crestviewacademy.edu.in',
        phone: '+91 98450 22103',
        qualification: 'M.A. English, B.Ed.',
        specialization: 'English Literature',
        assignedClassId: c8.id,
        joiningDate: '2021-04-15',
        status: 'active',
      },
      {
        employeeId: 'TCH-2018-02',
        name: 'Siddharth Menon',
        email: 's.menon@crestviewacademy.edu.in',
        phone: '+91 98450 22104',
        qualification: 'M.Tech Computer Science',
        specialization: 'Computer Science',
        assignedClassId: c11.id,
        joiningDate: '2018-08-01',
        status: 'active',
      },
      {
        employeeId: 'TCH-2022-11',
        name: 'Kavita Sharma',
        email: 'k.sharma@crestviewacademy.edu.in',
        phone: '+91 98450 22105',
        qualification: 'M.Sc. Chemistry, B.Ed.',
        specialization: 'Chemistry',
        assignedClassId: c12.id,
        joiningDate: '2022-06-01',
        status: 'active',
      },
    ]);

    // Seed Parents
    const insertedParents = await db
      .insert(parents)
      .values([
        {
          name: 'Vikramaditya Rao',
          email: 'vikram.rao@example.com',
          phone: '+91 98801 44510',
          whatsappNumber: '+91 98801 44510',
          occupation: 'Civil Engineer',
          address: '14 Indiranagar 2nd Stage, Bengaluru',
        },
        {
          name: 'Ananya Chatterjee',
          email: 'ananya.chatterjee@example.com',
          phone: '+91 98801 44511',
          whatsappNumber: '+91 98801 44511',
          occupation: 'Pediatrician',
          address: '88 Koramangala 4th Block, Bengaluru',
        },
        {
          name: 'Imran Qureshi',
          email: 'imran.qureshi@example.com',
          phone: '+91 98801 44512',
          whatsappNumber: '+91 98801 44512',
          occupation: 'Architect',
          address: '29 HSR Layout Sector 2, Bengaluru',
        },
        {
          name: 'Prakash Iyer',
          email: 'prakash.iyer@example.com',
          phone: '+91 98801 44513',
          whatsappNumber: '+91 98801 44513',
          occupation: 'Chartered Accountant',
          address: '5 Jayanagar 3rd Block, Bengaluru',
        },
        {
          name: 'Sunita Deshpande',
          email: 'sunita.deshpande@example.com',
          phone: '+91 98801 44514',
          whatsappNumber: '+91 98801 44514',
          occupation: 'University Professor',
          address: '112 Whitefield Main Road, Bengaluru',
        },
      ])
      .returning();

    const [p1, p2, p3, p4, p5] = insertedParents;

    // Seed Students
    const insertedStudents = await db
      .insert(students)
      .values([
        {
          rollNumber: 'CA-1001',
          admissionNumber: 'CRV-2023-0101',
          name: 'Aarav Rao',
          fatherName: 'Vikramaditya Rao',
          motherName: 'Nandini Rao',
          dob: '2011-04-18',
          gender: 'Male',
          classId: c10.id,
          parentId: p1.id,
          email: 'aarav.rao@student.crestview.edu.in',
          phone: '+91 98801 44510',
          address: '14 Indiranagar 2nd Stage, Bengaluru',
          status: 'active',
        },
        {
          rollNumber: 'CA-1002',
          admissionNumber: 'CRV-2023-0102',
          name: 'Diya Chatterjee',
          fatherName: 'Subhajit Chatterjee',
          motherName: 'Ananya Chatterjee',
          dob: '2011-08-24',
          gender: 'Female',
          classId: c10.id,
          parentId: p2.id,
          email: 'diya.chatterjee@student.crestview.edu.in',
          phone: '+91 98801 44511',
          address: '88 Koramangala 4th Block, Bengaluru',
          status: 'active',
        },
        {
          rollNumber: 'CA-1003',
          admissionNumber: 'CRV-2023-0103',
          name: 'Zayd Qureshi',
          fatherName: 'Imran Qureshi',
          motherName: 'Sana Qureshi',
          dob: '2011-01-12',
          gender: 'Male',
          classId: c10.id,
          parentId: p3.id,
          email: 'zayd.qureshi@student.crestview.edu.in',
          phone: '+91 98801 44512',
          address: '29 HSR Layout Sector 2, Bengaluru',
          status: 'active',
        },
        {
          rollNumber: 'CA-0901',
          admissionNumber: 'CRV-2024-0211',
          name: 'Rohan Iyer',
          fatherName: 'Prakash Iyer',
          motherName: 'Lakshmi Iyer',
          dob: '2012-06-05',
          gender: 'Male',
          classId: c9.id,
          parentId: p4.id,
          email: 'rohan.iyer@student.crestview.edu.in',
          phone: '+91 98801 44513',
          address: '5 Jayanagar 3rd Block, Bengaluru',
          status: 'active',
        },
        {
          rollNumber: 'CA-0902',
          admissionNumber: 'CRV-2024-0212',
          name: 'Anika Deshpande',
          fatherName: 'Milind Deshpande',
          motherName: 'Sunita Deshpande',
          dob: '2012-11-19',
          gender: 'Female',
          classId: c9.id,
          parentId: p5.id,
          email: 'anika.deshpande@student.crestview.edu.in',
          phone: '+91 98801 44514',
          address: '112 Whitefield Main Road, Bengaluru',
          status: 'active',
        },
        {
          rollNumber: 'CA-0801',
          admissionNumber: 'CRV-2025-0301',
          name: 'Kabir Rao',
          fatherName: 'Vikramaditya Rao',
          motherName: 'Nandini Rao',
          dob: '2013-09-03',
          gender: 'Male',
          classId: c8.id,
          parentId: p1.id,
          email: 'kabir.rao@student.crestview.edu.in',
          phone: '+91 98801 44510',
          address: '14 Indiranagar 2nd Stage, Bengaluru',
          status: 'active',
        },
      ])
      .returning();

    const [s1, s2, s3, s4, s5, s6] = insertedStudents;

    // Seed Fee Records
    await db.insert(feeRecords).values([
      {
        studentId: s1.id,
        title: 'Annual Academic Tuition — 2026–2027 (Term 1)',
        feeType: 'annual',
        amount: 28000,
        paidAmount: 28000,
        dueDate: '2026-07-15',
        status: 'paid',
        paymentMethod: 'UPI',
        transactionId: 'UPI260714889123',
        receiptNumber: 'RCP-2026-1001',
        paidAt: new Date('2026-07-12T09:42:00Z'),
      },
      {
        studentId: s1.id,
        title: 'Monthly Tuition & Lab Fee — December 2026',
        feeType: 'monthly',
        amount: 4800,
        paidAmount: 0,
        dueDate: '2026-12-15',
        status: 'pending',
      },
      {
        studentId: s2.id,
        title: 'Annual Academic Tuition — 2026–2027 (Term 1)',
        feeType: 'annual',
        amount: 28000,
        paidAmount: 28000,
        dueDate: '2026-07-15',
        status: 'paid',
        paymentMethod: 'Card',
        transactionId: 'GW260710551290',
        receiptNumber: 'RCP-2026-1002',
        paidAt: new Date('2026-07-10T11:15:00Z'),
      },
      {
        studentId: s2.id,
        title: 'Monthly Tuition & Lab Fee — December 2026',
        feeType: 'monthly',
        amount: 4800,
        paidAmount: 4800,
        dueDate: '2026-12-15',
        status: 'paid',
        paymentMethod: 'UPI',
        transactionId: 'UPI261202918442',
        receiptNumber: 'RCP-2026-1009',
        paidAt: new Date('2026-12-02T08:30:00Z'),
      },
      {
        studentId: s3.id,
        title: 'Monthly Tuition & Lab Fee — November 2026',
        feeType: 'monthly',
        amount: 4800,
        paidAmount: 0,
        dueDate: '2026-11-15',
        status: 'overdue',
      },
      {
        studentId: s4.id,
        title: 'Quarterly Tuition Fee — Q3 2026',
        feeType: 'quarterly',
        amount: 13500,
        paidAmount: 13500,
        dueDate: '2026-10-15',
        status: 'paid',
        paymentMethod: 'NetBanking',
        transactionId: 'NB261011349012',
        receiptNumber: 'RCP-2026-1005',
        paidAt: new Date('2026-10-11T14:20:00Z'),
      },
      {
        studentId: s5.id,
        title: 'Monthly Tuition Fee — December 2026',
        feeType: 'monthly',
        amount: 4500,
        paidAmount: 0,
        dueDate: '2026-12-15',
        status: 'pending',
      },
      {
        studentId: s6.id,
        title: 'Monthly Tuition Fee — December 2026',
        feeType: 'monthly',
        amount: 4200,
        paidAmount: 0,
        dueDate: '2026-12-15',
        status: 'pending',
      },
    ]);

    // Seed Attendance for recent days
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

    await db.insert(attendance).values([
      { studentId: s1.id, classId: c10.id, date: todayStr, status: 'present', markedBy: 'Rajeshwari Nair' },
      { studentId: s2.id, classId: c10.id, date: todayStr, status: 'present', markedBy: 'Rajeshwari Nair' },
      {
        studentId: s3.id,
        classId: c10.id,
        date: todayStr,
        status: 'absent',
        markedBy: 'Rajeshwari Nair',
        remarks: 'Parent informed before 10:00 AM',
        parentNotified: true,
        notifiedAt: new Date(),
      },
      { studentId: s4.id, classId: c9.id, date: todayStr, status: 'present', markedBy: 'Arvind Kulkarni' },
      { studentId: s5.id, classId: c9.id, date: todayStr, status: 'present', markedBy: 'Arvind Kulkarni' },
      { studentId: s6.id, classId: c8.id, date: todayStr, status: 'present', markedBy: 'Farhana Siddiqui' },
      // Previous days
      { studentId: s1.id, classId: c10.id, date: yesterday, status: 'present', markedBy: 'Rajeshwari Nair' },
      { studentId: s2.id, classId: c10.id, date: yesterday, status: 'present', markedBy: 'Rajeshwari Nair' },
      { studentId: s3.id, classId: c10.id, date: yesterday, status: 'present', markedBy: 'Rajeshwari Nair' },
      { studentId: s1.id, classId: c10.id, date: twoDaysAgo, status: 'present', markedBy: 'Rajeshwari Nair' },
      { studentId: s2.id, classId: c10.id, date: twoDaysAgo, status: 'late', markedBy: 'Rajeshwari Nair' },
      { studentId: s3.id, classId: c10.id, date: twoDaysAgo, status: 'present', markedBy: 'Rajeshwari Nair' },
    ]);

    // Seed Exams
    const insertedExams = await db
      .insert(exams)
      .values([
        {
          name: 'Mid-Term Examination 2026',
          term: 'Term 1',
          academicYear: '2026–2027',
          classId: c10.id,
          startDate: '2026-09-14',
          endDate: '2026-09-25',
          published: true,
        },
        {
          name: 'Mid-Term Examination 2026',
          term: 'Term 1',
          academicYear: '2026–2027',
          classId: c9.id,
          startDate: '2026-09-14',
          endDate: '2026-09-25',
          published: true,
        },
      ])
      .returning();

    const [exam10, exam9] = insertedExams;
    const c10Subjects = insertedSubjects.filter((sub) => sub.classId === c10.id);
    const c9Subjects = insertedSubjects.filter((sub) => sub.classId === c9.id);

    const marksMap10: Record<number, number[]> = {
      [s1.id]: [94, 91, 88, 96, 89],
      [s2.id]: [97, 95, 93, 92, 94],
      [s3.id]: [78, 82, 85, 88, 76],
    };

    const examResultRows = [];
    for (const student of [s1, s2, s3]) {
      const scores = marksMap10[student.id];
      for (let i = 0; i < c10Subjects.length; i++) {
        const score = scores[i] ?? 80;
        examResultRows.push({
          examId: exam10.id,
          studentId: student.id,
          subjectId: c10Subjects[i].id,
          marksObtained: score,
          maxMarks: 100,
          grade: calculateGrade(score, 100),
          remarks: score >= 90 ? 'Outstanding' : score >= 75 ? 'Very Good' : 'Good Progress',
        });
      }
    }

    const marksMap9: Record<number, number[]> = {
      [s4.id]: [86, 84, 81, 90, 82],
      [s5.id]: [92, 89, 95, 91, 90],
    };
    for (const student of [s4, s5]) {
      const scores = marksMap9[student.id];
      for (let i = 0; i < c9Subjects.length; i++) {
        const score = scores[i] ?? 82;
        examResultRows.push({
          examId: exam9.id,
          studentId: student.id,
          subjectId: c9Subjects[i].id,
          marksObtained: score,
          maxMarks: 100,
          grade: calculateGrade(score, 100),
          remarks: score >= 90 ? 'Distinction' : 'Commendable',
        });
      }
    }

    await db.insert(examResults).values(examResultRows);

    // Seed Admissions
    await db.insert(admissions).values([
      {
        applicationNumber: 'ADM-2026-4102',
        studentName: 'Ishaan Verma',
        fatherName: 'Deepak Verma',
        motherName: 'Shalini Verma',
        dob: '2014-03-11',
        applyingClass: 'Grade 8 - A',
        mobile: '+91 98451 77820',
        email: 'deepak.verma@example.com',
        address: '45 Sarjapur Road, Bengaluru',
        documentsSummary: JSON.stringify(['Birth Certificate.pdf', 'Previous Report Card.pdf']),
        status: 'pending',
        whatsappSent: true,
      },
      {
        applicationNumber: 'ADM-2026-4103',
        studentName: 'Meera Krishnan',
        fatherName: 'Suresh Krishnan',
        motherName: 'Divya Krishnan',
        dob: '2012-07-22',
        applyingClass: 'Grade 9 - A',
        mobile: '+91 98451 77821',
        email: 'suresh.krishnan@example.com',
        address: '19 Malleshwaram 8th Cross, Bengaluru',
        documentsSummary: JSON.stringify(['Transfer Certificate.pdf', 'Birth Certificate.pdf']),
        status: 'approved',
        adminRemarks: 'Documents verified. Approved for Grade 9 - A.',
        whatsappSent: true,
      },
    ]);

    // Seed Notices & Holidays
    await db.insert(notices).values([
      {
        title: 'Winter Break Holiday Schedule (Dec 24 – Jan 2)',
        content:
          'The school will remain closed for Winter Break from Thursday, December 24, 2026 through Saturday, January 2, 2027. Regular classes resume on Monday, January 4, 2027 at 8:15 AM.',
        category: 'holiday',
        eventDate: '2026-12-24',
        isHoliday: true,
        targetAudience: 'all',
        published: true,
        whatsappNotified: true,
        createdBy: 'Dr. Meera Deshmukh',
      },
      {
        title: 'Annual Science & Robotics Exhibition 2026',
        content:
          'Parents and guardians are warmly invited to the Annual STEM Exhibition at the Main Auditorium and Science Wing. Over 65 student-built robotics, clean-energy, and physics projects will be showcased.',
        category: 'event',
        eventDate: '2026-12-18',
        isHoliday: false,
        targetAudience: 'all',
        published: true,
        whatsappNotified: true,
        createdBy: 'Academic Office',
      },
      {
        title: 'Pre-Board Examination Timetable Released for Grades 10 & 12',
        content:
          'The detailed Pre-Board examination schedule for January 2027 has been published. Students may collect hall tickets from their class teachers by December 19.',
        category: 'exam',
        eventDate: '2027-01-11',
        isHoliday: false,
        targetAudience: 'parents',
        published: true,
        whatsappNotified: true,
        createdBy: 'Examination Controller',
      },
      {
        title: 'Admissions Open for Academic Session 2027–2028',
        content:
          'Online registration for Grades 1 through 11 is now open. Submit the admission form online to receive an instant Application Number and schedule your campus interaction.',
        category: 'notice',
        eventDate: '2026-12-05',
        isHoliday: false,
        targetAudience: 'all',
        published: true,
        whatsappNotified: false,
        createdBy: 'Admissions Office',
      },
    ]);

    // Seed initial WhatsApp notification logs
    await db.insert(notificationLogs).values([
      {
        channel: 'whatsapp',
        recipientName: 'Imran Qureshi',
        recipientPhone: '+91 98801 44512',
        category: 'attendance',
        message:
          'Crestview Academy Attendance Alert: Zayd Qureshi (Grade 10 - A) was marked ABSENT today before 10:00 AM. Please contact the class teacher if this was unplanned.',
        deliveryStatus: 'queued',
      },
      {
        channel: 'whatsapp',
        recipientName: 'Deepak Verma',
        recipientPhone: '+91 98451 77820',
        category: 'admission',
        message:
          'Crestview Academy: Application ADM-2026-4102 for Ishaan Verma (Grade 8 - A) has been received. Our admissions team will reach out within 2 working days.',
        deliveryStatus: 'queued',
      },
    ]);

    // Seed initial gallery photos if empty
    const [{ count: galleryCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(galleryPhotos);

    if (galleryCount === 0) {
      await db.insert(galleryPhotos).values([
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
      ]);
    }

    seededChecked = true;
  } catch (error) {
    console.error('Seed check error:', error);
  }
}
