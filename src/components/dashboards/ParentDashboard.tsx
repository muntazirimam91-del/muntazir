import { useCallback, useEffect, useState } from 'react';
import { Bell, CreditCard, Download, FileText, Printer } from 'lucide-react';
import type {
  AttendanceRecord,
  FeeRecordItem,
  NoticeItem,
  NotificationLogItem,
  ParentItem,
  ReportCardData,
  SiteSettings,
  StudentItem,
} from '../../types';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { downloadFeeReceiptPdf, downloadReportCardPdf } from '../../lib/pdf';
import { PaymentModal } from '../PaymentModal';

interface ChildBundle {
  student: StudentItem;
  attendance: AttendanceRecord[];
  fees: FeeRecordItem[];
  reportCards: ReportCardData[];
}

interface ParentPortalResponse {
  parent: ParentItem | null;
  children: ChildBundle[];
  notices: NoticeItem[];
  notifications: NotificationLogItem[];
}

interface ParentDashboardProps {
  settings: SiteSettings;
  isAdminPreview?: boolean;
  availableParents?: ParentItem[];
}

export function ParentDashboard({
  settings,
  isAdminPreview = false,
  availableParents = [],
}: ParentDashboardProps) {
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [data, setData] = useState<ParentPortalResponse | null>(null);
  const [activeChildId, setActiveChildId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingFee, setPayingFee] = useState<FeeRecordItem | null>(null);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedParentId ? `?parentId=${selectedParentId}` : '';
      const res = await apiFetch<ParentPortalResponse>(`/api/portal/parent${qs}`, {
        requireAuth: true,
      });
      setData(res);
      if (res.children.length > 0) {
        setActiveChildId((prev) =>
          res.children.some((c) => c.student.id === prev) ? prev : res.children[0].student.id
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load parent portal');
    } finally {
      setLoading(false);
    }
  }, [selectedParentId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const activeChild = data?.children.find((c) => c.student.id === activeChildId) ?? data?.children[0];

  const presentCount =
    activeChild?.attendance.filter((a) => a.status === 'present' || a.status === 'late').length ?? 0;
  const totalAtt = activeChild?.attendance.length ?? 0;
  const attPct = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : 100;

  const pendingTotal =
    activeChild?.fees.reduce(
      (sum, f) => sum + (f.status === 'paid' ? 0 : Math.max(0, f.amount - f.paidAmount)),
      0
    ) ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-blue-700 mb-1">Parent Portal</p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {data?.parent ? `Welcome, ${data.parent.name}` : 'Parent Dashboard'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track your child’s daily attendance, examination results, fee payments, and school
            announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdminPreview && availableParents.length > 0 && (
            <select
              value={selectedParentId}
              onChange={(e) => setSelectedParentId(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            >
              <option value="">Inspect Parent Account...</option>
              {availableParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.phone})
                </option>
              ))}
            </select>
          )}

          {data && data.children.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {data.children.map((child) => (
                <button
                  key={child.student.id}
                  type="button"
                  onClick={() => setActiveChildId(child.student.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                    activeChild?.student.id === child.student.id
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {child.student.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
      ) : !activeChild ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display font-semibold text-slate-900">No Student Linked Yet</p>
          <p className="text-sm text-slate-600 mt-1">
            Ask the school administrator to link your Google account email to your parent profile in
            the Admin Dashboard.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Student</p>
              <p className="font-display font-bold text-lg text-slate-900 mt-0.5">
                {activeChild.student.name}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                <span className="font-mono text-blue-700 font-semibold">
                  {activeChild.student.rollNumber}
                </span>{' '}
                · {activeChild.student.className}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Attendance Rate</p>
              <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-0.5">
                {attPct}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {presentCount} of {totalAtt} recorded days
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Fee Balance</p>
              <p
                className={`font-mono text-2xl font-bold tabular-nums mt-0.5 ${
                  pendingTotal > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(pendingTotal)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {pendingTotal > 0 ? 'Pay securely online via UPI' : 'All dues cleared'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Latest Exam Result</p>
              <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-0.5">
                {activeChild.reportCards[0]
                  ? `${activeChild.reportCards[0].percentage.toFixed(1)}%`
                  : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {activeChild.reportCards[0]
                  ? `Grade ${activeChild.reportCards[0].overallGrade}`
                  : 'No published results yet'}
              </p>
            </div>
          </div>

          {/* Fees & Receipts Section */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-700" />
                <h2 className="font-display font-semibold text-slate-900">
                  Fee Status & Payment Receipts
                </h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Fee Description</th>
                    <th className="py-3 px-6">Due Date</th>
                    <th className="py-3 px-6 text-right">Amount</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeChild.fees.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                        No fee records found.
                      </td>
                    </tr>
                  ) : (
                    activeChild.fees.map((fee) => (
                      <tr key={fee.id}>
                        <td className="py-3.5 px-6">
                          <p className="font-medium text-slate-900">{fee.title}</p>
                          {fee.receiptNumber && (
                            <p className="font-mono text-xs text-slate-500">
                              {fee.receiptNumber} · {fee.paymentMethod}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-6 font-mono text-xs text-slate-600">
                          {fee.dueDate}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(fee.amount)}
                        </td>
                        <td className="py-3.5 px-6 text-xs font-semibold capitalize">
                          <span
                            className={
                              fee.status === 'paid'
                                ? 'text-emerald-700'
                                : fee.status === 'overdue'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }
                          >
                            {fee.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {fee.status === 'paid' ? (
                            <button
                              type="button"
                              onClick={() => downloadFeeReceiptPdf(fee, settings)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Receipt PDF
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPayingFee(fee)}
                              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                            >
                              Pay Now (UPI / Card)
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Report Cards & Attendance Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Report Cards */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-700" />
                <h2 className="font-display font-semibold text-slate-900">
                  Examination Results & Report Cards
                </h2>
              </div>
              <div className="p-6 space-y-6">
                {activeChild.reportCards.length === 0 ? (
                  <p className="text-sm text-slate-500">No examination results published yet.</p>
                ) : (
                  activeChild.reportCards.map((report) => (
                    <div key={report.exam.id} className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display font-semibold text-slate-900">
                            {report.exam.name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {report.exam.term} · Total {report.totalObtained}/{report.totalMax} (
                            {report.percentage.toFixed(1)}% · Grade {report.overallGrade})
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadReportCardPdf(report, settings)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                        </div>
                      </div>

                      <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2 px-3">Subject</th>
                            <th className="py-2 px-3 text-right">Marks</th>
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

            {/* Attendance History */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-slate-900">
                  Recent Attendance History
                </h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {activeChild.attendance.length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No attendance entries recorded yet.</p>
                ) : (
                  activeChild.attendance.map((att) => (
                    <div
                      key={att.id}
                      className="px-6 py-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold text-slate-900">{att.date}</p>
                        {att.remarks && <p className="text-slate-500 mt-0.5">{att.remarks}</p>}
                      </div>
                      <span
                        className={`font-semibold capitalize ${
                          att.status === 'present'
                            ? 'text-emerald-700'
                            : att.status === 'absent'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {att.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Notices & Important Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-700" />
                <h2 className="font-display font-semibold text-slate-900">
                  School Notices & Holidays
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {(data?.notices ?? []).slice(0, 6).map((n) => (
                  <div key={n.id} className="px-6 py-4">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-blue-700 capitalize">
                        {n.isHoliday ? 'Holiday' : n.category}
                      </span>{' '}
                      · {formatDate(n.eventDate || n.createdAt)}
                    </p>
                    <p className="font-semibold text-sm text-slate-900 mt-0.5">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{n.content}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-slate-900">
                  Your WhatsApp & SMS Notifications
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {(data?.notifications ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No personal alerts dispatched yet.</p>
                ) : (
                  data!.notifications.map((log) => (
                    <div key={log.id} className="px-6 py-3.5 text-xs">
                      <p className="text-slate-500 capitalize mb-1">
                        {log.category.replace('_', ' ')} · {formatDate(log.createdAt)}
                      </p>
                      <p className="text-slate-800">{log.message}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {payingFee && (
        <PaymentModal
          fee={payingFee}
          settings={settings}
          onClose={() => setPayingFee(null)}
          onSuccess={() => loadPortal()}
        />
      )}
    </div>
  );
}
