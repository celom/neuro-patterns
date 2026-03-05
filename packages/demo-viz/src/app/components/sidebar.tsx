import { NavLink } from 'react-router-dom';
import { patterns } from '../patterns';

export function Sidebar() {
  return (
    <aside className="w-64 shrink-0 border-r border-border-subtle bg-surface-raised h-screen overflow-y-auto sticky top-0">
      <div className="p-4 border-b border-border-subtle">
        <NavLink to="/" className="block">
          <h1 className="text-lg font-bold text-text-primary tracking-tight">
            Neuro Patterns
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Cognitive Architecture Catalog
          </p>
        </NavLink>
      </div>

      <nav className="p-2">
        <ul className="space-y-0.5">
          {patterns.map((p) => (
            <li key={p.id}>
              <NavLink
                to={`/pattern/${p.id}`}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-neural-700/20 text-neural-300 font-medium'
                      : 'text-text-secondary hover:bg-surface-overlay hover:text-text-primary'
                  }`
                }
              >
                <span className="text-xs text-text-muted font-mono w-5 text-right shrink-0">
                  {p.number}
                </span>
                <span className="truncate">{p.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
