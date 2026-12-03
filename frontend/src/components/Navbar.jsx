import { Link, NavLink, useNavigate } from "react-router";

// Top navigation bar for authenticated ScamShield pages
const Navbar = () => {
  const navigate = useNavigate();

  // Clear the stored JWT and return the user to the login screen
  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  return (
    <header className="no-print bg-white/95 border-b border-stone-200 sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-purple-700 text-white font-bold text-sm shadow-xs">
            S
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold text-stone-900">ScamShield</span>
            <span className="hidden sm:block text-[11px] text-stone-500">
              Scam Detection &amp; Assistance
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-purple-50 text-purple-800"
                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
              }`
            }
          >
            Dashboard
          </NavLink>

          <NavLink
            to="/submit"
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-purple-50 text-purple-800"
                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
              }`
            }
          >
            Evidence Intake
          </NavLink>

          <NavLink
            to="/history"
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-purple-50 text-purple-800"
                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
              }`
            }
          >
            Scan History
          </NavLink>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3.5 py-1.5 text-sm font-semibold text-amber-900 transition-colors cursor-pointer"
          >
            Log Out
          </button>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
