import ExecutiveKpiRibbon from "./ExecutiveKpiRibbon.jsx";
import WorkflowGuide from "./WorkflowGuide.jsx";

 

import UnifiedExecutiveStatusBar from "./UnifiedExecutiveStatusBar.jsx";

 

import BackToTop from "./BackToTop";

 

import { useEffect, useMemo, useRef, useState } from "react";

 

import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

 

import { navigationSections } from "../config/navigation";
import { navigationEntryMatches, navigationDestination } from "../lib/politicalNarrativeNavigation.js";
import { sectionStartDestination, searchNavigationEntries } from "../lib/platformNavigationSearch.mjs";

 

import {

 

  filterNavigationForAccess,

 

  flattenNavigation,

 

  PLAN_DETAILS,

 

} from "../lib/entitlements.js";

 

import { useAuth } from "../context/AuthContext.jsx";

 

import EntitlementRouteGuard from "./EntitlementRouteGuard.jsx";

 

 

 

function cx(...classes) {

 

  return classes.filter(Boolean).join(" ");

 

}

 

 

 

function getInitials(user) {

 

  const name = user?.name || user?.full_name || user?.email || "VS";

 

  return String(name)

 

    .split(/[ @.]/)

 

    .filter(Boolean)

 

    .slice(0, 2)

 

    .map((part) => part[0]?.toUpperCase())

 

    .join("");

 

}

 

 

 


 

 

 

