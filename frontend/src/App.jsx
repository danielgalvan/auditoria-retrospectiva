import { Navigate, Outlet } from "react-router-dom";

import Sidebar from "./components/sidebar/Sidebar";
import Header from "./components/header/Header";

function App() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app">
      <Sidebar />

      <div className="main">
        <Header />

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default App;