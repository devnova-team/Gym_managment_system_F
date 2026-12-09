import { useState, useEffect, useMemo, useContext, useRef, useCallback } from "react";
import type { MouseEvent, ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMediaQuery } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { IoIosArrowBack } from "react-icons/io";
import { HiOutlineXMark } from "react-icons/hi2";
import {
  RiMegaphoneLine,
  RiUserStarLine,
  RiVipCrownLine,
} from "react-icons/ri";
import { FiActivity, FiUsers } from "react-icons/fi";
import SharedTabs from "@/shared/navigation/SharedTabs";
import Logo from "@/shared/components/ui/Logo";
import NavBar from "@/shared/navigation/NavBar";
import DashboardFooter from "@/shared/components/ui/DashboardFooter";
import { AuthContext } from "@/features/auth/context/AuthProvider";
import DashboardFeatureRoutes from "@/features/dashboard/screens/DashboardFeatureRoutes";

const TAB_VALUES_TEMPLATE: Array<{
  id: number;
  value: string;
  icon: ReactNode;
  labelKey: string;
  ownerOnly?: boolean;
}> = [
  {
    id: 1,
    value: "overview",
    icon: <FiActivity size={20} />,
    labelKey: "nav.dashboard",
  },
  {
    id: 2,
    value: "members",
    icon: <RiUserStarLine size={20} />,
    labelKey: "nav.members",
  },
  {
    id: 11,
    value: "subscriptions",
    icon: <RiVipCrownLine size={20} />,
    labelKey: "nav.subscriptions",
  },
  {
    id: 3,
    value: "attendance",
    icon: <FiUsers size={20} />,
    labelKey: "nav.attendance",
  },
  {
    id: 4,
    value: "communication",
    icon: <RiMegaphoneLine size={20} />,
    labelKey: "nav.communication",
  },
];

