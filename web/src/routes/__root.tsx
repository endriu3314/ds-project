import { createRootRoute, Link, Outlet } from "@tanstack/react-router";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { NetworkPanel } from "../components/network-panel";

const navLink =
  "border-b-2 px-3 py-4 text-sm font-medium transition-colors duration-150";
const navLinkInactive =
  "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white";
const navLinkActive =
  "border-blue-500 font-bold text-gray-900 dark:border-blue-400 dark:text-white";

export const Route = createRootRoute({
  component: () => (
    <main>
      <div className="flex items-center gap-8 px-4 bg-white dark:bg-stone-800 border-b border-gray-200 dark:border-stone-700">
        <h2 className="font-bold">Lab</h2>
        <nav className="flex justify-between">
          <div className="flex gap-1">
            <Link to="/" className={navLink} activeProps={{ className: navLinkActive }} inactiveProps={{ className: navLinkInactive }}>Overview</Link>
            <Link to="/likes" className={navLink} activeProps={{ className: navLinkActive }} inactiveProps={{ className: navLinkInactive }}>Likes</Link>
            <Link to="/feed" className={navLink} activeProps={{ className: navLinkActive }} inactiveProps={{ className: navLinkInactive }}>Feed</Link>
            <Link to="/seats" className={navLink} activeProps={{ className: navLinkActive }} inactiveProps={{ className: navLinkInactive }}>Seats</Link>
          </div>
        </nav>
      </div>

      <div className="p-4">
        <Outlet />
      </div>

      <NetworkPanel />
      <ReactQueryDevtools />
    </main>
  ),
});
