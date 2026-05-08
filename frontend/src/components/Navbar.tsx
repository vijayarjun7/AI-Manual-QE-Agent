import { NavLink } from "react-router-dom";
import { StatusBar } from "./StatusBar";

const links = [
  { to: "/", label: "Generate" },
  { to: "/jira", label: "Jira Browser" },
  { to: "/viewer", label: "Test Cases" },
  { to: "/export", label: "Export & Sync" },
];

export function Navbar() {
  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-indigo-600 rounded-md flex items-center justify-center">
            <span className="text-white text-xs font-bold">QE</span>
          </div>
          <span className="font-bold text-gray-900 text-sm">AI QE Agent</span>
        </div>
        <div className="flex gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>
      </div>
      <StatusBar />
    </nav>
  );
}
