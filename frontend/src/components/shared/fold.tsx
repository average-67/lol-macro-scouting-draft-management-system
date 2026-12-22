import type { ReactNode } from 'react'

type FoldProps = { title: string; children: ReactNode }

export const Fold = ({ title, children }: FoldProps) => (
  <details className="group mt-6 border-t border-border pt-4">
    <summary className="cursor-pointer text-section font-semibold">{title}</summary>
    {children}
  </details>
)
