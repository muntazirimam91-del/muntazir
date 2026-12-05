import { useCallback, useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { ClassItem, NoticeItem, SiteSettings } from './types';
import { apiFetch } from './lib/api';
import { Navbar, type PublicPage } from './components/Navbar';
import { HomePage } from './components/HomePage';
import { AdmissionPortal } from './components/AdmissionPortal';
import { ResultPortal } from './components/ResultPortal';
import { DashboardShell } from './components/DashboardShell';

const DEFAULT_SETTINGS: SiteSettings = {
  id: 1,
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
    'Every child enters our campus with natural curiosity. Our responsibility as educators and parents working together is to protect that curiosity while building strong habits of reading, analytical reasoning, and empathy.',
  address: '42 Knowledge Park Avenue, Sector 18, Bengaluru 560103',
  phone: '+91 80 4128 9400',
  email: 'admissions@crestviewacademy.edu.in',
  officeHours: 'Mon – Sat · 8:00 AM – 4:00 PM',
  academicYear: '2026–2027',
  upiId: 'crestview.fees@sbi',
  whatsappEnabled: true,
};

function SchoolAppInner() {
  const { appUser, loading: authLoading, authError, signInWithGoogle } = useAuth();
  const [page, setPage] = useState<PublicPage>('home');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [stats, setStats] = useState({ students: 0, teachers: 0, classes: 0 });

  const loadPublicOverview = useCallback(async () => {
    try {
      const data = await apiFetch<{
        settings: SiteSettings | null;
        notices: NoticeItem[];
        classes: ClassItem[];
        stats: { students: number; teachers: number; classes: number };
      }>('/api/public/overview');
      if (data.settings) setSettings(data.settings);
      setNotices(data.notices ?? []);
      setClasses(data.classes ?? []);
      if (data.stats) setStats(data.stats);
    } catch {
      // Keep default fallback settings so public page never breaks
    }
  }, []);

  useEffect(() => {
    loadPublicOverview();
  }, [loadPublicOverview]);

  const handleNavigate = (target: PublicPage) => {
    if (target === 'notices') {
      setPage('home');
      setTimeout(() => {
        document.getElementById('notices-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    if (target === 'contact') {
      setPage('home');
      setTimeout(() => {
        document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    if (target === 'dashboard' && !appUser) {
      setLoginModalOpen(true);
      return;
    }
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    const ok = await signInWithGoogle();
    setSigningIn(false);
    if (ok) {
      setLoginModalOpen(false);
      setPage('dashboard');
    }
  };

  if (page === 'dashboard' && appUser) {
    return (
      <DashboardShell
        settings={settings}
        onSettingsUpdated={(updated) => {
          setSettings(updated);
          loadPublicOverview();
        }}
        onBackToWebsite={() => {
          setPage('home');
          loadPublicOverview();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar
        schoolName={settings.schoolName}
        activePage={page}
        onNavigate={handleNavigate}
        appUser={appUser}
        onOpenLogin={() => {
          if (appUser) {
            setPage('dashboard');
          } else {
            setLoginModalOpen(true);
          }
        }}
      />

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            settings={settings}
            notices={notices}
            classes={classes}
            stats={stats}
            onNavigate={handleNavigate}
            onOpenLogin={() => {
              if (appUser) {
                setPage('dashboard');
              } else {
                setLoginModalOpen(true);
              }
            }}
          />
        )}
        {page === 'admissions' && <AdmissionPortal settings={settings} classes={classes} />}
        {page === 'results' && <ResultPortal settings={settings} />}
      </main>

      {/* Portal Sign-In Modal */}
      {loginModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLoginModalOpen(false)}
        >
          <div
            className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-700" />
                <h2 className="font-display font-bold text-slate-900">
                  Secure School Portal Sign-In
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close sign in dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in with your Google account to access your assigned{' '}
                <strong className="text-slate-900">
                  Admin, Teacher, Parent, or Student Dashboard
                </strong>
                . Role permissions are verified securely on the server.
              </p>

              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={signingIn || authLoading}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 flex items-center justify-center gap-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1H12v2.9h5.35c-.23 1.45-1.66 4.25-5.35 4.25-3.22 0-5.85-2.67-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.57-2.48C16.68 3.78 14.55 2.8 12 2.8 6.92 2.8 2.8 6.92 2.8 12s4.12 9.2 9.2 9.2c5.31 0 8.83-3.73 8.83-8.98 0-.6-.06-1.06-.15-1.12z"
                  />
                </svg>
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <p>• Administrators get full management access plus Teacher/Parent/Student views.</p>
                <p>• Teachers, Parents, and Students are matched by their school-registered email.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SchoolAppInner />
    </AuthProvider>
  );
}
