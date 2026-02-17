import { useMemo } from 'react';
import { highlight } from 'sugar-high';

interface CodeBlockProps {
  code: string;
  /** Extra Tailwind classes on the outer wrapper */
  className?: string;
}

export function CodeBlock({ code, className = '' }: CodeBlockProps) {
  const html = useMemo(() => highlight(code), [code]);

  return (
    <div
      className={`sh-theme rounded-lg bg-[#0c0f14] p-4 overflow-x-auto ${className}`}
    >
      <pre className="text-[11px] leading-[1.7] font-mono">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
