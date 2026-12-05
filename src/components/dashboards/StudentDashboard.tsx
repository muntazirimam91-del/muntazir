import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Download, FileText, Printer } from 'lucide-react';
import type {
  AttendanceRecord,
  ClassItem,
  FeeRecordItem,
  NoticeItem,
  ReportCardData,
  SiteSettings,
  StudentItem,
  SubjectItem,
} from '../../types';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { downloadFeeReceiptPdf, downloadReportCardPdf } from '../../lib/pdf';
import { PaymentModal } from '../PaymentModal';

interface StudentPortalResponse {
  student: (StudentItem & { className: string }) | null;
  classInfo: ClassItem | null;
  subjects: SubjectItem[];
  attendance: AttendanceRecord[];
  fees: FeeRecordItem[];
  reportCards: ReportCardData[];
  notices: NoticeItem[];
}

interface StudentDashboardProps {
  settings: SiteSettings;
  isAdminPreview?: boolean;
  availableStudents?: StudentItem[];
}

export function StudentDashboard({
  settings,
  isAdminPreview = false,
  availableStudents = [],
}: StudentDashboardProps) {
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [data, setData] = useState<StudentPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingFee, setPayingFee] = useState<FeeRecordItem | null>(null);

  const loadStudent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedStudentId ? `?studentId=${selectedStudentId}` : '';
      const res = await apiFetch<StudentPortalResponse>(`/api/portal/student${qs}`, {
        requireAuth: true,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student portal');
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadStudent();
  }, [loadStudent]);

  const presentCount =
    data?.attendance.filter((a) => a.status === 'present' || a.status === 'late').length ?? 0;
  const totalAtt = data?.attendance.length ?? 0;
  const attPct = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : 100;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-blue-700 mb-1">Student Portal</p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {data?.student ? `${data.student.name} · ${data.student.className}` : 'Student Dashboard'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {data?.student
              ? `Roll No. ${data.student.rollNumber} · Admission No. ${data.student.admissionNumber}`
              : 'View subjects, attendance, report cards, fees, and campus circulars.'}
          </p>
        </div>

        {isAdminPreview && availableStudents.length > 0 && (
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg self-start md:self-auto"
          >
            <option value="">Inspect Student Profile...</option>
            {availableStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.rollNumber} — {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
      ) : !data?.student ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          No student record is linked to your account yet. Contact the school office to link your
          email.
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">My Attendance</p>
              <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                {attPct}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {presentCount} of {totalAtt} recorded days
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Enrolled Subjects</p>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {data.subjects.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Room {data.classInfo?.roomNumber || '—'} · Session {settings.academicYear}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Latest Exam Percentage</p>
              <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
                {data.reportCards[0] ? `${data.reportCards[0].percentage.toFixed(1)}%` : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.reportCards[0]
                  ? `Overall Grade ${data.reportCards[0].overallGrade}`
                  : 'Awaiting results'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Report Cards */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-700" />
                <h2 className="font-display font-semibold text-slate-900">
                  My Report Cards & Marks
                </h2>
              </div>
              <div className="p-6 space-y-6">
                {data.reportCards.length === 0 ? (
                  <p className="text-sm text-slate-500">No published exams yet.</p>
                ) : (
                  data.reportCards.map((report) => (
                    <div key={report.exam.id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">{report.exam.name}</p>
                          <p className="text-xs text-slate-500">
                            Total: {report.totalObtained}/{report.totalMax} ({report.percentage.toFixed(1)}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadReportCardPdf(report, settings)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                        </div>
                      </div>
                      <table className="w-full text-left text-xs border border-slate-200 rounded-lg">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2 px-3">Subject</th>
                            <th className="py-2 px-3 text-right">Score</th>
                            <th className="py-2 px-3 text-center">Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.subjects.map((sub) => (
                            <tr key={sub.subjectId}>
                              <td className="py-2 px-3 font-medium text-slate-900">
                                {sub.subjectName}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {sub.marksObtained} / {sub.maxMarks}
                              </td>
                              <td className="py-2 px-3 text-center font-mono font-semibold text-blue-700">
                                {sub.grade}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Subjects + Recent Notices */}
            <div className="lg:col-span-5 space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-700" />
                  <h2 className="font-display font-semibold text-slate-900">My Subjects</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {data.subjects.map((sub) => (
                    <div key={sub.id} className="px-6 py-3 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900">{sub.name}</span>
                      <span className="font-mono text-slate-500">
                        {sub.code} · Max {sub.maxMarks}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-display font-semibold text-slate-900">
                    School Notices & Holidays
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {data.notices.slice(0, 4).map((n) => (
                    <div key={n.id} className="px-6 py-3.5 text-xs">
                      <p className="text-slate-500">
                        <span className="font-semibold text-blue-700 capitalize">
                          {n.isHoliday ? 'Holiday' : n.category}
                        </span>{' '}
                        · {formatDate(n.eventDate || n.createdAt)}
                      </p>
                      <p className="font-semibold text-slate-900 mt-0.5">{n.title}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {/* Student Fees */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-display font-semibold text-slate-900">Fee Statements</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Title</th>
                    <th className="py-3 px-6">Due Date</th>
                    <th className="py-3 px-6 text-right">Amount</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.fees.map((fee) => (
                    <tr key={fee.id}>
                      <td className="py-3 px-6 font-medium text-slate-900">{fee.title}</td>
                      <td className="py-3 px-6 font-mono text-xs text-slate-600">{fee.dueDate}</td>
                      <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(fee.amount)}
                      </td>
                      <td className="py-3 px-6 text-xs font-semibold capitalize">{fee.status}</td>
                      <td className="py-3 px-6 text-right">
                        {fee.status === 'paid' ? (
                          <button
                            type="button"
                            onClick={() => downloadFeeReceiptPdf(fee, settings)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Receipt PDF
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPayingFee(fee)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                          >
                            Pay Online
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {payingFee && (
        <PaymentModal
          fee={payingFee}
          settings={settings}
          onClose={() => setPayingFee(null)}
          onSuccess={() => loadStudent()}
        />
      )}
    </div>
  );
}
