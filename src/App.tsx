import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { ClassItem, GalleryPhotoItem, NoticeItem, SiteSettings, UserRole } from './types';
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
  const {
    appUser,
    loading: authLoading,
    adminSetupRequired,
    authError,
    loginWithCredentials,
    setupFirstAdmin,
    clearAuthError,
  } = useAuth();
  const [page, setPage] = useState<PublicPage>('home');
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  // Simple Role Login State
  const [loginRole, setLoginRole] = useState<UserRole>('admin');
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [gallery, setGallery] = useState<GalleryPhotoItem[]>([]);
  const [stats, setStats] = useState({ students: 0, teachers: 0, classes: 0 });

  const loadPublicOverview = useCallback(async () => {
    try {
      const data = await apiFetch<{
        settings: SiteSettings | null;
        notices: NoticeItem[];
        classes: ClassItem[];
        gallery?: GalleryPhotoItem[];
        stats: { students: number; teachers: number; classes: number };
      }>('/api/public/overview');
      if (data.settings) setSettings(data.settings);
      setNotices(data.notices ?? []);
      setClasses(data.classes ?? []);
      setGallery(data.gallery ?? []);
      if (data.stats) setStats(data.stats);
    } catch {
      // Keep default fallback settings so public page never breaks
    }
  }, []);

  useEffect(() => {
    loadPublicOverview();
  }, [loadPublicOverview]);

  const handleRoleSwitch = (role: UserRole) => {
    setLoginRole(role);
    clearAuthError();
    setPassword('');
    if (role === 'admin') {
      setIdentifier('admin');
    } else {
      setIdentifier('');
    }
  };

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

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    setSigningIn(true);
    const ok =
      adminSetupRequired && loginRole === 'admin'
        ? await setupFirstAdmin(identifier, password)
        : await loginWithCredentials(loginRole, identifier, password);
    setSigningIn(false);
    if (ok) {
      setPassword('');
      setLoginModalOpen(false);
      setPage('dashboard');
    }
  };

  const identifierConfig: Record<UserRole, { label: string; placeholder: string; hint: string }> = {
    admin: {
      label: 'Admin Username or Email',
      placeholder: 'admin',
      hint: 'Use your School Admin username and password.',
    },
    teacher: {
      label: 'Teacher Employee ID or Email',
      placeholder: 'e.g. TCH-2019-01 or teacher email',
      hint: 'Use the Employee ID / Email and password provided by the Admin.',
    },
    parent: {
      label: 'Parent Email or Mobile Number',
      placeholder: 'e.g. parent@example.com or mobile',
      hint: 'Use the Email / Mobile and password created for you by the Admin.',
    },
    student: {
      label: 'Student Roll Number or Email',
      placeholder: 'e.g. CA-1001',
      hint: 'Use your Roll Number and password created by the Admin.',
    },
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
            clearAuthError();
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
            gallery={gallery}
            stats={stats}
            onNavigate={handleNavigate}
            onOpenLogin={() => {
              if (appUser) {
                setPage('dashboard');
              } else {
                clearAuthError();
                setLoginModalOpen(true);
              }
            }}
          />
        )}
        {page === 'admissions' && <AdmissionPortal settings={settings} classes={classes} />}
        {page === 'results' && <ResultPortal settings={settings} />}
      </main>

      {/* Simple Role-Based Portal Login Modal (Admin / Teacher / Parent / Student) */}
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
                <h2 className="font-display font-bold text-slate-900">School Portal Login</h2>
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

            <form onSubmit={handleCredentialSubmit} className="p-6 space-y-5">
              {/* Role Selector */}
              <div>
                <p className="text-xs font-semibold text-slate-600 mb-2">Select Portal Role</p>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'admin', label: 'Admin' },
                      { id: 'teacher', label: 'Teacher' },
                      { id: 'parent', label: 'Parent' },
                      { id: 'student', label: 'Student' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRoleSwitch(item.id)}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        loginRole === item.id
                          ? 'bg-blue-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {adminSetupRequired && loginRole === 'admin' && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
                  First-time Admin Setup: Choose your Admin password below to initialize your
                  account.
                </div>
              )}

              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {authError}
                </div>
              )}

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {identifierConfig[loginRole].label}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={identifierConfig[loginRole].placeholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={signingIn || authLoading}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
              >
                {signingIn
                  ? 'Signing in...'
                  : adminSetupRequired && loginRole === 'admin'
                  ? 'Set Admin Password & Continue'
                  : `Sign In as ${loginRole.charAt(0).toUpperCase() + loginRole.slice(1)}`}
              </button>

              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                {identifierConfig[loginRole].hint}
              </p>
            </form>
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
