import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';

export const Footer: React.FC = () => {
  const { settings } = useApp();

  return (
    <footer className="relative bg-[#0E0421] text-purple-100/80">
      {/* Subtle purple glow rim at top */}
      <div className="h-1 w-full bg-gradient-to-r from-[#4C1D95] via-[#9333EA] to-[#6366F1]" />

      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <Logo variant="dark" size="md" showTagline />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-purple-200/65">
              Expert-led digital skill programs, flexible learning, verified certificates, and a community that grows together.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Online Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-purple-200/65">
              <li><Link to="/courses" className="hover:text-white transition-colors">All Courses</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About Skill Flix</Link></li>
              <li><Link to="/income-sources" className="hover:text-white transition-colors">Affiliate Program</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Student Login</Link></li>
              <li><Link to="/register" className="hover:text-white transition-colors">Sign Up</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Important Links</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-purple-200/65">
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Support</Link></li>
              <li><Link to="/legal/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link></li>
              <li><Link to="/legal/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link to="/legal/refund" className="hover:text-white transition-colors">Refund Policy</Link></li>
              <li><Link to="/legal/terms" className="hover:text-white transition-colors">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">Contact Us</h3>
            <ul className="mt-4 space-y-3 text-sm text-purple-200/65">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" aria-hidden="true" />
                <span className="tabular-nums">{settings.whatsappNumber}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" aria-hidden="true" />
                <a href={`mailto:${settings.supportEmail}`} className="hover:text-white transition-colors break-all">
                  {settings.supportEmail}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" aria-hidden="true" />
                <span>{settings.officeAddress}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs text-purple-200/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {settings.siteName}. All rights reserved.</p>
          <p>Learn • Practice • Grow</p>
        </div>
      </div>
    </footer>
  );
};
