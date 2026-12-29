import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CourseCard } from '../components/CourseCard';

export const CoursesPage: React.FC = () => {
  const { publishedCourses, categories, currency, setCurrency } = useApp();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'videos'>('featured');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = publishedCourses.filter((c) => {
      const matchCat = categoryFilter === 'all' || c.categoryId === categoryFilter;
      const matchLevel = levelFilter === 'all' || c.level === levelFilter;
      const matchQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q) ||
        c.categoryName.toLowerCase().includes(q);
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
    <div className="min-h-screen bg-[#070912] py-14">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-medium text-[#FF6B35]">Course Catalog</p>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-white">
              All Skill Programs
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Browse every published course on SKILL FLIX. Search by topic, instructor, level, or compare pricing in INR and USD.
            </p>
          </div>
          <div className="inline-flex self-start rounded-lg border border-white/10 bg-[#0D111E] p-1">
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                currency === 'INR' ? 'bg-brand-gradient text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              ₹ INR
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                currency === 'USD' ? 'bg-brand-gradient text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              $ USD
            </button>
          </div>
        </div>

        {/* Filter toolbar */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses, topics, or instructors..."
              className="w-full rounded-lg border border-white/10 bg-[#121829] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-[#FF6B35] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-lg border border-white/10 bg-[#121829] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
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
              className="w-full rounded-lg border border-white/10 bg-[#121829] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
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
              className="w-full rounded-lg border border-white/10 bg-[#121829] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="videos">Most Lessons</option>
            </select>
          </div>
        </div>

        <p className="mt-6 text-xs text-slate-500 tabular-nums">
          Showing {filtered.length} of {publishedCourses.length} published courses
        </p>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#121829] p-14 text-center">
            <p className="font-display text-lg font-semibold text-white">No matching courses found</p>
            <p className="mt-1 text-sm text-slate-400">Try clearing your search or choosing a different category.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setLevelFilter('all');
              }}
              className="mt-5 rounded-lg bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.14]"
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
