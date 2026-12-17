import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-black/25" style={{ color: 'var(--accent-teal)' }}>
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownBlock: React.FC<{ content: string; className?: string }> = ({ content, className = '' }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`${keyPrefix}-list`} className="list-disc pl-5 space-y-1">
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${idx}`);
      return;
    }

    if (line.startsWith('# ')) {
      flushList(`h1-${idx}`);
      elements.push(
        <h2 key={idx} className="font-display text-2xl font-bold pt-2">
          {renderInline(line.slice(2))}
        </h2>,
      );
    } else if (line.startsWith('## ')) {
      flushList(`h2-${idx}`);
      elements.push(
        <h3 key={idx} className="font-display text-xl font-bold pt-2" style={{ color: 'var(--accent-teal)' }}>
          {renderInline(line.slice(3))}
        </h3>,
      );
    } else if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      elements.push(
        <h4 key={idx} className="font-display text-lg font-semibold pt-1">
          {renderInline(line.slice(4))}
        </h4>,
      );
    } else if (line.startsWith('> ')) {
      flushList(`bq-${idx}`);
      elements.push(
        <blockquote key={idx} className="border-l-4 pl-3 py-1 text-[15px] italic" style={{ borderColor: 'var(--accent-amber)', color: 'var(--muted)' }}>
          {renderInline(line.slice(2))}
        </blockquote>,
      );
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      // Strip redundant leading "- " inside bullet items if extractive snippet started with "- "
      listItems.push(line.replace(/^(?:[-*]|\d+\.)\s+(?:[-*]\s+)?/, ''));
    } else {
      flushList(`p-${idx}`);
      elements.push(
        <p key={idx} className="leading-relaxed">
          {renderInline(line)}
        </p>,
      );
    }
  });

  flushList('end');
  return <div className={`space-y-2.5 text-[16px] ${className}`}>{elements}</div>;
};
