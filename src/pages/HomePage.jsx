import React from 'react'
import { Link } from 'react-router-dom'
import { Grid3x3, GitPullRequest, Search, ArrowRight } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="max-w-2xl mx-auto pt-16 pb-24">
      <div className="mb-12 text-center">
        <div className="flex justify-center mb-4">
          <svg width="36" height="32" viewBox="0 0 18 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <line x1="9" y1="0" x2="0" y2="16" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
            <line x1="9" y1="0" x2="18" y2="16" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
            <line x1="0" y1="16" x2="18" y2="16" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="text-3xl font-light text-stone-800 mb-3 tracking-tight">Vista</h1>
        <p className="text-stone-400 text-sm">A quiet place to review your specifications</p>
      </div>

      <div className="grid gap-3">
        <Card
          to="/browse"
          icon={<Grid3x3 size={18} />}
          title="Browse Specs"
          description="Explore all specs in the loaded directory, organized by category"
        />
        <Card
          to="/pr"
          icon={<GitPullRequest size={18} />}
          title="Review a PR"
          description="Pull changes from a GitHub pull request and review additions and modifications side-by-side"
        />
        <Card
          to="/search"
          icon={<Search size={18} />}
          title="Search"
          description="Full-text search across all spec content and frontmatter"
        />
      </div>

    </div>
  )
}

function Card({ to, icon, title, description }) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 p-5 bg-white border border-stone-200 rounded-xl hover:border-stone-300 hover:shadow-sm transition-all"
    >
      <span className="mt-0.5 text-sage-500">{icon}</span>
      <div className="flex-1">
        <p className="font-medium text-stone-800 text-sm mb-0.5">{title}</p>
        <p className="text-stone-400 text-xs leading-relaxed">{description}</p>
      </div>
      <ArrowRight size={14} className="mt-1 text-stone-300 group-hover:text-stone-400 transition-colors" />
    </Link>
  )
}
