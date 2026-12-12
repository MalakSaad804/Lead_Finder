
import React, {
  createContext,
  useContext,
  useState,
} from "react";

const AuthContext = createContext(null);

// Clear Authentication Storage
const clearAuthStorage = () => {
  sessionStorage.removeItem("leadFinderUser");
  sessionStorage.removeItem("leadFinderToken");

  localStorage.removeItem("leadFinderUser");
  localStorage.removeItem("leadFinderToken");
};

export function AuthProvider({ children }) {

  // Restore Authentication Session
  const [user, setUser] = useState(() => {
    const savedUser = sessionStorage.getItem(
      "leadFinderUser"
    );

    const savedToken = sessionStorage.getItem(
      "leadFinderToken"
    );

    // Both User and Token Are Required
    if (!savedUser || !savedToken) {
      clearAuthStorage();
      return null;
    }

    try {
      const parsedUser = JSON.parse(savedUser);

      if (
        !parsedUser ||
        typeof parsedUser !== "object" ||
        !["admin", "user"].includes(parsedUser.role)
      ) {
        clearAuthStorage();
        return null;
      }

      return parsedUser;

    } catch {
      clearAuthStorage();
      return null;
    }
  });

  // Login User
  const login = (userData, token) => {
    if (
      !userData ||
      typeof userData !== "object" ||
      typeof token !== "string" ||
      !token.trim() ||
      !["admin", "user"].includes(userData.role)
    ) {
      throw new Error("Invalid authentication data.");
    }

    // Remove Previous Authentication
    clearAuthStorage();

    // Save New Authentication Session
    sessionStorage.setItem(
      "leadFinderUser",
      JSON.stringify(userData)
    );

    sessionStorage.setItem(
      "leadFinderToken",
      token
    );

    // Update React Authentication State
    setUser(userData);
  };

  // Logout User
  const logout = () => {
    clearAuthStorage();

    setUser(null);
  };

  // Authentication Status
  const isAuthenticated = Boolean(
    user &&
    sessionStorage.getItem("leadFinderToken")
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Custom Authentication Hook
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
