import { Users, Bot } from "lucide-react";
import { NavLink } from "react-router-dom";
import { clsx } from "clsx";

const links = [
  { to: "/", label: "Teams", icon: Users },
  { to: "/agents", label: "Agents", icon: Bot },
];

export default function Sidebar() {
  return (
    <aside className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col p-4 gap-1">
      <h1 className="text-lg font-bold mb-6 text-white">Agents Dashboard</h1>
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            clsx(
              "flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors",
              isActive
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:bg-gray-800 hover:text-white"
            )
          }
        >
          <Icon size={16} />
          {label}
        </NavLink>
      ))}
    </aside>
  );
}
