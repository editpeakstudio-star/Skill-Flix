import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ContactPage: React.FC = () => {
  const { settings, submitContactMessage, notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      notify('Missing fields', 'Please fill out your name, email, and message.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: subject.trim() || 'General Inquiry',
        message: message.trim(),
      });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      notify('Send failed', err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070912] py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-sm font-medium text-[#FF6B35]">Support & Inquiries</p>
              <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-white">
                Contact Our Team
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Have questions about course selection, package upgrades, certificates, or technical access? Every submission goes straight into our Admin Messages inbox.
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#121829] p-6">
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-400">WhatsApp & Phone</p>
                  <p className="mt-0.5 text-sm font-medium text-white tabular-nums">{settings.whatsappNumber}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-400">Email Support</p>
                  <p className="mt-0.5 text-sm font-medium text-white break-all">{settings.supportEmail}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B35]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-400">Head Office</p>
                  <p className="mt-0.5 text-sm font-medium text-white">{settings.officeAddress}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/[0.08] bg-[#121829] p-6 sm:p-8">
              {sent ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" aria-hidden="true" />
                  <h2 className="mt-4 font-display text-2xl font-bold text-white">Inquiry Sent</h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Thank you for reaching out. Your message is now queued inside the SKILL FLIX Admin Panel.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="mt-6 rounded-lg bg-white/[0.08] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.14]"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300">Full Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300">Phone / WhatsApp</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300">Subject</label>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Course upgrade, certificate, etc."
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Message</label>
                    <textarea
                      required
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can our team help you?"
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#070912] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-gradient px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
