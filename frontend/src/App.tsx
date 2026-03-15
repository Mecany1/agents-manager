import { Route, Routes } from "react-router-dom";

import TeamsPage from "./pages/TeamsPage";
import AgentsPage from "./pages/AgentsPage";
import Sidebar from "./components/Sidebar";

export default function App() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Routes>
          <Route path="/" element={<TeamsPage />} />
          <Route path="/agents" element={<AgentsPage />} />
        </Routes>
      </main>
    </div>
  );
}
