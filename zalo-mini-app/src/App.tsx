import BottomNav, { MAIN_TAB_PATHS } from "@/components/BottomNav";
import ToastHost from "@/components/ToastHost";
import HomePage from "@/pages/HomePage";
import MapPage from "@/pages/MapPage";
import NewsDetailPage from "@/pages/NewsDetailPage";
import NewsPage from "@/pages/NewsPage";
import PledgePage from "@/pages/PledgePage";
import ProgramDetailPage from "@/pages/ProgramDetailPage";
import ProgramsPage from "@/pages/ProgramsPage";
import RequestPage from "@/pages/RequestPage";
import { initZaloAppView } from "@/services/zalo";
import { useEffect } from "react";
import { AnimationRoutes, App, Route, useLocation, ZMPRouter } from "zmp-ui";

function AppShell() {
  const location = useLocation();
  const showBottomNav = (MAIN_TAB_PATHS as readonly string[]).includes(location.pathname);

  return (
    <div className="zma-app-shell">
      <div className="zma-app-content">
        <AnimationRoutes>
          <Route path="/" element={<HomePage />} />
          <Route path="/programs" element={<ProgramsPage />} />
          <Route path="/programs/:id" element={<ProgramDetailPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsDetailPage />} />
          <Route path="/pledge" element={<PledgePage />} />
          <Route path="/request" element={<RequestPage />} />
          <Route path="*" element={<HomePage />} />
        </AnimationRoutes>
      </div>
      {showBottomNav ? <BottomNav /> : null}
    </div>
  );
}

export default function MiniApp() {
  useEffect(() => {
    void initZaloAppView();
  }, []);

  return (
    <App>
      <ZMPRouter>
        <AppShell />
      </ZMPRouter>
      <ToastHost />
    </App>
  );
}
