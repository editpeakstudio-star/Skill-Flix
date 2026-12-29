import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';

export const Footer: React.FC = () => {
  const { settings } = useApp();

  return (
    <footer className="border-t border-white/[0.08] bg-[#070912]">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <Logo variant="dark" size="md" />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-slate-400">
              Practical digital skills programs, mentorship, and structured income pathways designed to help learners build real-world independence.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Online Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><Link to="/courses" className="hover:text-white transition-colors">All Courses</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/income-sources" className="hover:text-white transition-colors">Income Sources</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Student Login</Link></li>
              <li><Link to="/register" className="hover:text-white transition-colors">Register</Link></li>
              <li><Link to="/admin/login" className="hover:text-white transition-colors">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Important Links</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Support</Link></li>
              <li><Link to="/legal/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link></li>
              <li><Link to="/legal/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link to="/legal/refund" className="hover:text-white transition-colors">Refund Policy</Link></li>
              <li><Link to="/legal/terms" className="hover:text-white transition-colors">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Contact Us</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <span className="tabular-nums">{settings.whatsappNumber}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <a href={`mailto:${settings.supportEmail}`} className="hover:text-white transition-colors break-all">
                  {settings.supportEmail}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <span>{settings.officeAddress}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/[0.07] pt-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {settings.siteName}. All rights reserved.</p>
          <p>Skill Flix Academy · Digital Learning Platform</p>
        </div>
      </div>
    </footer>
  );
};
