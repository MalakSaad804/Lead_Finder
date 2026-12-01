
import React, {
  createContext,
  useContext,
  useState,
  useEffect
} from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("leadFinderUser");

    return savedUser ? JSON.parse(savedUser) : null;
  });

  // Login
  const login = (name) => {
    const userData = {
      name: name,
      email: "user@example.com",
    };

    setUser(userData);

    localStorage.setItem(
      "leadFinderUser",
      JSON.stringify(userData)
    );
  };

  // Logout
  const logout = () => {
    setUser(null);
    localStorage.removeItem("leadFinderUser");
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