const Dashboard = ({ children }) => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.dir() === "rtl";
  const pathname = usePathname();
  const router = useRouter();
  const { isOwner } = useContext(AuthContext);
  const pendingNavigationTargets = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );

  const clearPendingNavigationTargets = useCallback(() => {
    pendingNavigationTargets.current.forEach(clearTimeout);
    pendingNavigationTargets.current.clear();
  }, []);

  useEffect(() => {
    clearPendingNavigationTargets();
    return clearPendingNavigationTargets;
  }, [clearPendingNavigationTargets, pathname]);

  const startNavigation = useCallback(
    (href: string) => {
      const target = new URL(href, window.location.origin);
      if (target.origin !== window.location.origin) return false;

      const destination = `${target.pathname}${target.search}`;
      const currentDestination = `${pathname}${window.location.search}`;
      if (
        destination === currentDestination ||
        pendingNavigationTargets.current.has(destination)
      ) {
        return false;
      }

      const timeout = setTimeout(() => {
        if (pendingNavigationTargets.current.get(destination) === timeout) {
          pendingNavigationTargets.current.delete(destination);
        }
      }, 10000);
      pendingNavigationTargets.current.set(destination, timeout);
      return true;
    },
    [pathname],
  );

  const handleNavigationClickCapture = (
    event: MouseEvent<HTMLDivElement>,
  ) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const clickedElement = event.target;
    if (!(clickedElement instanceof Element)) return;

    const link = clickedElement.closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      link.hasAttribute("download") ||
      (link.target && link.target !== "_self")
    ) {
      return;
    }

    const target = new URL(link.href);
    if (
      target.pathname === pathname &&
      target.search === window.location.search &&
      target.hash !== window.location.hash
    ) {
      return;
    }

    if (
      target.origin === window.location.origin &&
      !startNavigation(target.href)
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // Filter tabs by role and memoize translated labels
  const tabValues = useMemo(() => {
    return TAB_VALUES_TEMPLATE.filter((tab) => !tab.ownerOnly || isOwner).map(
      (tab) => ({
        ...tab,
        label: t(tab.labelKey, tab.value),
      }),
    );
  }, [t, isOwner]);

  const currentTab = useMemo(
    () => pathname.split("/").pop() || "overview",
    [pathname],
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const isSmallScreen = useMediaQuery("(max-width: 1200px)");
  const isMobileScreen = useMediaQuery("(max-width: 768px)");

  useEffect(() => {
    if (isMobileScreen || isSmallScreen) {
      setIsSidebarOpen(false);
    } else {
      setIsSidebarOpen(true);
    }
  }, [isMobileScreen, isSmallScreen]);

  return (
    <div
      onClickCapture={handleNavigationClickCapture}
      className="h-screen w-full overflow-hidden bg-bg-light dark:bg-[#0c101d] text-slate-800 dark:text-slate-100 flex flex-col"
    >
      {/* Mobile backdrop */}
      {isMobileScreen && isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Main Application Frame */}
      <div className="w-full flex h-full overflow-hidden">
        {/* Sidebar */}
        {(!isMobileScreen || (isMobileScreen && isSidebarOpen)) && (
          <div
            data-sidebar="true"
            className={`
                            ${
                              isMobileScreen
                                ? `fixed inset-y-0 ${isRTL ? "right-0" : "left-0"} w-65 z-40`
                                : isSidebarOpen
                                  ? "w-[18%] min-w-64 relative"
                                  : "w-[5.5%] min-w-18 relative"
                            } 
                            bg-white dark:bg-[#0e1517] border-r border-slate-200 dark:border-slate-800/80
                            text-slate-800 dark:text-white px-3 py-4 flex flex-col justify-start items-start h-full
                            transition-all duration-300 ease-in-out shadow-xs dark:shadow-xl z-20
                        `}
          >
            {/* Mobile close button */}
            {isMobileScreen && (
              <button
                onClick={() => setIsSidebarOpen(false)}
                className={`
                                    absolute top-4 ${isRTL ? "left-4" : "right-4"}
                                    text-slate-700 hover:text-slate-900 dark:text-white dark:hover:text-gray-200 transition-colors
                                    p-1 cursor-pointer z-50
                                `}
                aria-label="Close Sidebar"
              >
                <HiOutlineXMark size={26} />
              </button>
            )}

            {/* Desktop collapse toggle button */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={`
                                absolute top-1/2 transform -translate-y-1/2 z-30
                                ${isRTL ? "-left-3.5" : "-right-3.5"}
                                bg-white hover:bg-slate-50 dark:bg-[#0e1517] dark:hover:bg-[#151f22] text-brand-800 dark:text-[#85F40F] rounded-full p-1.5 cursor-pointer shadow-md
                                hidden md:flex items-center justify-center border border-slate-200 dark:border-slate-800
                                transition-all duration-200
                            `}
              aria-label="Toggle Sidebar width"
            >
              <IoIosArrowBack
                size={18}
                className={`transition-transform duration-300 ${
                  isRTL
                    ? isSidebarOpen
                      ? "rotate-180"
                      : "rotate-0"
                    : isSidebarOpen
                      ? "rotate-0"
                      : "rotate-180"
                }`}
              />
            </button>

            {/* Brand Logo */}
            <Logo
              showLabels={isSidebarOpen || isMobileScreen}
              isSidebarOpen={isSidebarOpen || isMobileScreen}
            />

            {/* Shared Navigation Menu */}
            <SharedTabs
              tabValue={currentTab}
              onChange={(value) => {
                const target = `/dashboard/${value}`;
                if (startNavigation(target)) router.push(target);
                if (isMobileScreen) setIsSidebarOpen(false);
              }}
              tabValues={tabValues}
              orientation="vertical"
              defaultValue={"overview"}
              showLabels={isSidebarOpen || isMobileScreen}
            />
          </div>
        )}

        {/* Right Area: Header Navbar + Dynamic Content */}
        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
          <NavBar
            setIsSidebarOpen={setIsSidebarOpen}
            isSidebarOpen={isSidebarOpen}
          />

          {/* Scrollable View Content */}
          <main
            data-panel="true"
            className="flex-1 w-full overflow-y-auto max-lg:no-scrollbar bg-slate-50 dark:bg-[#0c101d] p-4 md:p-6 lg:p-8 transition-colors flex flex-col justify-between"
          >
            <div className="flex-1 w-full">
              <DashboardFeatureRoutes />
              {children}
            </div>
            <DashboardFooter />
          </main>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
