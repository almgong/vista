import React from 'react'
import clsx from 'clsx'

const statusStyles = {
  'ai-generated-draft': 'bg-amber-50 text-amber-700 border-amber-200',
  'reviewed': 'bg-sage-50 text-sage-700 border-sage-200',
  'approved': 'bg-mist-50 text-mist-700 border-mist-200',
  'deprecated': 'bg-stone-100 text-stone-500 border-stone-200',
  'in-progress': 'bg-blue-50 text-blue-700 border-blue-200',
}

export default function StatusBadge({ status }) {
  if (!status) return null
  const style = statusStyles[status] || 'bg-stone-100 text-stone-600 border-stone-200'
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border', style)}>
      {status}
    </span>
  )
}
