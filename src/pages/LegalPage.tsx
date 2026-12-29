import React from 'react';
import { Link, useParams } from 'react-router-dom';

const CONTENT: Record<string, { title: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the account information you provide during registration and enrollment—such as your name, email address, phone number, and course progress—to deliver your learning dashboard and order receipts.',
      },
      {
        heading: 'Data Protection & Firebase Isolation',
        body: 'User profile records and order histories are stored inside your dedicated Skill Flix Academy Firebase project. Personally identifiable fields are restricted strictly to the account owner and verified administrators under Firestore security rules.',
      },
      {
        heading: 'Contact Regarding Privacy',
        body: 'You may request updates or removal of your account data at any time by contacting our support email listed in the footer.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    sections: [
      {
        heading: 'License to Access Content',
        body: 'Enrolling in a SKILL FLIX program grants you a single, non-transferable lifetime license to stream course videos and use included study templates for your own learning and business practice.',
      },
      {
        heading: 'Account Responsibility',
        body: 'Learners are responsible for safeguarding login credentials and following respectful community guidelines across mentorship groups.',
      },
      {
        heading: 'Platform Updates',
        body: 'Course curricula, bonuses, and pricing tiers may be updated from time to time. Enrolled students automatically retain access to updates within their purchased tier.',
      },
    ],
  },
  refund: {
    title: 'Refund Policy',
    sections: [
      {
        heading: 'Digital Course Delivery',
        body: 'Because SKILL FLIX provides instant digital access to downloadable resources and full recorded modules immediately after enrollment, refunds are reviewed strictly on a case-by-case basis for duplicate billing or unresolved technical access issues.',
      },
      {
        heading: 'How to Request Assistance',
        body: 'Reach our support team within 7 days of purchase with your order number from your Learner Dashboard so our team can resolve the issue promptly.',
      },
    ],
  },
  disclaimer: {
    title: 'Income & Earnings Disclaimer',
    sections: [
      {
        heading: 'Educational Purpose',
        body: 'All SKILL FLIX programs teach practical digital skills, marketing workflows, freelancing systems, and business frameworks. Individual outcomes depend strictly on your dedication, consistency, execution, and market demand.',
      },
      {
        heading: 'No Guaranteed Earnings',
        body: 'Learner stories and top-performer milestones reflect individual efforts and are not promises of fixed or guaranteed income.',
      },
    ],
  },
};

export const LegalPage: React.FC = () => {
  const { type = 'privacy' } = useParams<{ type: string }>();
  const doc = CONTENT[type] || CONTENT.privacy;

  return (
    <div className="min-h-screen bg-[#070912] py-16">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <p className="text-sm font-medium text-[#FF6B35]">SKILL FLIX Legal</p>
        <h1 className="mt-2 font-display text-4xl font-bold text-white">{doc.title}</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated March 2026</p>

        <div className="mt-10 space-y-8 border-t border-white/[0.08] pt-8">
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-display text-xl font-semibold text-white">{s.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-4 border-t border-white/[0.08] pt-6 text-xs text-slate-400">
          <Link to="/legal/privacy" className="hover:text-white">Privacy Policy</Link>
          <Link to="/legal/terms" className="hover:text-white">Terms & Conditions</Link>
          <Link to="/legal/refund" className="hover:text-white">Refund Policy</Link>
          <Link to="/legal/disclaimer" className="hover:text-white">Disclaimer</Link>
        </div>
      </div>
    </div>
  );
};
