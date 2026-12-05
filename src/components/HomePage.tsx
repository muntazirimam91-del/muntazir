import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  FileText,
  Mail,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import type { ClassItem, GalleryPhotoItem, NoticeItem, SiteSettings } from '../types';
import { formatCurrency, formatDate } from '../lib/api';
import { MediaImage } from './MediaImage';
import type { PublicPage } from './Navbar';

const HERO_IMAGE = '/src/assets/images/hero_school_campus_1796487628803.jpg';
const PRINCIPAL_IMAGE = '/src/assets/images/principal_portrait_1796487626018.jpg';
const SCIENCE_LAB_IMAGE = '/src/assets/images/facility_science_lab_1796487625994.jpg';
const LIBRARY_IMAGE = '/src/assets/images/facility_library_1796487626704.jpg';
const SPORTS_IMAGE = '/src/assets/images/gallery_sports_complex_1796487624314.jpg';
const AUDITORIUM_IMAGE = '/src/assets/images/gallery_auditorium_1796487625901.jpg';

interface HomePageProps {
  settings: SiteSettings;
  notices: NoticeItem[];
  classes: ClassItem[];
  gallery: GalleryPhotoItem[];
  stats: { students: number; teachers: number; classes: number };
  onNavigate: (page: PublicPage) => void;
  onOpenLogin: () => void;
  initialSection?: 'notices' | 'contact' | null;
}

