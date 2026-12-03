
import React, {
  createContext,
  useContext,
  useState,
} from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("leadFinderUser");

    if (!savedUser) return null;

    try {
      const parsedUser = JSON.parse(savedUser);

      // Old saved users will automatically get the user role
      return {
        ...parsedUser,
        role: parsedUser.role || "user",
      };
    } catch (error) {
      localStorage.removeItem("leadFinderUser");
      return null;
    }
  });

  // Login
  const login = (name, role = "user") => {
    const userData = {
      name: name,
      email: "user@example.com",
      role: role,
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
