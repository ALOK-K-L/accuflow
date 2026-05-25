// web/app/dashboard/components/ThemeToggle.tsx
"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [isLight, setIsLight] = useState(false);

  // 1. Check the browser's memory when the page loads
  useEffect(() => {
    const savedTheme = localStorage.getItem("accuflow-theme");
    if (savedTheme === "light") {
      setIsLight(true);
      document.documentElement.classList.add("light-theme");
    }
  }, []);

  // 2. The switch logic
  const toggleTheme = () => {
    if (isLight) {
      document.documentElement.classList.remove("light-theme");
      localStorage.setItem("accuflow-theme", "dark");
      setIsLight(false);
    } else {
      document.documentElement.classList.add("light-theme");
      localStorage.setItem("accuflow-theme", "light");
      setIsLight(true);
    }
  };

  return (
    <button 
      onClick={toggleTheme}
      type="button"
      className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-sm font-bold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors mr-3"
    >
      {isLight ? "🌙 Dark Mode" : "☀️ Light Mode"}
    </button>
  );
}