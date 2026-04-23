import React, { useEffect, useRef, useState, useMemo } from 'react'
import { marked } from 'marked'
import { AlertTriangle, Lightbulb, HelpCircle, Flag, FileText } from 'lucide-react'
import clsx from 'clsx'

marked.setOptions({ gfm: true, breaks: false })

// ---- Annotation type config ----
const TYPE_CONFIG = {
  summary:       { icon: FileText,      color: 'mist',   label: 'Summary' },
  key_decision:  { icon: Lightbulb,     color: 'amber',  label: 'Decision' },
  risk:          { icon: AlertTriangle, color: 'red',    label: 'Risk' },
  open_question: { icon: HelpCircle,    color: 'purple', label: 'Question' },
  flag:          { icon: Flag,          color: 'orange', label: 'Flag' },
}

const COLOR_CLASSES = {
  mist:   { border: 'border-mist-200',   bg: 'bg-mist-50',   icon: 'text-mist-400',   label: 'text-mist-700'   },
  amber:  { border: 'border-amber-200',  bg: 'bg-amber-50',  icon: 'text-amber-400',  label: 'text-amber-700'  },
  red:    { border: 'border-red-200',    bg: 'bg-red-50',    icon: 'text-red-400',    label: 'text-red-700'    },
  purple: { border: 'border-purple-200', bg: 'bg-purple-50', icon: 'text-purple-400', label: 'text-purple-700' },
  orange: { border: 'border-orange-200', bg: 'bg-orange-50', icon: 'text-orange-400', label: 'text-orange-700' },
}

function InlineAnnotation({ annotation }) {
  const cfg = TYPE_CONFIG[annotation.type] || TYPE_CONFIG.flag
  const colors = COLOR_CLASSES[cfg.color]
  const Icon = cfg.icon
  const html = marked.parse(annotation.content || '')

  return (
    <div className={clsx('rounded-lg border text-xs mb-2 last:mb-0', colors.border, colors.bg)}>
      <div className="flex items-center gap-1.5 px-2.5 py-1.5">
        <Icon size={10} className={colors.icon} />
        <span className={clsx('font-semibold uppercase tracking-wide text-[10px]', colors.label)}>{cfg.label}</span>
      </div>
      <div
        className={clsx('px-2.5 pb-2.5 text-xs leading-relaxed border-t border-black/5 pt-1.5 annotation-body break-words', colors.label.replace('700', '800'))}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}

// ---- Section parsing ----
// Split markdown into sections: one intro block + one block per h2
function parseSections(content) {
  const tokens = marked.lexer(content)
  const sections = []
  let current = { id: null, heading: null, depth: 0, tokens: [] }

  for (const token of tokens) {
    if (token.type === 'heading' && token.depth <= 2) {
      if (current.tokens.length > 0 || current.heading) {
        sections.push(current)
      }
      const text = token.raw.replace(/^#+\s*/, '').trim().replace(/\*\*/g, '').replace(/`/g, '')
      const id = text.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')
      current = { id, heading: token.raw, depth: token.depth, tokens: [] }
    } else {
      current.tokens.push(token)
    }
  }
  if (current.tokens.length > 0 || current.heading) sections.push(current)

  return sections
}

function sectionToHtml(section) {
  let md = ''
  if (section.heading) md += section.heading + '\n'
  for (const t of section.tokens) md += t.raw
  const raw = marked.parse(md)
  // ensure heading has id
  return raw.replace(/<(h[1-3])>(.*?)<\/h[1-3]>/g, (_, tag, inner) => {
    const text = inner.replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/`/g, '')
    const id = text.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')
    return `<${tag} id="${id}">${inner}</${tag}>`
  })
}

// Build TOC from sections
function buildToc(sections) {
  return sections
    .filter(s => s.heading && s.id)
    .map(s => ({ id: s.id, text: s.heading.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/`/g, '').trim(), depth: s.depth }))
}

