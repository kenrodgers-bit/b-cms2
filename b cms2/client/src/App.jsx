import { useState } from "react";
import { Dashboard } from "./components/Dashboard";
import { LoginForm } from "./components/LoginForm";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(getStoredUser());

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <main className="app-shell">
      {!user ? <LoginForm onLogin={setUser} /> : <Dashboard user={user} onLogout={logout} />}
    </main>
  );
}
