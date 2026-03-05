import { Link } from 'react-router-dom';
import { patterns } from '../patterns';

export function Home() {
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary tracking-tight">
          Neuro Patterns
        </h1>
        <p className="text-text-secondary mt-2 max-w-2xl">
          Interactive visualizations of cognitive architecture design patterns.
          Each pattern is grounded in identifiable brain circuits and mapped to
          software analogues.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {patterns.map((p) => (
          <Link
            key={p.id}
            to={`/pattern/${p.id}`}
            className="group block p-4 rounded-lg border border-border-subtle bg-surface-raised hover:bg-surface-overlay hover:border-neural-700/40 transition-colors"
          >
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="text-xs font-mono text-text-muted">
                #{p.number}
              </span>
              <h3 className="text-sm font-semibold text-text-primary group-hover:text-neural-300 transition-colors">
                {p.name}
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              {p.description}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
