
import React, {
  createContext,
  useContext,
  useState,
} from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = sessionStorage.getItem("leadFinderUser");

    if (!savedUser) return null;

    try {
      return JSON.parse(savedUser);
    } catch (error) {
      sessionStorage.removeItem("leadFinderUser");
      sessionStorage.removeItem("leadFinderToken");
      return null;
    }
  });

  const login = (userData, token) => {
    setUser(userData);

    sessionStorage.setItem(
      "leadFinderUser",
      JSON.stringify(userData)
    );

    sessionStorage.setItem("leadFinderToken", token);
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem("leadFinderUser");
    sessionStorage.removeItem("leadFinderToken");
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
