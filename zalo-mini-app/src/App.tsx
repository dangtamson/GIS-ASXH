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
import { AnimationRoutes, App, Route, ZMPRouter } from "zmp-ui";

export default function MiniApp() {
  useEffect(() => {
    void initZaloAppView();
  }, []);

  return (
    <App>
      <ZMPRouter>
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
      </ZMPRouter>
      <ToastHost />
    </App>
  );
}
