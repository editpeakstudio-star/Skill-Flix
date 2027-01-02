import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

interface SEOProps {
  title?: string;
  description?: string;
  canonicalPath?: string;
  ogImage?: string;
  type?: 'website' | 'article' | 'profile';
  schema?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const DEFAULT_TITLE = 'Skill Flix – Online Learning Platform for Digital Skills';
const DEFAULT_DESCRIPTION =
  'Skill Flix is an online learning platform where you can learn professional video editing, content creation and digital skills through practical courses.';
const DEFAULT_OG_IMAGE = 'https://skillflix.in/src/assets/images/hero_creator_cutout_v3.png';

export const SEO: React.FC<SEOProps> = ({
  title,
  description,
  canonicalPath,
  ogImage = DEFAULT_OG_IMAGE,
  type = 'website',
  schema,
}) => {
  const { pathname } = useLocation();
  const { publishedCourses } = useApp();

  useEffect(() => {
    let computedTitle = title || DEFAULT_TITLE;
    let computedDesc = description || DEFAULT_DESCRIPTION;

    // Specific page SEO overrides based on path
    if (!title) {
      if (pathname === '/' || pathname === '') {
        computedTitle = 'Skill Flix – Online Learning Platform for Digital Skills';
        computedDesc = DEFAULT_DESCRIPTION;
      } else if (pathname.startsWith('/courses') && pathname !== '/courses') {
        const slug = pathname.split('/').pop();
        const course = publishedCourses.find((c) => c.slug === slug || c.id === slug);
        if (course) {
          computedTitle = `${course.title} – Online ${course.categoryName} Course | Skill Flix`;
          computedDesc =
            course.subtitle ||
            `Master ${course.title} with practical video lessons, expert mentorship, and lifetime access on Skill Flix.`;
        }
      } else {
        switch (pathname) {
          case '/courses':
            computedTitle = 'Online Digital Skills & Video Editing Courses | Skill Flix';
            computedDesc =
              'Explore professional online courses in video editing, content creation, YouTube growth, and digital business on Skill Flix.';
            break;
          case '/about':
            computedTitle = 'About Skill Flix – Digital Skills Education Platform';
            computedDesc =
              'Learn about Skill Flix, our practical curriculum, expert faculty, and mission to empower learners and creators with real digital skills.';
            break;
          case '/affiliate':
            computedTitle = 'Affiliate Partner Program – Earn Up to 50% Commission | Skill Flix';
            computedDesc =
              'Join the Skill Flix Affiliate Program. Earn up to 50% commission by recommending expert-led digital skill courses with transparent real-time tracking.';
            break;
          case '/income-sources':
            computedTitle = '6 Digital Income Tracks & Monetization Guides | Skill Flix';
            computedDesc =
              'Discover practical digital income tracks including freelancing retainers, digital product selling, creator brand deals, and affiliate marketing.';
            break;
          case '/leaderboard':
            computedTitle = 'Top Earners & Affiliate Leaderboard | Skill Flix';
            computedDesc =
              'View top performing partners and verified affiliate earnings on the Skill Flix community leaderboard.';
            break;
          case '/contact':
            computedTitle = 'Contact Skill Flix Support & Inquiries';
            computedDesc =
              'Get in touch with Skill Flix support for questions regarding courses, certificates, student dashboard, or affiliate commissions.';
            break;
          case '/login':
            computedTitle = 'Student Login – Skill Flix Learning Platform';
            computedDesc =
              'Sign in to your Skill Flix student account to access your enrolled courses, lessons, progress, and referral links.';
            break;
          case '/register':
            computedTitle = 'Create Free Account & Join Skill Flix';
            computedDesc =
              'Sign up for a free Skill Flix account to start learning digital skills and access your instant referral link.';
            break;
          case '/dashboard':
          case '/affiliate/dashboard':
            computedTitle = 'User Dashboard & Affiliate Analytics | Skill Flix';
            computedDesc = 'Manage your enrolled skill packages, watch progress, and track referral earnings.';
            break;
          case '/affiliate/links':
            computedTitle = 'Refer Link & Course Affiliate Links | Skill Flix';
            computedDesc = 'Get your personal refer link and course-specific affiliate links to share and earn commissions.';
            break;
          case '/affiliate/tracking':
            computedTitle = 'Referral & Click Tracking Dashboard | Skill Flix';
            computedDesc = 'Monitor live visitor clicks, signups, attributed orders, and payout history.';
            break;
          case '/leaderboard':
            computedTitle = 'Top Earners Leaderboard | Skill Flix';
            computedDesc = 'Explore verified commission earnings on the Skill Flix partner leaderboard.';
            break;
          default:
            if (pathname.startsWith('/legal/')) {
              const legalType = pathname.split('/').pop();
              const nameMap: Record<string, string> = {
                privacy: 'Privacy Policy',
                terms: 'Terms & Conditions',
                refund: 'Refund Policy',
                disclaimer: 'Income Disclaimer',
              };
              const docName = nameMap[legalType || 'privacy'] || 'Legal Notice';
              computedTitle = `${docName} – Skill Flix`;
              computedDesc = `Read the ${docName} for Skill Flix digital learning platform and affiliate program.`;
            }
            break;
        }
      }
    }

    // Update document title
    document.title = computedTitle;

    // Update meta description
    let metaDescEl = document.querySelector('meta[name="description"]');
    if (!metaDescEl) {
      metaDescEl = document.createElement('meta');
      metaDescEl.setAttribute('name', 'description');
      document.head.appendChild(metaDescEl);
    }
    metaDescEl.setAttribute('content', computedDesc);

    // Update OpenGraph tags
    const ogTags: Record<string, string> = {
      'og:title': computedTitle,
      'og:description': computedDesc,
      'og:type': type,
      'og:url': window.location.origin + (canonicalPath || pathname),
      'og:image': ogImage,
      'og:site_name': 'Skill Flix',
    };

    for (const [property, content] of Object.entries(ogTags)) {
      let tag = document.querySelector(`meta[property="${property}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('property', property);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    }

    // Update Twitter Card tags
    const twitterTags: Record<string, string> = {
      'twitter:card': 'summary_large_image',
      'twitter:title': computedTitle,
      'twitter:description': computedDesc,
      'twitter:image': ogImage,
    };

    for (const [name, content] of Object.entries(twitterTags)) {
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('name', name);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    }

    // Update canonical link
    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', window.location.origin + (canonicalPath || pathname));

    // Handle JSON-LD Structured Data
    let schemaEl = document.querySelector('script#dynamic-ld-json');
    if (!schemaEl) {
      schemaEl = document.createElement('script');
      schemaEl.setAttribute('id', 'dynamic-ld-json');
      schemaEl.setAttribute('type', 'application/ld+json');
      document.head.appendChild(schemaEl);
    }

    const defaultSchemas: Array<Record<string, unknown>> = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Skill Flix',
        url: 'https://skillflix.in/',
        potentialAction: {
          '@type': 'SearchAction',
          target: 'https://skillflix.in/courses?search={search_term_string}',
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: 'Skill Flix',
        alternateName: 'SkillFlix Academy',
        url: 'https://skillflix.in/',
        logo: 'https://skillflix.in/favicon.svg',
        sameAs: ['https://skillflix.in/'],
        description: DEFAULT_DESCRIPTION,
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Sector 50',
          addressLocality: 'Noida',
          addressRegion: 'Uttar Pradesh',
          postalCode: '201301',
          addressCountry: 'IN',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-8800461629',
          contactType: 'customer support',
          email: 'support@skillflix.academy',
        },
      },
    ];

    if (schema) {
      if (Array.isArray(schema)) {
        defaultSchemas.push(...schema);
      } else {
        defaultSchemas.push(schema);
      }
    }

    schemaEl.textContent = JSON.stringify(defaultSchemas.length === 1 ? defaultSchemas[0] : defaultSchemas);
  }, [pathname, title, description, canonicalPath, ogImage, type, schema, publishedCourses]);

  return null;
};
