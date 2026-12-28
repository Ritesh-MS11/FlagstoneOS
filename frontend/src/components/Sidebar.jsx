import { useState } from 'react';
import {
  LayoutDashboard,
  DoorOpen,
  FileText,
  Cpu,
  ShieldCheck,
  SlidersHorizontal,
  ChevronRight,
  Calendar,
  ListChecks,
  Menu,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { can } from '../config/permissions';

const NAV_ITEMS = [
  { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard, permission: 'view:executive' },
  { id: 'handovers', label: 'Room Handovers', icon: DoorOpen, permission: null },
  {
    id: 'mom',
    label: 'Live MoM',
    icon: FileText,
    permission: null,
    children: [
      { id: 'mom-calendar', label: 'Meeting Calendar', icon: Calendar },
      { id: 'mom-points', label: 'Meeting Points', icon: ListChecks },
    ],
  },
  { id: 'commissioning', label: 'T&C Domino', icon: Cpu, permission: null },
  { id: 'permits', label: 'Work Permits (PTW)', icon: ShieldCheck, permission: null },
  { id: 'governance', label: 'Governance & Audit', icon: SlidersHorizontal, permission: 'view:audit' },
];

export default function Sidebar({ activePage, onSelectPage, collapsed, onToggleCollapse }) {
  const [hoveredGroup, setHoveredGroup] = useState(null);
  const { user, logout } = useAuth();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || can(user, item.permission)
  );

  return (
    <aside
      className={`sticky top-0 h-screen z-30 shrink-0 border-r border-slate-200 bg-white flex flex-col transition-all duration-200 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="h-12 px-3 border-b border-slate-200 flex items-center justify-between">
        {!collapsed && (
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2">
            Navigation
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const hasChildren = Boolean(item.children?.length);
          const isGroupActive = hasChildren
            ? item.children.some((c) => c.id === activePage)
            : activePage === item.id;

          if (!hasChildren) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPage(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isGroupActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          }

          return (
            <div
              key={item.id}
              className="relative"
              onMouseEnter={() => setHoveredGroup(item.id)}
              onMouseLeave={() => setHoveredGroup(null)}
            >
              <button
                type="button"
                onClick={() => onSelectPage(item.children[0].id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isGroupActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && (
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      hoveredGroup === item.id ? 'translate-x-0.5' : ''
                    }`}
                  />
                )}
              </button>

              {hoveredGroup === item.id && (
                <div className="absolute left-full top-0 pl-1.5 z-40">
                  <div className="w-52 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 px-1.5 space-y-1">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.label}
                    </div>
                    {item.children.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = activePage === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectPage(sub.id);
                            setHoveredGroup(null);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                            isSubActive
                              ? 'bg-blue-50 text-blue-700 font-semibold'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {user && (
        <div className="mt-auto border-t border-slate-200 p-3">
          {!collapsed && (
            <>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Role
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 truncate">
                {user.label}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {user.name} · {user.email}
              </div>
            </>
          )}
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className={`${
              collapsed ? 'w-full flex justify-center' : 'mt-3 w-full flex items-center justify-center gap-1.5'
            } rounded-md border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:border-red-300 hover:text-red-600 transition cursor-pointer`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      )}
    </aside>
  );
}
