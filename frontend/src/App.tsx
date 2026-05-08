import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { GeneratePage } from "./pages/GeneratePage";
import { ViewerPage } from "./pages/ViewerPage";
import { ExportPage } from "./pages/ExportPage";
import { JiraBrowserPage } from "./pages/JiraBrowserPage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<GeneratePage />} />
            <Route path="/viewer" element={<ViewerPage />} />
            <Route path="/export" element={<ExportPage />} />
            <Route path="/jira" element={<JiraBrowserPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
