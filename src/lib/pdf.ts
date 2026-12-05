import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FeeRecordItem, ReportCardData, SiteSettings } from '../types';

export function downloadFeeReceiptPdf(
  fee: FeeRecordItem,
  school: Partial<SiteSettings> = {}
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const schoolName = school.schoolName || 'Crestview Academy';
  const address = school.address || '42 Knowledge Park Avenue, Sector 18, Bengaluru 560103';
  const phone = school.phone || '+91 80 4128 9400';
  const email = school.email || 'admissions@crestviewacademy.edu.in';

  // Header band
  doc.setFillColor(29, 78, 216); // #1D4ED8
  doc.rect(0, 0, 595, 108, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(schoolName, 44, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(address, 44, 63);
  doc.text(`${phone}  |  ${email}`, 44, 78);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('OFFICIAL FEE RECEIPT', 551, 44, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Receipt No: ${fee.receiptNumber || `RCP-${fee.id}`}`, 551, 63, { align: 'right' });
  const paidDate = fee.paidAt ? new Date(fee.paidAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  doc.text(`Date: ${paidDate}`, 551, 78, { align: 'right' });

  // Student & Payment Metadata
  doc.setTextColor(15, 23, 42);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(44, 130, 507, 96, 6, 6, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(44, 130, 507, 96, 6, 6, 'S');

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('STUDENT NAME', 60, 152);
  doc.text('ROLL NUMBER', 240, 152);
  doc.text('CLASS', 400, 152);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(fee.studentName || 'Student', 60, 169);
  doc.text(fee.rollNumber || '—', 240, 169);
  doc.text(fee.className || '—', 400, 169);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('PAYMENT METHOD', 60, 196);
  doc.text('TRANSACTION REFERENCE', 240, 196);
  doc.text('STATUS', 400, 196);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(fee.paymentMethod || 'Online UPI', 60, 212);
  doc.text(fee.transactionId || 'Verified', 240, 212);
  doc.setTextColor(22, 163, 74);
  doc.text(fee.status.toUpperCase(), 400, 212);

  // Fee Breakdown Table
  autoTable(doc, {
    startY: 252,
    margin: { left: 44, right: 44 },
    head: [['Description', 'Category', 'Due Date', 'Amount (INR)']],
    body: [
      [
        fee.title,
        fee.feeType.charAt(0).toUpperCase() + fee.feeType.slice(1),
        fee.dueDate,
        `Rs. ${fee.amount.toLocaleString('en-IN')}`,
      ],
      [
        'Total Amount Paid',
        '',
        '',
        `Rs. ${(fee.paidAmount || fee.amount).toLocaleString('en-IN')}`,
      ],
    ],
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 10,
    },
    bodyStyles: {
      fontSize: 10,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 370;

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'This is an electronically generated official receipt from the school accounts system and does not require a physical ink stamp.',
    44,
    finalY + 36,
    { maxWidth: 507 }
  );

  doc.setDrawColor(203, 213, 225);
  doc.line(390, finalY + 110, 540, finalY + 110);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Accounts Officer', 465, finalY + 126, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(schoolName, 465, finalY + 140, { align: 'center' });

  doc.save(`${fee.receiptNumber || `Receipt-${fee.id}`}.pdf`);
}

export function downloadReportCardPdf(
  report: ReportCardData,
  school: Partial<SiteSettings> = {}
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const schoolName = school.schoolName || 'Crestview Academy';
  const affiliation = school.affiliation || 'CBSE Senior Secondary · K–12 Co-Educational';
  const address = school.address || '42 Knowledge Park Avenue, Sector 18, Bengaluru 560103';

  // Header
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, 595, 114, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(schoolName.toUpperCase(), 297.5, 42, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(affiliation, 297.5, 60, { align: 'center' });
  doc.text(address, 297.5, 74, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    `ACADEMIC REPORT CARD — ${report.exam.name.toUpperCase()} (${report.exam.academicYear})`,
    297.5,
    98,
    { align: 'center' }
  );

  // Student Info Block
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(40, 132, 515, 90, 6, 6, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text('STUDENT NAME', 56, 152);
  doc.text('ROLL NUMBER', 240, 152);
  doc.text('CLASS / SECTION', 395, 152);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(report.student.name, 56, 168);
  doc.text(report.student.rollNumber, 240, 168);
  doc.text(report.student.className, 395, 168);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("FATHER'S NAME", 56, 194);
  doc.text("MOTHER'S NAME", 240, 194);
  doc.text('ATTENDANCE', 395, 194);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(report.student.fatherName, 56, 210);
  doc.text(report.student.motherName, 240, 210);
  doc.text(
    `${report.attendanceSummary.presentDays}/${report.attendanceSummary.totalDays} days (${report.attendanceSummary.percentage}%)`,
    395,
    210
  );

  // Marks Table
  autoTable(doc, {
    startY: 242,
    margin: { left: 40, right: 40 },
    head: [['Code', 'Subject', 'Max Marks', 'Marks Obtained', 'Grade', 'Remarks']],
    body: report.subjects.map((sub) => [
      sub.subjectCode,
      sub.subjectName,
      String(sub.maxMarks),
      String(sub.marksObtained),
      sub.grade,
      sub.remarks || '—',
    ]),
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    bodyStyles: {
      fontSize: 9.5,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'center', fontStyle: 'bold' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 440;

  // Summary strip
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(40, finalY + 18, 515, 58, 6, 6, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(30, 64, 175);
  doc.setFont('helvetica', 'normal');
  doc.text('TOTAL MARKS', 60, 38 + finalY);
  doc.text('PERCENTAGE', 200, 38 + finalY);
  doc.text('OVERALL GRADE', 340, 38 + finalY);
  doc.text('RESULT STATUS', 455, 38 + finalY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.totalObtained} / ${report.totalMax}`, 60, 58 + finalY);
  doc.text(`${report.percentage.toFixed(1)}%`, 200, 58 + finalY);
  doc.text(report.overallGrade, 340, 58 + finalY);
  doc.setTextColor(report.passed ? 22 : 220, report.passed ? 163 : 38, report.passed ? 74 : 38);
  doc.text(report.passed ? 'PASSED' : 'NEEDS REVIEW', 455, 58 + finalY);

  // Signatures
  const sigY = Math.min(finalY + 150, 740);
  doc.setDrawColor(148, 163, 184);
  doc.line(56, sigY, 186, sigY);
  doc.line(232, sigY, 362, sigY);
  doc.line(408, sigY, 538, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Class Teacher', 121, sigY + 16, { align: 'center' });
  doc.text('Examination Controller', 297, sigY + 16, { align: 'center' });
  doc.text(school.principalName || 'Principal', 473, sigY + 16, { align: 'center' });

  doc.save(`ReportCard_${report.student.rollNumber}_${report.exam.term.replace(/\s+/g, '')}.pdf`);
}

export function downloadClassAttendanceReportPdf(
  className: string,
  monthLabel: string,
  rows: Array<{
    rollNumber: string;
    studentName: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    percentage: number;
  }>,
  schoolName = 'Crestview Academy'
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, 595, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(schoolName, 40, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Monthly Attendance Report — ${className} (${monthLabel})`, 40, 60);

  autoTable(doc, {
    startY: 108,
    margin: { left: 40, right: 40 },
    head: [['Roll No.', 'Student Name', 'Present', 'Absent', 'Late', 'Total Days', 'Attendance %']],
    body: rows.map((r) => [
      r.rollNumber,
      r.studentName,
      String(r.present),
      String(r.absent),
      String(r.late),
      String(r.total),
      `${r.percentage.toFixed(1)}%`,
    ]),
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });

  doc.save(`Attendance_${className.replace(/\s+/g, '_')}_${monthLabel}.pdf`);
}
