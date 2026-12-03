import { Outlet } from "react-router";
import Navbar from "./Navbar.jsx";

// Shared layout wrapper with sticky Navbar, main content container, and footer
const MainLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf7f2] text-stone-800">
      <Navbar />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <Outlet />
      </main>
      <footer className="no-print border-t border-stone-200 bg-white/70 py-4 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <span>ScamShield – Smart Scam Detection &amp; Victim Assistance</span>
          <span>India Cybercrime Helpline: 1930 · cybercrime.gov.in</span>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