export default function AppShell() {

 

  const location = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const mobileMenuRef = useRef(null);

 

  const {

 

    user,

 

    logout,

 

    planTier = "free",

 

    entitlementSet = new Set(),

 

    isPlatformAdmin = false,

 

    isAdministrator = false,

 

    canViewAllPages = false,

 

    accessLevel = "standard",

 

    canAccessRoute = () => false,

 

  } = useAuth?.() || {};

 

  const [openMenu, setOpenMenu] = useState("");

 

  const [mobileOpen, setMobileOpen] = useState(false);

 

  const [query, setQuery] = useState("");

 

  const [navigationMode, setNavigationMode] = useState("core");

 

 

 

  const visibleNavigation = useMemo(

 

    () =>

 

      filterNavigationForAccess(navigationSections, {

 

        planTier,

 

        entitlementSet,

 

        user,

 

        navigationMode,

 

      }),

 

    [planTier, entitlementSet, user, navigationMode]

 

  );

 

 

 

  // Discovery remains limited to pages the existing role/plan filter allows.
  // Core/All still controls menus, not whether an otherwise authorized page can be found.
  const discoveryNavigation = useMemo(
    () => filterNavigationForAccess(navigationSections, {
      planTier, entitlementSet, user, navigationMode: canViewAllPages ? "all" : "core",
    }),
    [planTier, entitlementSet, user, canViewAllPages]
  );
  const visibleFlattenedNavigation = useMemo(
    () => flattenNavigation(discoveryNavigation),
    [discoveryNavigation]
  );
  const homeDestination = canAccessRoute("/executive-workspace")
    ? "/executive-workspace"
    : visibleNavigation.map(sectionStartDestination).find(Boolean) || null;

  const activeSection = useMemo(() => {

 

    return (

 

      discoveryNavigation.find((section) =>

 

        section.items.some((item) => navigationEntryMatches(item, location.pathname))

 

      )?.label || "VoterSpheres"

 

    );

 

  }, [location.pathname, discoveryNavigation]);

 

 

 

  const currentPage = useMemo(() => {

 

    return (

 

      visibleFlattenedNavigation.find(

 

        (item) => navigationEntryMatches(item, location.pathname)

 

      )?.label ||

 

      activeSection

 

    );

 

  }, [location.pathname, activeSection, visibleFlattenedNavigation]);

 

 

 

  const searchResults = useMemo(
    () => searchNavigationEntries(visibleFlattenedNavigation, query),
    [query, visibleFlattenedNavigation]
  );
  const searchOpen = Boolean(query.trim());

  useEffect(() => {
    setOpenMenu("");
    setMobileOpen(false);
    setQuery("");
  }, [location.key]);

  function changeNavigationMode(keepMobile = false) {
    setNavigationMode(current => current === "core" ? "all" : "core");
    setOpenMenu("");
    if (!keepMobile) setMobileOpen(false);
    setQuery("");
  }

  function closeSearch(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    setQuery("");
    searchRef.current?.focus();
  }

  function closeMenus() {

 

    setOpenMenu("");

 

    setMobileOpen(false);

 

    setQuery("");

 

  }

 

 

 

  const accountLabel = isPlatformAdmin
    ? "Platform Admin"
    : isAdministrator
      ? `Firm administrator · ${PLAN_DETAILS[planTier]?.label || "Free"}`
      : accessLevel === "executive"
        ? `Executive · ${PLAN_DETAILS[planTier]?.label || "Free"}`
        : PLAN_DETAILS[planTier]?.label || "Free";

  function accountTools(keepMobile) {
    return (
      <>
        {canViewAllPages ? (
          <button
            type="button"
            className={cx("vs-pill", navigationMode === "all" && "active")}
            onClick={() => changeNavigationMode(keepMobile)}
            title={navigationMode === "core" ? "Show every page available to your role" : "Return to the simplified navigation"}
          >
            {navigationMode === "core" ? "All Pages" : "Core Pages"}
          </button>
        ) : null}
        {canAccessRoute("/notifications") ? (
          <Link className="vs-pill" to="/notifications" onClick={closeMenus}>Alerts</Link>
        ) : null}
        {canAccessRoute("/campaign-operations-studio") ? (
          <Link className="vs-pill" to="/campaign-operations-studio" onClick={closeMenus}>AI Studio</Link>
        ) : null}
        {canAccessRoute("/billing") ? (
          <Link className="vs-pill" to="/billing" onClick={closeMenus}>{accountLabel}</Link>
        ) : <span className="vs-pill vs-account-label">{accountLabel}</span>}
        <div className="vs-avatar" aria-hidden="true">{getInitials(user)}</div>
        {logout ? (
          <button type="button" className="vs-pill" onClick={logout}>Logout</button>
        ) : null}
      </>
    );
  }

  return (

 

    <div

      className={cx(

        "vs-top-shell",

        navigationMode === "all" && "vs-all-pages-mode"

      )}

    >

 

      <style>{`

 

        :root {

 

          --vs-orange: #fb923c;

 

          --vs-orange-light: #fdba74;

 

          --vs-orange-dark: #f97316;

 

        }

 

 

 

        .vs-page-title,

 

        .page-title,

 

        h1,

 

        .vs-section-title,

 

        .vs-page-eyebrow {

 

          color: var(--vs-orange) !important;

 

          text-shadow: none !important;

 

        }

 

 

 

        .vs-top-shell {

 

          min-height: 100vh;

 

          background:

 

            radial-gradient(circle at top left, rgba(251, 146, 60, 0.13), transparent 30%),

 

            radial-gradient(circle at bottom right, rgba(37, 99, 235, 0.10), transparent 30%),

 

            #020617;

 

          color: var(--vs-text, #e5e7eb);

 

        }

 

 

 

        .vs-top-nav {

 

          position: sticky;

 

          top: 0;

 

          z-index: 70;

 

          border-bottom: 1px solid rgba(148, 163, 184, 0.14);

 

          background: rgba(2, 6, 23, 0.94);

 

          backdrop-filter: blur(18px);

 

        }

 

 

 

        .vs-top-row {

 

          display: grid;

 

          grid-template-columns: 270px minmax(0, 1fr) auto;

 

          grid-template-areas: "brand menu tools";

 

          gap: 16px;

 

          align-items: center;

 

          padding: 12px 22px;

 

        }

 

 

 

        .vs-brand {

 

          grid-area: brand;

 

          display: flex;

 

          align-items: center;

 

          gap: 14px;

 

          text-decoration: none;

 

          color: white;

 

          min-width: 0;

 

        }

 

 

 

        .vs-logo {

 

          width: 52px;

 

          height: 52px;

 

          border-radius: 18px;

 

          display: grid;

 

          place-items: center;

 

          background:

 

            radial-gradient(circle at 28% 24%, rgba(255,255,255,.36), transparent 24%),

 

            linear-gradient(135deg, var(--vs-orange), var(--vs-orange-dark));

 

          color: white;

 

          font-size: 22px;

 

          font-weight: 1000;

 

          letter-spacing: -0.12em;

 

          box-shadow: 0 20px 60px rgba(251, 146, 60, 0.38);

 

          flex: 0 0 auto;

 

        }

 

 

 

        .vs-brand strong {

 

          display: block;

 

          font-size: 16px;

 

          letter-spacing: -0.04em;

 

        }

 

 

 

        .vs-brand span {

 

          display: block;

 

          margin-top: 2px;

 

          font-size: 11px;

 

          color: rgba(203, 213, 225, 0.62);

 

        }

 

 

 

        .vs-menu-row {

 

          grid-area: menu;

 

          display: flex;

 

          justify-content: center;

 

          gap: 8px;

 

          min-width: 0;

 

        }

 

 

 

        .vs-menu-wrap {

 

          position: relative;

 

        }

 

 

 

        .vs-menu-button {

 

          border: 1px solid rgba(148, 163, 184, 0.14);

 

          background: rgba(15, 23, 42, 0.58);

 

          color: rgba(226, 232, 240, 0.88);

 

          border-radius: 999px;

 

          padding: 9px 12px;

 

          font-size: 12px;

 

          cursor: pointer;

 

          white-space: nowrap;

 

        }

 

 

 

        .vs-menu-button.featured {

 

          background: rgba(251, 146, 60, 0.20);

 

          border-color: rgba(251, 146, 60, 0.44);

 

          color: white;

 

          font-weight: 850;

 

        }

 

 

 

        .vs-menu-button:hover,

 

        .vs-menu-button.active {

 

          color: white;

 

          border-color: rgba(251, 146, 60, 0.50);

 

          background: rgba(251, 146, 60, 0.18);

 

        }

 

 

 

        .vs-dropdown {

 

          position: absolute;

 

          top: calc(100% + 10px);

 

          left: 50%;

 

          transform: translateX(-50%);

 

          z-index: 300;

 

          width: 390px;

 

          max-height: min(72vh, 620px);

 

          overflow: auto;

 

          border-radius: 22px;

 

          border: 1px solid rgba(251, 146, 60, 0.24);

 

          background:

 

            radial-gradient(circle at top right, rgba(251, 146, 60, 0.13), transparent 34%),

 

            rgba(2, 6, 23, 0.98);

 

          box-shadow: 0 28px 90px rgba(0, 0, 0, 0.55);

 

          padding: 10px;

 

          display: grid;

 

          gap: 4px;

 

        }

 

 

 

        .vs-dropdown-title {

 

          color: var(--vs-orange-light);

 

          font-size: 10px;

 

          font-weight: 900;

 

          text-transform: uppercase;

 

          letter-spacing: 0.14em;

 

          padding: 8px 10px 6px;

 

        }

 

 

 

        .vs-dropdown-description {

 

          margin: -2px 10px 8px;

 

          color: rgba(203, 213, 225, 0.72);

 

          font-size: 12px;

 

          line-height: 1.45;

 

        }

 

 

 

        .vs-dropdown-start {

 

          display: flex;

 

          align-items: center;

 

          justify-content: space-between;

 

          margin: 0 4px 8px;

 

          padding: 10px 12px;

 

          border-radius: 14px;

 

          border: 1px solid rgba(251, 146, 60, 0.35);

 

          background: rgba(251, 146, 60, 0.13);

 

          color: #fff;

 

          font-size: 12px;

 

          font-weight: 800;

 

          text-decoration: none;

 

        }

 

 

 

        .vs-dropdown-link {

 

          display: flex;

 

          justify-content: space-between;

 

          gap: 10px;

 

          text-decoration: none;

 

          color: rgba(226, 232, 240, 0.84);

 

          font-size: 13px;

 

          padding: 10px;

 

          border-radius: 14px;

 

          border: 1px solid transparent;

 

        }

 

 

 

        .vs-dropdown-copy {

 

          min-width: 0;

 

        }

 

 

 

        .vs-dropdown-copy strong {

 

          display: block;

 

          color: inherit;

 

          font-size: 13px;

 

          line-height: 1.3;

 

        }

 

 

 

        .vs-dropdown-copy small {

 

          display: block;

 

          margin-top: 3px;

 

          color: rgba(148, 163, 184, 0.72);

 

          font-size: 11px;

 

          line-height: 1.35;

 

        }

 

 

 

        .vs-dropdown-link:hover,

 

        .vs-dropdown-link.active {

 

          color: white;

 

          background: rgba(251, 146, 60, 0.16);

 

          border-color: rgba(251, 146, 60, 0.30);

 

        }

 

 

 

        .vs-dot {

 

          width: 7px;

 

          height: 7px;

 

          border-radius: 999px;

 

          background: var(--vs-orange-light);

 

          opacity: 0;

 

          margin-top: 6px;

 

          flex: 0 0 auto;

 

        }

 

 

 

        .vs-dropdown-link.active .vs-dot {

 

          opacity: 1;

 

        }

 

 

 

        .vs-right-tools {

 

          grid-area: tools;

 

          display: flex;

 

          align-items: center;

 

          gap: 9px;

 

          justify-self: end;

 

          min-width: 0;

 

        }

 

        .vs-all-pages-mode .vs-top-row {

 

          grid-template-columns: 270px minmax(0, 1fr) auto;

 

          grid-template-areas:

 

            "brand . tools"

 

            "menu menu menu";

 

          row-gap: 10px;

 

        }

 

        .vs-all-pages-mode .vs-menu-row {

 

          width: 100%;

 

          justify-content: center;

 

          padding-top: 2px;

 

        }

 

 

 

        .vs-pill {

 

          border: 1px solid rgba(148, 163, 184, 0.16);

 

          background: rgba(15, 23, 42, 0.72);

 

          color: rgba(226, 232, 240, 0.86);

 

          border-radius: 999px;

 

          padding: 9px 11px;

 

          font-size: 12px;

 

          text-decoration: none;

 

          cursor: pointer;

 

          white-space: nowrap;

 

        }

 

 

 

        .vs-pill:hover {

 

          color: white;

 

          border-color: rgba(251, 146, 60, 0.40);

 

          background: rgba(251, 146, 60, 0.14);

 

        }

 

 

 

        .vs-avatar {

 

          width: 34px;

 

          height: 34px;

 

          border-radius: 999px;

 

          display: grid;

 

          place-items: center;

 

          background: linear-gradient(135deg, var(--vs-orange), var(--vs-orange-dark));

 

          color: white;

 

          font-size: 12px;

 

          font-weight: 900;

 

        }

 

 

 

        .vs-search-row {

 

          display: grid;

 

          grid-template-columns: minmax(280px, 620px) auto;

 

          gap: 14px;

 

          align-items: center;

 

          padding: 0 22px 12px;

 

        }

 

 

 

        .vs-search {

 

          position: relative;

 

          width: 100%;

 

          z-index: 20;

 

        }

 

 

 

        .vs-search input {

 

          width: 100%;

 

          border-radius: 16px;

 

          border: 1px solid rgba(148, 163, 184, 0.16);

 

          background: rgba(15, 23, 42, 0.78);

 

          color: white;

 

          padding: 11px 13px;

 

          outline: none;

 

          font-size: 13px;

 

        }

 

 

 

        .vs-search input:focus {

 

          border-color: rgba(251, 146, 60, 0.42);

 

          box-shadow: 0 0 0 3px rgba(251, 146, 60, 0.12);

 

        }

 

 

 

        .vs-search-results {

 

          position: absolute;

 

          z-index: 25;

 

          top: calc(100% + 8px);

 

          left: 0;

 

          width: 100%;

 

          max-height: 380px;

 

          overflow: auto;

 

          border-radius: 20px;

 

          border: 1px solid rgba(251, 146, 60, 0.24);

 

          background: rgba(2, 6, 23, 0.98);

 

          box-shadow: 0 28px 90px rgba(0, 0, 0, 0.55);

 

          padding: 8px;

 

        }

 

 

 

        .vs-search-result {

 

          display: block;

 

          text-decoration: none;

 

          color: rgba(226, 232, 240, 0.94);

 

          padding: 10px;

 

          border-radius: 12px;

 

        }

 

 

 

        .vs-search-result:hover {

 

          background: rgba(251, 146, 60, 0.16);

 

        }

 

 

 

        .vs-search-result small {

 

          display: block;

 

          color: rgba(148, 163, 184, 0.72);

 

          margin-top: 3px;

 

        }

 

 

 

        .vs-page-meta {

 

          display: flex;

 

          justify-content: flex-end;

 

          gap: 18px;

 

          color: rgba(203, 213, 225, 0.72);

 

          font-size: 12px;

 

        }

 

 

 

        .vs-page-meta strong {

 

          color: var(--vs-orange);

 

        }

 

 

 

        .vs-nav-clickaway {

 

          position: fixed;

 

          inset: 0;

 

          z-index: 60;

 

          border: 0;

 

          background: transparent;

 

          cursor: default;

 

        }

 

 

 

        .vs-mobile-button {

 

          display: none;

 

        }

 

 

 

        .vs-mobile-panel {

 

          display: none;

 

        }

 

 

 

        .vs-top-content {

 

          padding: 24px;

 

          min-width: 0;

 

        }

 

 

 

        @media (max-width: 1260px) {

 

          .vs-top-row {

 

            grid-template-columns: 250px 1fr auto;

 

            grid-template-areas: "brand menu tools";

 

          }

 

          .vs-all-pages-mode .vs-top-row {

 

            grid-template-columns: 250px 1fr auto;

 

            grid-template-areas: "brand menu tools";

 

            row-gap: 0;

 

          }

 

 

 

          .vs-menu-row {

 

            display: none;

 

          }

 

 

 

          .vs-mobile-button {

 

            display: inline-flex;

 

          }

 

 

 

          .vs-mobile-panel {

 

            display: grid;

 

            gap: 14px;

 

            padding: 0 22px 18px;

 

          }

 

 

 

          .vs-mobile-panel.closed {

 

            display: none;

 

          }

 

 

 

          .vs-mobile-section {

 

            border-radius: 18px;

 

            border: 1px solid rgba(251, 146, 60, 0.18);

 

            background: rgba(15, 23, 42, 0.54);

 

            padding: 10px;

 

          }

 

 

 

          .vs-mobile-section h3 {

 

            margin: 0 0 8px;

 

            color: var(--vs-orange-light);

 

            font-size: 10px;

 

            font-weight: 900;

 

            text-transform: uppercase;

 

            letter-spacing: 0.14em;

 

          }

 

 

 

          .vs-mobile-links {

 

            display: grid;

 

            grid-template-columns: repeat(2, minmax(0, 1fr));

 

            gap: 6px;

 

          }

 

        }

 

 

 

        @media (max-width: 760px) {

 

          .vs-top-row {

 

            grid-template-columns: 1fr auto;

 

            grid-template-areas: "brand tools";

 

            padding: 12px 14px;

 

          }

 

          .vs-all-pages-mode .vs-top-row {

 

            grid-template-columns: 1fr auto;

 

            grid-template-areas: "brand tools";

 

          }

 

 

 

          .vs-logo {

 

            width: 46px;

 

            height: 46px;

 

            font-size: 20px;

 

          }

 

 

 

          .vs-right-tools .vs-pill:not(.vs-mobile-button) {

 

            display: none;

 

          }

 

 

 

          .vs-brand span {

 

            display: none;

 

          }

 

 

 

          .vs-search-row {

 

            grid-template-columns: 1fr;

 

            padding: 0 14px 12px;

 

          }

 

 

 

          .vs-page-meta {

 

            justify-content: flex-start;

 

            flex-wrap: wrap;

 

          }

 

 

 

          .vs-mobile-links {

 

            grid-template-columns: 1fr;

 

          }

 

 

 

          .vs-top-content {

 

            padding: 14px;

 

          }

 

        

 

          .vs-back-to-top {

 

  position: fixed;

 

  right: 28px;

 

  bottom: 28px;

 

  z-index: 1000;

 

 

 

  display: inline-flex;

 

  align-items: center;

 

  justify-content: center;

 

  gap: 8px;

 

 

 

  min-width: 92px;

 

  height: 46px;

 

  padding: 0 17px;

 

 

 

  border: 1px solid rgba(251, 146, 60, 0.42);

 

  border-radius: 14px;

 

 

 

  background:

 

    linear-gradient(

 

      135deg,

 

      rgba(251, 146, 60, 0.98),

 

      rgba(234, 88, 12, 0.98)

 

    );

 

 

 

  color: #ffffff;

 

 

 

  font-family: inherit;

 

  font-size: 13px;

 

  font-weight: 800;

 

  letter-spacing: 0.02em;

 

 

 

  box-shadow:

 

    0 12px 32px rgba(0, 0, 0, 0.28),

 

    0 4px 12px rgba(234, 88, 12, 0.22);

 

 

 

  cursor: pointer;

 

 

 

  opacity: 0;

 

  visibility: hidden;

 

  pointer-events: none;

 

 

 

  transform: translateY(14px) scale(0.96);

 

 

 

  transition:

 

    opacity 180ms ease,

 

    visibility 180ms ease,

 

    transform 180ms ease,

 

    box-shadow 180ms ease,

 

    filter 180ms ease;

 

}

 

 

 

.vs-back-to-top.is-visible {

 

  opacity: 1;

 

  visibility: visible;

 

  pointer-events: auto;

 

  transform: translateY(0) scale(1);

 

}

 

 

 

.vs-back-to-top:hover {

 

  transform: translateY(-2px) scale(1.02);

 

 

 

  box-shadow:

 

    0 16px 38px rgba(0, 0, 0, 0.32),

 

    0 6px 18px rgba(234, 88, 12, 0.28);

 

 

 

  filter: brightness(1.05);

 

}

 

 

 

.vs-back-to-top:active {

 

  transform: translateY(0) scale(0.98);

 

}

 

 

 

.vs-back-to-top:focus-visible {

 

  outline: 3px solid rgba(251, 146, 60, 0.32);

 

  outline-offset: 4px;

 

}

 

 

 

.vs-back-to-top svg {

 

  flex: 0 0 auto;

 

}

 

 

 

@media (max-width: 760px) {

 

  .vs-back-to-top {

 

    right: 16px;

 

    bottom: 18px;

 

 

 

    min-width: 46px;

 

    width: 46px;

 

    height: 46px;

 

    padding: 0;

 

 

 

    border-radius: 14px;

 

  }

 

 

 

  .vs-back-to-top span {

 

    display: none;

 

  }

 

}

 

 

 

@media (prefers-reduced-motion: reduce) {

 

  .vs-back-to-top {

 

    transition: none;

 

  }

 

}

 


        }
        .vs-search-field { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .vs-search-field input { flex: 1; min-width: 0; box-sizing: border-box; }
        .vs-search-clear {
          flex: 0 0 auto; padding: 9px 11px; border-radius: 12px;
          border: 1px solid rgba(251,146,60,.28); background: #0f172a;
          color: #fdba74; cursor: pointer;
        }
        .vs-search-summary { padding: 8px 10px; color: #cbd5e1; font-size: 12px; line-height: 1.45; }
        .vs-account-label { cursor: default; }
        .vs-top-nav :is(button, a, input):focus-visible {
          outline: 2px solid var(--vs-orange-light); outline-offset: 3px;
        }
        .vs-search-result:focus-visible { background: rgba(251,146,60,.16); }
        .vs-mobile-account-tools { display: none; }
        @media (max-width: 1260px) {
          .vs-mobile-panel { max-height: min(60vh, 560px); overflow-y: auto; overscroll-behavior: contain; }
        }
        @media (max-width: 760px) {
          .vs-mobile-account-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 4px 0; }
          .vs-right-tools > .vs-avatar { display: none; }
          .vs-search-results { max-height: min(50vh, 380px); }
          .vs-search-field input { font-size: 16px; }
        }
      `}</style>

 

 

 

      {openMenu ? (

 

        <button

 

          type="button"

 

          aria-label="Close navigation menu"

 

          className="vs-nav-clickaway"

 

          onClick={() => setOpenMenu("")}

 

        />

 

      ) : null}

 

 

 

      <header className="vs-top-nav">

 

        <div className="vs-top-row">

 

          {homeDestination ? (
            <Link className="vs-brand" to={homeDestination} onClick={closeMenus}>
              <div className="vs-logo">VS</div>
              <div><strong>VoterSpheres</strong><span>Political Operating System</span></div>
            </Link>
          ) : (
            <div className="vs-brand">
              <div className="vs-logo">VS</div>
              <div><strong>VoterSpheres</strong><span>Political Operating System</span></div>
            </div>
          )}
          <nav className="vs-menu-row" aria-label="Main navigation">

 

            {visibleNavigation.map((section) => (

 

              <div key={section.label} className="vs-menu-wrap">

 

                <button
                  id={`vs-section-trigger-${section.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                  aria-expanded={openMenu === section.label}
                  aria-controls={openMenu === section.label ? `vs-section-panel-${section.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}` : undefined}
                  type="button"

 

                  className={cx(

 

                    "vs-menu-button",

 

                    section.featured && "featured",

 

                    activeSection === section.label && "active"

 

                  )}

 

                  onClick={() => {
                    setQuery("");
                    setMobileOpen(false);
                    setOpenMenu(openMenu === section.label ? "" : section.label);
                  }}
                  onKeyDown={event => {
                    if (event.key === "Escape" && openMenu === section.label) {
                      event.preventDefault();
                      setOpenMenu("");
                    }
                  }}

 

                >

 

                  {section.shortLabel || section.label}

 

                </button>

 

 

 

                {openMenu === section.label ? (

 

                  <div className="vs-dropdown"
                    id={`vs-section-panel-${section.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                    onKeyDown={event => {
                      if (event.key !== "Escape") return;
                      event.preventDefault();
                      setOpenMenu("");
                      document.getElementById(`vs-section-trigger-${section.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`)?.focus();
                    }}
                  >

 

                    <div className="vs-dropdown-title">{section.label}</div>

 

                    <p className="vs-dropdown-description">

 

                      {section.description}

 

                    </p>

 

                    {sectionStartDestination(section) ? (

 

                      <Link

 

                        className="vs-dropdown-start"

 

                        to={sectionStartDestination(section)}

 

                        onClick={closeMenus}

 

                      >

 

                        <span>Open {section.shortLabel || section.label}</span>

 

                        <span aria-hidden="true">→</span>

 

                      </Link>

 

                    ) : null}

 

                    {section.items.map((item) => (

 

                      <NavLink

 

                        key={item.to}

 

                        to={navigationDestination(item, location.pathname)}

 

                        onClick={closeMenus}

 

                        className={({ isActive }) =>

 

                          cx("vs-dropdown-link", isActive && "active")

 

                        }

 

                      >

 

                        <span className="vs-dropdown-copy">

 

                          <strong>{item.label}</strong>

 

                          {item.description ? <small>{item.description}</small> : null}

 

                        </span>

 

                        <span className="vs-dot" />

 

                      </NavLink>

 

                    ))}

 

                  </div>

 

                ) : null}

 

              </div>

 

            ))}

 

          </nav>

 

 

 

          <div className="vs-right-tools">

 

            {accountTools(false)}
            <button
              type="button"
              className="vs-pill vs-mobile-button"
              ref={mobileMenuRef}
              aria-expanded={mobileOpen}
              aria-controls="vs-mobile-navigation"
              onClick={() => {
                setOpenMenu("");
                setQuery("");
                setMobileOpen(value => !value);
              }}
            >
              Menu
            </button>
          </div>

 

        </div>

 

 

 

        <div className="vs-search-row">

 

          <div className="vs-search" role="search" aria-label="Find a platform page" onKeyDown={closeSearch}>
            <div className="vs-search-field">
              <input
                ref={searchRef}
                type="search"
                aria-label="Find a platform page"
                aria-controls={searchOpen ? "vs-page-search-results" : undefined}
                placeholder="Find a page (e.g., campaign finance)"
                maxLength={160}
                value={query}
                onChange={event => setQuery(event.target.value)}
                onFocus={() => { setOpenMenu(""); setMobileOpen(false); }}
                onKeyDown={event => {
                  if (event.key !== "Enter" || event.nativeEvent?.isComposing || !searchResults.results.length) return;
                  event.preventDefault();
                  navigate(searchResults.results[0].to);
                  closeMenus();
                }}
              />
              {searchOpen ? (
                <button type="button" className="vs-search-clear" onClick={() => { setQuery(""); searchRef.current?.focus(); }}>Clear</button>
              ) : null}
            </div>
            {searchOpen ? (
              <div className="vs-search-results" id="vs-page-search-results">
                <div className="vs-search-summary" role="status">
                  {searchResults.total === 0
                    ? "No available pages match. Try a page name or a shorter search."
                    : searchResults.total > searchResults.results.length
                      ? `Showing ${searchResults.results.length} of ${searchResults.total} matching pages. Refine your search to see fewer results.`
                      : `${searchResults.total} matching ${searchResults.total === 1 ? "page" : "pages"}`}
                </div>
                {searchResults.results.map(item => (
                  <Link key={item.to} className="vs-search-result" to={item.to} onClick={closeMenus}>
                    <strong>{item.label}</strong>
                    <small>{item.section}{item.description ? ` · ${item.description}` : ""}</small>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="vs-page-meta">

 

            <span>

 

              Section: <strong>{activeSection}</strong>

 

            </span>

 

            <span>

 

              Page: <strong>{currentPage}</strong>

 

            </span>

 

          </div>

 

        </div>

 

 

 

        <nav className={cx("vs-mobile-panel", !mobileOpen && "closed")} id="vs-mobile-navigation" aria-label="Mobile navigation"
          onKeyDown={event => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            setMobileOpen(false);
            mobileMenuRef.current?.focus();
          }}
        >
          <div className="vs-mobile-account-tools">{accountTools(true)}</div>

 

          {visibleNavigation.map((section) => (

 

            <div key={section.label} className="vs-mobile-section">

 

              <h3>{section.label}</h3>

 

              {section.description ? (

 

                <p className="vs-dropdown-description">{section.description}</p>

 

              ) : null}

 

              <div className="vs-mobile-links">

 

                {section.items.map((item) => (

 

                  <NavLink

 

                    key={item.to}

 

                    to={navigationDestination(item, location.pathname)}

 

                    onClick={closeMenus}

 

                    className={({ isActive }) =>

 

                      cx("vs-dropdown-link", isActive && "active")

 

                    }

 

                  >

 

                    <span className="vs-dropdown-copy">

 

                      <strong>{item.label}</strong>

 

                      {item.description ? <small>{item.description}</small> : null}

 

                    </span>

 

                    <span className="vs-dot" />

 

                  </NavLink>

 

                ))}

 

              </div>

 

            </div>

 

          ))}

 

        </nav>
      </header>

 

 

 

      {location.pathname === "/executive-workspace" ? <><ExecutiveKpiRibbon /><UnifiedExecutiveStatusBar /></> : (
        <details className="vs-global-context"><summary>Platform overview — metrics and source health</summary><ExecutiveKpiRibbon /><UnifiedExecutiveStatusBar /></details>
      )}

 

 

 

      <main className="vs-top-content">

 

        <EntitlementRouteGuard>

 

          <WorkflowGuide />
          <Outlet />

 

        </EntitlementRouteGuard>

 

      </main>

 

 

 

      <BackToTop />

 

    </div>

 

  );

 

}
