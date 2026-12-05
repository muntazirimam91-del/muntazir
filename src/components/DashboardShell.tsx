import { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { SiteSettings, UserRole } from '../types';
import { AdminDashboard } from './dashboards/AdminDashboard';
import { TeacherDashboard } from './dashboards/TeacherDashboard';
import { ParentDashboard } from './dashboards/ParentDashboard';
import { StudentDashboard } from './dashboards/StudentDashboard';

interface DashboardShellProps {
  settings: SiteSettings;
  onSettingsUpdated: (updated: SiteSettings) => void;
  onBackToWebsite: () => void;
}

export function DashboardShell({
  settings,
  onSettingsUpdated,
  onBackToWebsite,
}: DashboardShellProps) {
  const { appUser, profile, logout } = useAuth();
  const [adminViewRole, setAdminViewRole] = useState<UserRole>('admin');

  if (!appUser) return null;

  const activeRole: UserRole = appUser.role === 'admin' ? adminViewRole : appUser.role;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Dashboard Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 no-print">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              School Website
            </button>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="font-display font-bold text-slate-900 truncate text-sm sm:text-base">
              {settings.schoolName}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Admin Role Preview Switcher — strictly available only to verified admins */}
            {appUser.role === 'admin' && (
              <div className="hidden md:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'admin', label: 'Admin' },
                    { id: 'teacher', label: 'Teacher' },
                    { id: 'parent', label: 'Parent' },
                    { id: 'student', label: 'Student' },
                  ] as const
                ).map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setAdminViewRole(role.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      adminViewRole === role.id
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
            )}

            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-slate-900 leading-tight">{appUser.name}</p>
              <p className="text-[11px] text-slate-500 capitalize">{appUser.role} Account</p>
            </div>

            <button
              type="button"
              onClick={async () => {
                await logout();
                onBackToWebsite();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Mobile role switcher for admin */}
        {appUser.role === 'admin' && (
          <div className="md:hidden px-4 pb-3 flex items-center gap-1 overflow-x-auto">
            {(['admin', 'teacher', 'parent', 'student'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setAdminViewRole(r)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize whitespace-nowrap ${
                  adminViewRole === r ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {r} View
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Active Role Workspace */}
      <main className="flex-1">
        {activeRole === 'admin' && (
          <AdminDashboard settings={settings} onSettingsUpdated={onSettingsUpdated} />
        )}
        {activeRole === 'teacher' && <TeacherDashboard settings={settings} />}
        {activeRole === 'parent' && (
          <ParentDashboard
            settings={settings}
            isAdminPreview={appUser.role === 'admin'}
            availableParents={profile?.adminLists?.parents ?? []}
          />
        )}
        {activeRole === 'student' && (
          <StudentDashboard
            settings={settings}
            isAdminPreview={appUser.role === 'admin'}
            availableStudents={profile?.adminLists?.students ?? []}
          />
        )}
      </main>
    </div>
  );
}
