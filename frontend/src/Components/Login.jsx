
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

function Login() {
  const [name, setName] = useState("");
  const { login, user } = useAuth();

  if (user) {
    return null;
  }

  return (
    <div className="p-5">
      <h2 className="text-xl font-bold mb-3">
        Login to Lead Finder
      </h2>

      <input
        type="text"
        placeholder="Enter your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="border p-2 rounded mr-2"
      />

      <button
        onClick={() => {
          if (name.trim()) {
            login(name);
            setName("");
          }
        }}
        className="bg-blue-600 text-white px-4 py-2 rounded"
      >
        Login
      </button>
    </div>
  );
}

export default Login;
