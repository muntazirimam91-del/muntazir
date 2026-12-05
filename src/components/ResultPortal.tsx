import { useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import type { ReportCardData, SiteSettings } from '../types';
import { apiFetch } from '../lib/api';
import { downloadReportCardPdf } from '../lib/pdf';

interface ResultPortalProps {
  settings: SiteSettings;
}

export function ResultPortal({ settings }: ResultPortalProps) {
  const [rollNumber, setRollNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportCards, setReportCards] = useState<ReportCardData[]>([]);
  const [searched, setSearched] = useState(false);

  const lookupRoll = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await apiFetch<{ reportCards: ReportCardData[] }>(
        `/api/public/results?rollNumber=${encodeURIComponent(trimmed)}`
      );
      setReportCards(res.reportCards);
    } catch (err) {
      setReportCards([]);
      setError(err instanceof Error ? err.message : 'Unable to fetch examination result');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupRoll(rollNumber);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-8 border-b border-slate-200 no-print">
        <p className="text-xs font-semibold text-blue-700 mb-2">
          Examination Cell · Session {settings.academicYear}
        </p>
        <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
          Student Examination Results & Report Cards
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          Enter a student roll number to view subject-wise marks, overall percentage, grades, and
          download an official PDF report card.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-xl">
          <input
            type="text"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="Enter Roll Number (e.g. CA-1001)"
            className="flex-1 px-4 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Searching...' : 'View Result'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Sample Roll Numbers:</span>
          {['CA-1001', 'CA-1002', 'CA-1003', 'CA-0901', 'CA-0902'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setRollNumber(sample);
                lookupRoll(sample);
              }}
              className="font-mono text-blue-700 hover:underline px-1.5 py-0.5"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {searched && !loading && !error && reportCards.length === 0 && (
        <div className="mt-6 p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-600">
          No published examination results found for this student yet.
        </div>
      )}

      <div className="mt-8 space-y-8">
        {reportCards.map((report) => (
          <div
            key={`${report.student.id}-${report.exam.id}`}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {/* Official Header */}
            <div className="bg-blue-900 text-white px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-blue-200">{settings.affiliation}</p>
                <h2 className="font-display text-xl font-bold mt-0.5">{settings.schoolName}</h2>
                <p className="text-sm text-blue-100 mt-1">
                  {report.exam.name} · {report.exam.term} ({report.exam.academicYear})
                </p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => downloadReportCardPdf(report, settings)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white text-blue-900 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-800 text-white hover:bg-blue-700 border border-blue-600 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
              </div>
            </div>

            {/* Student Details */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-5 bg-slate-50 border-b border-slate-200 text-sm">
              <div>
                <p className="text-xs text-slate-500">Student Name</p>
                <p className="font-semibold text-slate-900 mt-0.5">{report.student.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Roll Number</p>
                <p className="font-mono font-semibold text-blue-700 mt-0.5">
                  {report.student.rollNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Class / Section</p>
                <p className="font-semibold text-slate-900 mt-0.5">{report.student.className}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Attendance</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {report.attendanceSummary.percentage}% ({report.attendanceSummary.presentDays}/
                  {report.attendanceSummary.totalDays})
                </p>
              </div>
            </div>

            {/* Subject Marks Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Code</th>
                    <th className="py-3 px-6">Subject</th>
                    <th className="py-3 px-6 text-right">Max Marks</th>
                    <th className="py-3 px-6 text-right">Marks Obtained</th>
                    <th className="py-3 px-6 text-center">Grade</th>
                    <th className="py-3 px-6">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.subjects.map((sub) => (
                    <tr key={sub.subjectId}>
                      <td className="py-3 px-6 font-mono text-xs text-slate-500">
                        {sub.subjectCode}
                      </td>
                      <td className="py-3 px-6 font-medium text-slate-900">{sub.subjectName}</td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600">
                        {sub.maxMarks}
                      </td>
                      <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {sub.marksObtained}
                      </td>
                      <td className="py-3 px-6 text-center font-mono font-semibold text-blue-700">
                        {sub.grade}
                      </td>
                      <td className="py-3 px-6 text-slate-600">{sub.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Footer */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-5 bg-blue-50/70 border-t border-blue-100">
              <div>
                <p className="text-xs text-slate-600">Total Marks</p>
                <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {report.totalObtained} / {report.totalMax}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Percentage</p>
                <p className="font-mono text-lg font-bold text-blue-800 tabular-nums mt-0.5">
                  {report.percentage.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Overall Grade</p>
                <p className="font-mono text-lg font-bold text-slate-900 mt-0.5">
                  {report.overallGrade}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600">Result Status</p>
                <p
                  className={`font-display text-lg font-bold mt-0.5 ${
                    report.passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {report.passed ? 'PASSED' : 'NEEDS REVIEW'}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