export function HomePage({
  settings,
  notices,
  classes,
  gallery,
  stats,
  onNavigate,
  onOpenLogin,
}: HomePageProps) {
  const [noticeFilter, setNoticeFilter] = useState<'all' | 'notice' | 'holiday' | 'event' | 'exam'>('all');
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string; caption: string } | null>(null);
  const [contactForm, setContactForm] = useState({ name: '', phone: '', message: '' });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const filteredNotices =
    noticeFilter === 'all'
      ? notices
      : notices.filter((n) => n.category === noticeFilter || (noticeFilter === 'holiday' && n.isHoliday));

  const galleryItems =
    gallery.length > 0
      ? gallery.map((item) => ({
          src: item.imageData,
          title: item.title,
          caption: item.caption || item.category,
        }))
      : [
          {
            src: HERO_IMAGE,
            title: 'Main Academic Quad',
            caption: 'Sunlit limestone courtyard connecting the primary, middle, and senior academic wings.',
          },
          {
            src: SPORTS_IMAGE,
            title: 'Athletics Track & Pavilion',
            caption: 'Eight-lane synthetic running track, regulation football pitch, and covered pavilion.',
          },
          {
            src: AUDITORIUM_IMAGE,
            title: 'Performing Arts Auditorium',
            caption: '420-seat acoustic auditorium for debates, annual concerts, and science symposia.',
          },
          {
            src: LIBRARY_IMAGE,
            title: 'Central Learning Commons',
            caption: 'Over 28,000 print volumes, digital research journals, and quiet seminar tables.',
          },
        ];

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.phone.trim()) return;
    setContactSubmitted(true);
    setContactForm({ name: '', phone: '', message: '' });
  };

  return (
    <div className="bg-white">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-4">
              {settings.affiliation} · Established {settings.establishedYear}
            </p>
            <h1
              className="font-display font-bold text-slate-900 tracking-tight leading-[1.1] mb-5"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                textWrap: 'balance',
              }}
            >
              {settings.tagline}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Admissions for Academic Session {settings.academicYear} are now open. Apply online,
              track daily attendance, pay school fees securely via UPI, and download official
              examination report cards from one unified platform.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('admissions')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Online Admission
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Check Exam Results
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="text-sm font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 px-2 py-2 whitespace-nowrap shrink-0"
              >
                Staff & Parent Portal
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[360px] rounded-xl overflow-hidden border border-slate-200">
              <MediaImage
                src={HERO_IMAGE}
                alt={`${settings.schoolName} main academic campus`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6">
                <p className="text-sm font-semibold text-white">
                  {settings.schoolName} Main Campus
                </p>
                <p className="text-xs text-slate-200 mt-0.5">{settings.address}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column Institutional Proof Strip below Hero */}
        <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-blue-700 tabular-nums">
              {stats.students > 0 ? `${stats.students}+` : '640+'}
            </p>
            <p className="text-sm font-medium text-slate-900 mt-1">Active Enrolled Students</p>
            <p className="text-xs text-slate-500 mt-0.5">Live records in portal database</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-blue-700 tabular-nums">
              {stats.teachers > 0 ? stats.teachers : '48'}
            </p>
            <p className="text-sm font-medium text-slate-900 mt-1">Qualified Faculty</p>
            <p className="text-xs text-slate-500 mt-0.5">Postgraduate & B.Ed. educators</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-blue-700 tabular-nums">
              99.4%
            </p>
            <p className="text-sm font-medium text-slate-900 mt-1">Board Examination Pass Rate</p>
            <p className="text-xs text-slate-500 mt-0.5">Consistent distinction over 10 years</p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-blue-700 tabular-nums">
              Before 10 AM
            </p>
            <p className="text-sm font-medium text-slate-900 mt-1">Daily Absentee Alerts</p>
            <p className="text-xs text-slate-500 mt-0.5">Automated WhatsApp parent updates</p>
          </div>
        </div>
      </section>

      {/* 2. ABOUT SCHOOL & PRINCIPAL'S MESSAGE */}
      <section className="bg-slate-50 border-y border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* About School */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-semibold text-blue-700 mb-2">About the School</p>
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {settings.aboutTitle}
                </h2>
              </div>
              <p className="text-slate-600 leading-relaxed">{settings.aboutBody}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    01. Structured Academic Rigor
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Small class ratios, weekly formative assessments, and published digital report
                    cards keep parents informed after every exam cycle.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    02. Transparent Parent Partnership
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Direct parent access to daily attendance history, online UPI fee receipts,
                    holiday circulars, and class teacher feedback.
                  </p>
                </div>
              </div>
            </div>

            {/* Principal's Message */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <p className="text-xs font-semibold text-blue-700 mb-5">Principal’s Message</p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-4">
                  <div className="aspect-[3/4] rounded-lg overflow-hidden border border-slate-200">
                    <MediaImage
                      src={PRINCIPAL_IMAGE}
                      alt={settings.principalName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="sm:col-span-8 flex flex-col justify-between">
                  <blockquote className="text-sm sm:text-base text-slate-700 leading-relaxed">
                    “{settings.principalMessage}”
                  </blockquote>
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <p className="font-display font-semibold text-slate-900">
                      {settings.principalName}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{settings.principalTitle}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FACILITIES & INFRASTRUCTURE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-blue-700 mb-2">Facilities & Infrastructure</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Purpose-built learning spaces across STEM, humanities, and athletics
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary feature 1 */}
          <div className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
            <div className="aspect-[16/10] overflow-hidden">
              <MediaImage
                src={SCIENCE_LAB_IMAGE}
                alt="STEM Science and Robotics Laboratory"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                01. STEM, Physics & Robotics Laboratories
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Separate physics, chemistry, biology, and embedded-robotics labs outfitted with
                digital microscopes, 3D fabrication units, and structured safety stations for Grades
                6–12.
              </p>
            </div>
          </div>

          {/* Primary feature 2 */}
          <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
            <div className="aspect-[4/3] overflow-hidden">
              <MediaImage
                src={LIBRARY_IMAGE}
                alt="School Central Library"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                02. Central Library & Reading Commons
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Sunlit two-level library with 28,000+ cataloged titles, quiet individual study
                carrels, and faculty-guided research hours.
              </p>
            </div>
          </div>

          {/* Typographic infrastructure cards (slots beyond image budget) */}
          <div className="lg:col-span-4 border border-slate-200 rounded-xl p-6 bg-slate-50/70">
            <h3 className="font-display text-base font-semibold text-slate-900">
              03. Smart Digital Classrooms
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Every classroom features interactive projection boards, natural cross-ventilation,
              ergonomic desks, and high-speed academic fiber connectivity.
            </p>
          </div>
          <div className="lg:col-span-4 border border-slate-200 rounded-xl p-6 bg-slate-50/70">
            <h3 className="font-display text-base font-semibold text-slate-900">
              04. Sports & Athletics Complex
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Full-size grass football field, 400m athletics track, indoor badminton courts, and
              daily supervised physical education coaching.
            </p>
          </div>
          <div className="lg:col-span-4 border border-slate-200 rounded-xl p-6 bg-slate-50/70">
            <h3 className="font-display text-base font-semibold text-slate-900">
              05. Campus Safety & Transport
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              CCTV-monitored entry gates, GPS-tracked school buses, full-time campus infirmary
              nurse, and automated morning attendance alerts.
            </p>
          </div>
        </div>
      </section>

      {/* 4. NOTICE BOARD & LATEST NEWS / EVENTS */}
      <section
        id="notices-section"
        className="bg-slate-50 border-y border-slate-200 py-16 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-blue-700 mb-2">
                Notice Board · News & Holidays
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Official Circulars & Upcoming Events
              </h2>
            </div>

            {/* Interactive filter controls */}
            <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'notice', label: 'Notices' },
                  { id: 'holiday', label: 'Holidays' },
                  { id: 'event', label: 'Events' },
                  { id: 'exam', label: 'Exams' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNoticeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    noticeFilter === tab.id
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredNotices.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No announcements published in this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredNotices.map((notice) => (
                <article
                  key={notice.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2.5">
                      <span className="font-semibold text-blue-700 capitalize">
                        {notice.isHoliday ? 'Holiday' : notice.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(notice.eventDate || notice.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{notice.createdBy}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {notice.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{notice.content}</p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Audience: {notice.targetAudience}</span>
                    {notice.whatsappNotified && (
                      <span className="text-emerald-700 font-medium">Sent to Parents via WhatsApp</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. CAMPUS GALLERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-2">Campus Gallery</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Life at {settings.schoolName}
            </h2>
          </div>
          <p className="text-sm text-slate-500">Click any photograph to view full size</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {galleryItems.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setLightboxImage(item)}
              className="group text-left rounded-xl overflow-hidden border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <MediaImage
                  src={item.src}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <p className="font-display text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. TRANSPARENT FEE STRUCTURE SUMMARY */}
      {classes.length > 0 && (
        <section className="bg-slate-50 border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-blue-700 mb-2">
                  Fee Structure · Session {settings.academicYear}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Monthly & Annual Tuition Schedule
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admissions')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
              >
                Apply for Admission
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">Class / Section</th>
                      <th className="py-3.5 px-5">Room</th>
                      <th className="py-3.5 px-5 text-right">Monthly Tuition</th>
                      <th className="py-3.5 px-5 text-right">Annual Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classes.map((cls) => (
                      <tr key={cls.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-slate-900">{cls.name}</td>
                        <td className="py-3.5 px-5 text-slate-600 font-mono text-xs">
                          {cls.roomNumber}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-medium text-slate-900 tabular-nums">
                          {formatCurrency(cls.monthlyFee)}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-medium text-blue-700 tabular-nums">
                          {formatCurrency(cls.annualFee)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. CONTACT INFORMATION & ENQUIRY */}
      <section id="contact-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold text-blue-700 mb-2">Contact Admissions & Office</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Visit our campus or reach our office
              </h2>
            </div>

            <div className="space-y-4 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-blue-700 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Campus Address</p>
                  <p className="text-slate-600 mt-0.5">{settings.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-blue-700 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Admissions Helpline</p>
                  <p className="text-slate-600 font-mono mt-0.5">{settings.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-blue-700 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Official Email</p>
                  <p className="text-slate-600 mt-0.5">{settings.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-blue-700 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Office Hours</p>
                  <p className="text-slate-600 mt-0.5">{settings.officeHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8">
            <h3 className="font-display text-lg font-semibold text-slate-900 mb-1">
              Request a Campus Callback
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Have a question about admissions, curriculum, or transport routes? Leave your details
              below.
            </p>

            {contactSubmitted ? (
              <div className="bg-white border border-emerald-200 rounded-lg p-5">
                <p className="font-semibold text-emerald-800 text-sm">Enquiry Received</p>
                <p className="text-sm text-slate-600 mt-1">
                  Thank you for contacting {settings.schoolName}. Our admissions counselor will call
                  you back during office hours ({settings.officeHours}).
                </p>
                <button
                  type="button"
                  onClick={() => setContactSubmitted(false)}
                  className="mt-4 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Parent / Guardian Name
                    </label>
                    <input
                      type="text"
                      required
                      value={contactForm.name}
                      onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Mobile / WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={contactForm.phone}
                      onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 98XXX XXXXX"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Message or Question
                  </label>
                  <textarea
                    rows={3}
                    value={contactForm.message}
                    onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Grade applying for, preferred tour day, or fee question..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Request Callback
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-slate-900 text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-8">
          <div className="max-w-sm">
            <p className="font-display text-lg font-bold text-white">{settings.schoolName}</p>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              {settings.affiliation} · {settings.address}
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('admissions')}
              className="hover:text-white transition-colors"
            >
              Online Admission
            </button>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="hover:text-white transition-colors"
            >
              Exam Results
            </button>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="hover:text-white transition-colors"
            >
              Notice Board
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Portal Login
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between gap-2 text-xs text-slate-500">
          <span>
            © {new Date().getFullYear()} {settings.schoolName}. All rights reserved.
          </span>
          <span>Academic Session {settings.academicYear}</span>
        </div>
      </footer>

      {/* Gallery Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <p className="font-display font-semibold text-slate-900 text-sm">
                {lightboxImage.title}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close image preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <MediaImage
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="w-full max-h-[70vh] object-cover"
            />
            <p className="px-5 py-3.5 text-sm text-slate-600">{lightboxImage.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
