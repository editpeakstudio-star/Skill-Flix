import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildCourseLoginState,
  buildCourseLoginUrl,
  COURSE_ACCESS_AUTH_MESSAGE,
} from '../lib/authRedirect';
import { CourseCard } from '../components/CourseCard';

export const CoursesPage: React.FC = () => {
  const { publishedCourses, categories, currency, setCurrency, currentUser, loading, notify } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCategory = searchParams.get('category') || 'all';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(requestedCategory);
  const [levelFilter, setLevelFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'videos'>('featured');

  useEffect(() => {
    setCategoryFilter(requestedCategory);
  }, [requestedCategory]);

  // Block direct category URL access for unauthenticated users and return them after login
  useEffect(() => {
    if (requestedCategory !== 'all' && !loading && !currentUser) {
      const targetPath = `/courses?category=${encodeURIComponent(requestedCategory)}`;
      notify('Sign in required', COURSE_ACCESS_AUTH_MESSAGE, 'info');
      navigate(buildCourseLoginUrl(targetPath), {
        replace: true,
        state: buildCourseLoginState(targetPath),
      });
    }
  }, [requestedCategory, loading, currentUser, navigate, notify]);

  const handleCategoryChange = (value: string) => {
    if (value !== 'all' && !loading && !currentUser) {
      const targetPath = `/courses?category=${encodeURIComponent(value)}`;
      notify('Sign in required', COURSE_ACCESS_AUTH_MESSAGE, 'info');
      navigate(buildCourseLoginUrl(targetPath), {
        state: buildCourseLoginState(targetPath),
      });
      return;
    }
    setCategoryFilter(value);
    const next = new URLSearchParams(searchParams);
    if (value === 'all') {
      next.delete('category');
    } else {
      next.set('category', value);
    }
    setSearchParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = publishedCourses.filter((c) => {
      const matchCat = categoryFilter === 'all' || c.categoryId === categoryFilter;
      const matchLevel = levelFilter === 'all' || c.level === levelFilter;
      const matchQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q) ||
        c.categoryName.toLowerCase().includes(q) ||
        (c.highlights || []).some((h) => h.toLowerCase().includes(q));
      return matchCat && matchLevel && matchQuery;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceInr - b.priceInr);
    if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceInr - a.priceInr);
    if (sortBy === 'videos') sorted.sort((a, b) => b.videoCount - a.videoCount);
    if (sortBy === 'featured') sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    return sorted;
  }, [publishedCourses, search, categoryFilter, levelFilter, sortBy]);

  return (
    <div className="min-h-screen bg-[#000000]">
      {/* Royal purple header band */}
      <section className="bg-hero-royal pb-12 pt-12 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-semibold text-purple-200">Course Catalog</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-5xl">
              Explore All <span className="text-brand-light-gradient">Skill Programs</span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-purple-100/80 sm:text-base">
              Browse every published course on Skill Flix. Filter by topic, instructor, level, or compare pricing in INR and USD.
            </p>
          </div>
          <div className="inline-flex self-start rounded-full border border-white/20 bg-white/10 p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                currency === 'INR' ? 'bg-white text-[#2A0A6D]' : 'text-purple-100 hover:text-white'
              }`}
            >
              ₹ INR
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                currency === 'USD' ? 'bg-white text-[#2A0A6D]' : 'text-purple-100 hover:text-white'
              }`}
            >
              $ USD
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-20 pt-8 sm:px-8">
        {/* Filter toolbar */}
        <div className="grid grid-cols-1 gap-3.5 rounded-3xl border border-purple-900/[0.08] bg-white p-4 shadow-card-soft md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-400" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses, topics, or instructors..."
              className="w-full rounded-full border border-purple-200 bg-[#FBF9FF] py-2.5 pl-10 pr-4 text-sm text-[#0E0A1F] placeholder:text-slate-400 focus:border-[#7B1FFE] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => handleCategoryChange(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-full border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              aria-label="Filter by level"
              className="w-full rounded-full border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="All Levels">Open to All</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort courses"
              className="w-full rounded-full border border-purple-200 bg-[#FBF9FF] px-4 py-2.5 text-sm text-[#0E0A1F] focus:border-[#7B1FFE] focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="videos">Most Lessons</option>
            </select>
          </div>
        </div>

        <p className="mt-6 text-xs font-medium text-slate-300 tabular-nums">
          Showing {filtered.length} of {publishedCourses.length} published courses
        </p>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-purple-200 bg-white p-14 text-center shadow-card-soft">
            <p className="font-display text-lg font-bold text-[#0E0A1F]">No matching courses found</p>
            <p className="mt-1 text-sm text-slate-600">Try clearing your search or choosing a different category.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                handleCategoryChange('all');
                setLevelFilter('all');
              }}
              className="mt-5 rounded-full bg-brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-violet-glow"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
