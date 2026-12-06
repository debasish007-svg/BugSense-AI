import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout";
import { DashboardPage } from "./pages/DashboardPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ProjectDetailPage } from "./pages/ProjectDetailPage";
import { CodeAnalysisPage } from "./pages/CodeAnalysisPage";
import { BugReportsPage } from "./pages/BugReportsPage";
import { AnalysisHistoryPage } from "./pages/AnalysisHistoryPage";
import { SettingsPage } from "./pages/SettingsPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="analysis" element={<CodeAnalysisPage />} />
          <Route path="bugs" element={<BugReportsPage />} />
          <Route path="history" element={<AnalysisHistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<DashboardPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
