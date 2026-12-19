"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRegion } from "@/hooks/useRegion";

function RegionToggle() {
  const { countryCode, setCountryCode, isRegionResolved } = useRegion();

  if (!isRegionResolved) return null;

  const flagMap: Record<string, string> = { 
    US: "🇺🇸", 
    IN: "🇮🇳", 
    GB: "🇬🇧", 
    CA: "🇨🇦", 
    AU: "🇦🇺", 
    JP: "🇯🇵" 
  };

  return (
    <div className="db-region" data-glass="region">
      <span aria-hidden="true">{flagMap[countryCode] || "🌍"}</span>
      <select
        aria-label="Viewing region"
        value={countryCode}
        onChange={(e) => setCountryCode(e.target.value)}
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0,
          cursor: "pointer",
          width: "100%",
          height: "100%",
          appearance: "none",
          WebkitAppearance: "none",
        }}
      >
        <option value="US">🇺🇸 United States</option>
        <option value="IN">🇮🇳 India</option>
        <option value="GB">🇬🇧 United Kingdom</option>
        <option value="CA">🇨🇦 Canada</option>
        <option value="AU">🇦🇺 Australia</option>
        <option value="JP">🇯🇵 Japan</option>
      </select>
    </div>
  );
}

export default function FloatingNav() {
  const pathname = usePathname() || "/home"; 

  const navItems = [
    { 
      id: "home", 
      path: "/home", 
      icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg> 
    },
    { 
      id: "search", 
      path: "/home/search", 
      icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg> 
    },
    { 
      id: "swipe", 
      path: "/home/swipe", 
      icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
    },
    { 
      id: "saved", 
      path: "/home/saved", 
      icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg> 
    },
    { 
      id: "profile", 
      path: "/home/profile", 
      icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg> 
    }
  ];

  return (
    <nav className="db-rail" data-glass="rail" aria-label="Main">
      {navItems.map((item) => {
        const active = item.path === "/home" ? pathname === "/home" : pathname.startsWith(item.path);
        const label = item.id[0].toUpperCase() + item.id.slice(1);
        return (
          <Link key={item.id} href={item.path} title={label} aria-label={label}
            aria-current={active ? "page" : undefined}
            data-glass={active ? "selected" : "nav"}>
            {item.icon}
          </Link>
        );
      })}
      <span className="db-divider" />
      <RegionToggle />
    </nav>
  );
}
