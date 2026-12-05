import { useState } from 'react';
import { CheckCircle2, FileUp, MessageSquare, Search, Upload } from 'lucide-react';
import type { AdmissionItem, ClassItem, SiteSettings } from '../types';
import { apiFetch, buildWhatsAppShareUrl, formatDate } from '../lib/api';

interface AdmissionPortalProps {
  settings: SiteSettings;
  classes: ClassItem[];
}

export function AdmissionPortal({ settings, classes }: AdmissionPortalProps) {
  const [mode, setMode] = useState<'apply' | 'track'>('apply');
  const [form, setForm] = useState({
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    applyingClass: classes[0]?.name || 'Grade 8 - A',
    mobile: '',
    email: '',
    address: '',
  });
  const [photoData, setPhotoData] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [documents, setDocuments] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    admission: AdmissionItem;
    whatsappMessage: string;
  } | null>(null);

  // Track Application State
  const [trackCode, setTrackCode] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedAdmission, setTrackedAdmission] = useState<AdmissionItem | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WebP student photograph.');
      return;
    }
    if (file.size > 500_000) {
      setError('Student photo must be under 500 KB.');
      return;
    }
    setError(null);
    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDocumentsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const names = Array.from(files).map((f) => f.name);
    setDocuments((prev) => Array.from(new Set([...prev, ...names])).slice(0, 6));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await apiFetch<{
        admission: AdmissionItem;
        whatsappMessage: string;
      }>('/api/public/admissions', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          photoData,
          documents,
        }),
      });
      setSubmittedResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackLoading(true);
    setTrackError(null);
    setTrackedAdmission(null);
    try {
      const res = await apiFetch<{ admission: AdmissionItem }>(
        `/api/public/admissions/${encodeURIComponent(trackCode.trim())}`
      );
      setTrackedAdmission(res.admission);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Application not found');
    } finally {
      setTrackLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-blue-700 mb-2">
            Admissions Office · Session {settings.academicYear}
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
            Online Admission Portal
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Complete the student registration form to receive an instant unique Application Number
            and WhatsApp confirmation.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('apply')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'apply' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Application
          </button>
          <button
            type="button"
            onClick={() => setMode('track')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'track' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Track Status
          </button>
        </div>
      </div>

      {mode === 'track' ? (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
            Check Application Status
          </h2>
          <p className="text-sm text-slate-600 mb-5">
            Enter your unique application number (for example, <span className="font-mono">ADM-2026-4102</span>).
          </p>
          <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="e.g. ADM-2026-4102"
              className="flex-1 px-4 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              {trackLoading ? 'Checking...' : 'Check Status'}
            </button>
          </form>

          {trackError && (
            <p className="mt-4 text-sm text-red-600 font-medium">{trackError}</p>
          )}

          {trackedAdmission && (
            <div className="mt-6 pt-6 border-t border-slate-200 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-blue-700">
                  {trackedAdmission.applicationNumber}
                </span>
                <span
                  className={`font-semibold capitalize ${
                    trackedAdmission.status === 'approved'
                      ? 'text-emerald-700'
                      : trackedAdmission.status === 'rejected'
                      ? 'text-red-700'
                      : 'text-amber-700'
                  }`}
                >
                  Status: {trackedAdmission.status}
                </span>
              </div>
              <p className="text-slate-900 font-medium">{trackedAdmission.studentName}</p>
              <p className="text-slate-600">
                Applying for {trackedAdmission.applyingClass} · Submitted{' '}
                {formatDate(trackedAdmission.createdAt)}
              </p>
              {trackedAdmission.adminRemarks && (
                <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  Admissions Office Remarks: {trackedAdmission.adminRemarks}
                </p>
              )}
            </div>
          )}
        </div>
      ) : submittedResult ? (
        <div className="mt-8 bg-white border border-emerald-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Admission Application Submitted
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Your application has been saved in our admissions registry and a WhatsApp
                confirmation has been dispatched to{' '}
                <span className="font-mono font-medium text-slate-900">
                  {submittedResult.admission.mobile}
                </span>
                .
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-blue-50/70 border border-blue-100 rounded-lg p-5">
                <div>
                  <p className="text-xs text-slate-500">Application Number</p>
                  <p className="font-mono text-lg font-bold text-blue-800 mt-0.5">
                    {submittedResult.admission.applicationNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Applicant Name</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {submittedResult.admission.studentName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Class Applied</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {submittedResult.admission.applyingClass}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={buildWhatsAppShareUrl(
                    submittedResult.admission.mobile,
                    submittedResult.whatsappMessage
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  Open WhatsApp Copy
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedResult(null);
                    setForm({
                      studentName: '',
                      fatherName: '',
                      motherName: '',
                      dob: '',
                      applyingClass: classes[0]?.name || 'Grade 8 - A',
                      mobile: '',
                      email: '',
                      address: '',
                    });
                    setPhotoData('');
                    setPhotoName('');
                    setDocuments([]);
                  }}
                  className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Submit Another Application
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Student Full Name *
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm((p) => ({ ...p, studentName: e.target.value }))}
                placeholder="Enter student's legal name"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date of Birth *
              </label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Father’s Full Name *
              </label>
              <input
                type="text"
                required
                value={form.fatherName}
                onChange={(e) => setForm((p) => ({ ...p, fatherName: e.target.value }))}
                placeholder="Father's name"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mother’s Full Name *
              </label>
              <input
                type="text"
                required
                value={form.motherName}
                onChange={(e) => setForm((p) => ({ ...p, motherName: e.target.value }))}
                placeholder="Mother's name"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Class Applying For *
              </label>
              <select
                value={form.applyingClass}
                onChange={(e) => setForm((p) => ({ ...p, applyingClass: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              >
                {classes.length > 0 ? (
                  classes.map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="Grade 8 - A">Grade 8 - A</option>
                    <option value="Grade 9 - A">Grade 9 - A</option>
                    <option value="Grade 10 - A">Grade 10 - A</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Parent Mobile / WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={form.mobile}
                onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
                placeholder="+91 98XXX XXXXX"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Parent Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="parent@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Residential Address *
              </label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="House number, street, locality, city, PIN code"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {/* Uploads */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Upload Student Passport Photo (JPEG/PNG, max 500 KB)
              </label>
              <label className="flex items-center gap-3 p-4 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 hover:bg-blue-50/40 transition-colors">
                {photoData ? (
                  <img
                    src={photoData}
                    alt="Student preview"
                    className="w-12 h-12 rounded-md object-cover border border-slate-200"
                  />
                ) : (
                  <Upload className="w-5 h-5 text-blue-700 shrink-0" />
                )}
                <div className="text-xs text-slate-600 truncate">
                  {photoName || 'Click to select student photo'}
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Required Documents (Birth Certificate, Previous Report Card, TC)
              </label>
              <label className="flex items-center gap-3 p-4 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 hover:bg-blue-50/40 transition-colors">
                <FileUp className="w-5 h-5 text-blue-700 shrink-0" />
                <div className="text-xs text-slate-600">
                  {documents.length > 0
                    ? `${documents.length} document(s) attached`
                    : 'Attach PDF or scanned images'}
                </div>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  onChange={handleDocumentsChange}
                  className="hidden"
                />
              </label>
              {documents.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {documents.map((doc) => (
                    <li key={doc} className="flex items-center justify-between">
                      <span className="truncate">{doc}</span>
                      <button
                        type="button"
                        onClick={() => setDocuments((prev) => prev.filter((d) => d !== doc))}
                        className="text-red-600 hover:underline ml-2"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Upon submission, an Application Number is generated automatically and sent via
              WhatsApp.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Submitting Application...' : 'Submit Online Admission'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
