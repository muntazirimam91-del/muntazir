import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, ClipboardList, Download, Save, Users } from 'lucide-react';
import type {
  AttendanceRecord,
  ClassItem,
  ExamItem,
  SiteSettings,
  StudentItem,
  SubjectItem,
  TeacherItem,
} from '../../types';
import { apiFetch, buildWhatsAppShareUrl } from '../../lib/api';
import { downloadClassAttendanceReportPdf } from '../../lib/pdf';

interface TeacherWorkspaceData {
  teacher: TeacherItem | null;
  classes: ClassItem[];
  students: StudentItem[];
  subjects: SubjectItem[];
  exams: ExamItem[];
}

interface TeacherDashboardProps {
  settings: SiteSettings;
}

export function TeacherDashboard({ settings }: TeacherDashboardProps) {
  const [subTab, setSubTab] = useState<'attendance' | 'marks' | 'reports' | 'students'>('attendance');
  const [workspace, setWorkspace] = useState<TeacherWorkspaceData | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [attendanceDate, setAttendanceDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [reportMonth, setReportMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [attendanceMap, setAttendanceMap] = useState<
    Record<number, { status: 'present' | 'absent' | 'late' | 'excused'; remarks: string }>
  >({});
  const [monthlyRecords, setMonthlyRecords] = useState<AttendanceRecord[]>([]);
  const [notifyAbsent, setNotifyAbsent] = useState(true);

  // Marks state
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(0);
  const [marksMap, setMarksMap] = useState<Record<number, number>>({});

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      const data = await apiFetch<TeacherWorkspaceData>('/api/teacher/workspace', {
        requireAuth: true,
      });
      setWorkspace(data);
      if (data.classes.length > 0 && !selectedClassId) {
        setSelectedClassId(data.classes[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load teacher workspace');
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const classStudents = (workspace?.students ?? []).filter((s) => s.classId === selectedClassId);
  const classSubjects = (workspace?.subjects ?? []).filter((s) => s.classId === selectedClassId);
  const classExams = (workspace?.exams ?? []).filter((e) => e.classId === selectedClassId);

  useEffect(() => {
    if (classExams.length > 0 && !classExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(classExams[0].id);
    }
    if (classSubjects.length > 0 && !classSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classExams, classSubjects, selectedExamId, selectedSubjectId]);

  // Fetch attendance when class or date/month changes
  useEffect(() => {
    if (!selectedClassId) return;
    let active = true;
    apiFetch<{ dailyRecords: AttendanceRecord[]; monthlyRecords: AttendanceRecord[] }>(
      `/api/attendance?classId=${selectedClassId}&date=${attendanceDate}&month=${reportMonth}`,
      { requireAuth: true }
    )
      .then((res) => {
        if (!active) return;
        const map: Record<
          number,
          { status: 'present' | 'absent' | 'late' | 'excused'; remarks: string }
        > = {};
        for (const stu of classStudents) {
          const found = res.dailyRecords.find((r) => r.studentId === stu.id);
          map[stu.id] = {
            status: found?.status || 'present',
            remarks: found?.remarks || '',
          };
        }
        setAttendanceMap(map);
        setMonthlyRecords(res.monthlyRecords);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedClassId, attendanceDate, reportMonth, workspace]);

  // Fetch marks when exam or subject changes
  useEffect(() => {
    if (!selectedExamId || !selectedSubjectId) return;
    let active = true;
    apiFetch<{
      marks: Array<{ studentId: number; subjectId: number; marksObtained: number }>;
    }>(`/api/marks?examId=${selectedExamId}`, { requireAuth: true })
      .then((res) => {
        if (!active) return;
        const map: Record<number, number> = {};
        for (const r of res.marks) {
          if (r.subjectId === selectedSubjectId) {
            map[r.studentId] = r.marksObtained;
          }
        }
        setMarksMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedExamId, selectedSubjectId]);

  const handleSaveAttendance = async () => {
    if (!selectedClassId || classStudents.length === 0) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const entries = classStudents.map((stu) => ({
        studentId: stu.id,
        status: attendanceMap[stu.id]?.status || 'present',
        remarks: attendanceMap[stu.id]?.remarks || '',
      }));
      const res = await apiFetch<{ saved: number; notifiedCount: number }>(
        '/api/attendance/mark',
        {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify({
            classId: selectedClassId,
            date: attendanceDate,
            notifyAbsentParents: notifyAbsent,
            entries,
          }),
        }
      );
      setFeedback(
        `Attendance saved for ${res.saved} students.${
          res.notifiedCount > 0
            ? ` Automated WhatsApp/SMS alerts dispatched to ${res.notifiedCount} absent student parent(s).`
            : ''
        }`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMarks = async () => {
    if (!selectedExamId || !selectedSubjectId || classStudents.length === 0) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const subObj = classSubjects.find((s) => s.id === selectedSubjectId);
      const maxMarks = subObj?.maxMarks ?? 100;
      const entries = classStudents.map((stu) => ({
        studentId: stu.id,
        subjectId: selectedSubjectId,
        marksObtained: Number(marksMap[stu.id] ?? 0),
        maxMarks,
      }));
      const res = await apiFetch<{ saved: number }>('/api/marks/save', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ examId: selectedExamId, entries }),
      });
      setFeedback(`Saved examination marks for ${res.saved} students. Report cards updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSaving(false);
    }
  };

  const selectedClassObj = workspace?.classes.find((c) => c.id === selectedClassId);

  const monthlySummaryRows = classStudents.map((stu) => {
    const recs = monthlyRecords.filter((r) => r.studentId === stu.id);
    const present = recs.filter((r) => r.status === 'present').length;
    const absent = recs.filter((r) => r.status === 'absent').length;
    const late = recs.filter((r) => r.status === 'late').length;
    const total = recs.length;
    const percentage = total > 0 ? ((present + late) / total) * 100 : 100;
    return {
      rollNumber: stu.rollNumber,
      studentName: stu.name,
      present,
      absent,
      late,
      total,
      percentage,
    };
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Class Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-blue-700 mb-1">Teacher Workspace</p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {workspace?.teacher ? `${workspace.teacher.name} · Faculty Portal` : 'Faculty Academic Portal'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Mark daily attendance with before-10 AM parent alerts, enter exam marks, and export
            class reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
            className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            {(workspace?.classes ?? []).map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} (Room {cls.roomNumber})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
        {(
          [
            { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck },
            { id: 'marks', label: 'Enter Exam Marks', icon: ClipboardList },
            { id: 'reports', label: 'Monthly Reports', icon: Download },
            { id: 'students', label: 'Student Roster', icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSubTab(item.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === item.id
                  ? 'bg-white text-blue-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* DAILY ATTENDANCE */}
      {subTab === 'attendance' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 mt-4 sm:mt-5">
                <input
                  type="checkbox"
                  checked={notifyAbsent}
                  onChange={(e) => setNotifyAbsent(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                Auto-notify absent parents via WhatsApp/SMS (Before 10 AM protocol)
              </label>
            </div>

            <button
              type="button"
              disabled={saving || classStudents.length === 0}
              onClick={handleSaveAttendance}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Submit Attendance'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Roll No.</th>
                  <th className="py-3 px-5">Student Name</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500 text-sm">
                      No students enrolled in this class yet.
                    </td>
                  </tr>
                ) : (
                  classStudents.map((stu) => {
                    const current = attendanceMap[stu.id]?.status || 'present';
                    return (
                      <tr key={stu.id}>
                        <td className="py-3 px-5 font-mono text-xs font-semibold text-blue-700">
                          {stu.rollNumber}
                        </td>
                        <td className="py-3 px-5 font-medium text-slate-900">{stu.name}</td>
                        <td className="py-3 px-5">
                          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                            {(['present', 'absent', 'late', 'excused'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  setAttendanceMap((prev) => ({
                                    ...prev,
                                    [stu.id]: {
                                      status: st,
                                      remarks: prev[stu.id]?.remarks || '',
                                    },
                                  }))
                                }
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                                  current === st
                                    ? st === 'absent'
                                      ? 'bg-red-600 text-white'
                                      : st === 'present'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-amber-600 text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-5">
                          <input
                            type="text"
                            value={attendanceMap[stu.id]?.remarks || ''}
                            onChange={(e) =>
                              setAttendanceMap((prev) => ({
                                ...prev,
                                [stu.id]: {
                                  status: prev[stu.id]?.status || 'present',
                                  remarks: e.target.value,
                                },
                              }))
                            }
                            placeholder="Optional note..."
                            className="w-full max-w-xs px-3 py-1.5 text-xs border border-slate-200 rounded-md"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EXAM MARKS ENTRY */}
      {subTab === 'marks' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Examination
                </label>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(Number(e.target.value))}
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {classExams.length === 0 ? (
                    <option value={0}>No exams scheduled for this class</option>
                  ) : (
                    classExams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.term})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Subject</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {classSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} (Max {sub.maxMarks})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={saving || !selectedExamId || !selectedSubjectId}
              onClick={handleSaveMarks}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Marks...' : 'Save Subject Marks'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Roll No.</th>
                  <th className="py-3 px-5">Student Name</th>
                  <th className="py-3 px-5 text-right">Marks Obtained</th>
                  <th className="py-3 px-5 text-center">Auto Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((stu) => {
                  const score = marksMap[stu.id] ?? 0;
                  const max =
                    classSubjects.find((s) => s.id === selectedSubjectId)?.maxMarks ?? 100;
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
                          value={marksMap[stu.id] ?? ''}
                          onChange={(e) =>
                            setMarksMap((prev) => ({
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
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MONTHLY ATTENDANCE REPORT */}
      {subTab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-600">Select Month:</label>
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                downloadClassAttendanceReportPdf(
                  selectedClassObj?.name || 'Class',
                  reportMonth,
                  monthlySummaryRows,
                  settings.schoolName
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Download className="w-4 h-4" />
              Download Class Report PDF
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Roll No.</th>
                  <th className="py-3 px-5">Student</th>
                  <th className="py-3 px-5 text-right">Present</th>
                  <th className="py-3 px-5 text-right">Absent</th>
                  <th className="py-3 px-5 text-right">Late</th>
                  <th className="py-3 px-5 text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySummaryRows.map((row) => (
                  <tr key={row.rollNumber}>
                    <td className="py-3 px-5 font-mono text-xs text-blue-700 font-semibold">
                      {row.rollNumber}
                    </td>
                    <td className="py-3 px-5 font-medium text-slate-900">{row.studentName}</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-emerald-700">
                      {row.present}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-red-700">
                      {row.absent}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-amber-700">
                      {row.late}
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {row.percentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STUDENT ROSTER */}
      {subTab === 'students' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Roll No.</th>
                  <th className="py-3 px-5">Student Name</th>
                  <th className="py-3 px-5">Parents</th>
                  <th className="py-3 px-5">Parent WhatsApp</th>
                  <th className="py-3 px-5 text-right">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((stu) => (
                  <tr key={stu.id}>
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-blue-700">
                      {stu.rollNumber}
                    </td>
                    <td className="py-3 px-5">
                      <p className="font-semibold text-slate-900">{stu.name}</p>
                      <p className="text-xs text-slate-500">DOB: {stu.dob}</p>
                    </td>
                    <td className="py-3 px-5 text-xs text-slate-600">
                      {stu.fatherName} · {stu.motherName}
                    </td>
                    <td className="py-3 px-5 font-mono text-xs text-slate-700">
                      {stu.parentPhone || stu.phone || '—'}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {(stu.parentPhone || stu.phone) && (
                        <a
                          href={buildWhatsAppShareUrl(
                            stu.parentPhone || stu.phone,
                            `Hello from ${settings.schoolName} regarding ${stu.name} (${stu.rollNumber}).`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          WhatsApp Parent
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
