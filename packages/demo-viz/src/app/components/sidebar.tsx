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

        <div className="border-t border-border-subtle mt-3 pt-3">
          <p className="px-3 py-1 text-xs text-text-muted font-medium uppercase tracking-wider">
            Cognitive Loop
          </p>
          <ul className="space-y-0.5 mt-1">
            <li>
              <NavLink
                to="/cognitive-loop"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-axon-700/20 text-axon-300 font-medium'
                      : 'text-text-secondary hover:bg-surface-overlay hover:text-text-primary'
                  }`
                }
              >
                <span className="text-xs text-text-muted font-mono w-5 text-right shrink-0">
                  T
                </span>
                <span className="truncate">Tick Trace</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/ablation"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-synapse-700/20 text-synapse-300 font-medium'
                      : 'text-text-secondary hover:bg-surface-overlay hover:text-text-primary'
                  }`
                }
              >
                <span className="text-xs text-text-muted font-mono w-5 text-right shrink-0">
                  A
                </span>
                <span className="truncate">Ablation Study</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/market-pulse"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-synapse-700/20 text-synapse-300 font-medium'
                      : 'text-text-secondary hover:bg-surface-overlay hover:text-text-primary'
                  }`
                }
              >
                <span className="text-xs text-text-muted font-mono w-5 text-right shrink-0">
                  M
                </span>
                <span className="truncate">Market Pulse</span>
              </NavLink>
            </li>
          </ul>
        </div>
      </nav>
    </aside>
  );
}