// ---- Main component ----
export default function SpecRenderer({ content, showToc = true, annotations = [] }) {
  const sections = useMemo(() => parseSections(content || ''), [content])
  const toc = useMemo(() => buildToc(sections), [sections])
  const [activeId, setActiveId] = useState(null)
  const contentRef = useRef(null)

  // Group annotations by section_id
  const bySection = useMemo(() => {
    const map = {}
    for (const ann of annotations) {
      const key = ann.section_id || '__doc__'
      if (!map[key]) map[key] = []
      map[key].push(ann)
    }
    return map
  }, [annotations])

  const docAnnotations = bySection['__doc__'] || []
  const hasAnyAnnotations = annotations.length > 0

  // Annotations whose section_id doesn't match any parsed section heading
  const matchedIds = new Set(['__doc__', ...sections.map(s => s.id).filter(Boolean)])
  const orphanAnnotations = useMemo(() => {
    return Object.entries(bySection)
      .filter(([key]) => !matchedIds.has(key))
      .flatMap(([, anns]) => anns)
  }, [bySection, sections])

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (e.isIntersecting) setActiveId(e.target.id)
        }
      },
      { rootMargin: '0px 0px -70% 0px', threshold: 0 }
    )
    if (contentRef.current) {
      contentRef.current.querySelectorAll('h1, h2, h3').forEach(el => observer.observe(el))
    }
    return () => observer.disconnect()
  }, [sections])

  const hasToc = showToc && toc.length >= 3

  return (
    <div className="flex gap-6">
      {/* Main content column */}
      <div className="flex-1 min-w-0" ref={contentRef}>
        {/* Doc-level annotations — shown as a banner above content */}
        {docAnnotations.length > 0 && (
          <div className="mb-6 space-y-2">
            {docAnnotations.map(ann => (
              <InlineAnnotation key={ann.id} annotation={ann} />
            ))}
          </div>
        )}

        {/* Sections with inline margin notes */}
        {sections.map((section, i) => {
          const sectionAnnotations = section.id ? (bySection[section.id] || []) : []
          const html = sectionToHtml(section)

          if (!hasAnyAnnotations) {
            // No annotations at all — render flat, full width
            return (
              <div
                key={i}
                className="prose-spec"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            )
          }

          return (
            <div key={i} className="flex gap-4 items-start mb-0">
              {/* Section content */}
              <div
                className="prose-spec flex-1 min-w-0"
                dangerouslySetInnerHTML={{ __html: html }}
              />
              {/* Margin annotations — pinned beside this section */}
                      <div className="w-64 shrink-0 pt-8 min-w-0">
                {sectionAnnotations.map(ann => (
                  <InlineAnnotation key={ann.id} annotation={ann} />
                ))}
              </div>
            </div>
          )
        })}

        {/* Orphaned annotations — section_id didn't match any heading */}
        {orphanAnnotations.length > 0 && (
          <div className="flex gap-4 items-start mt-4">
            <div className="flex-1 min-w-0" />
                    <div className="w-64 shrink-0 min-w-0">
              {orphanAnnotations.map(ann => (
                <InlineAnnotation key={ann.id} annotation={ann} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* TOC — only shown when no annotations (annotations take the right column) */}
      {hasToc && !hasAnyAnnotations && (
        <aside className="hidden xl:block w-52 shrink-0">
          <div className="sticky top-24">
            <p className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">On this page</p>
            <nav className="space-y-0.5">
              {toc.map(({ depth, text, id }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className={clsx(
                    'block text-xs py-0.5 transition-colors truncate',
                    depth === 1 ? 'pl-0' : depth === 2 ? 'pl-3' : 'pl-5',
                    activeId === id ? 'text-sage-600 font-medium' : 'text-stone-400 hover:text-stone-600'
                  )}
                >
                  {text}
                </a>
              ))}
            </nav>
          </div>
        </aside>
      )}
    </div>
  )
}
