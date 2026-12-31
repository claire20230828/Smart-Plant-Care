import { BrowserRouter, Routes, Route } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import MyPlantsPage from "./pages/MyPlantsPage";
import ObservationsPage from "./pages/ObservationsPage";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/plants" element={<MyPlantsPage />} />
        <Route path="/observations" element={<ObservationsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;