import MiniApp from "@/App";
import "leaflet/dist/leaflet.css";
import React from "react";
import { createRoot } from "react-dom/client";
import "zmp-ui/zaui.css";
import "./styles/app.css";

const container = document.getElementById("app");
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <MiniApp />
    </React.StrictMode>
  );
}
