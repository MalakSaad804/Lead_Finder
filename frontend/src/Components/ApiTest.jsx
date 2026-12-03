import { useEffect, useState } from "react";
import api from "../api/axios";

function ApiTest() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const getUsers = async () => {
      try {
        const response = await api.get("/users");
        setUsers(response.data);
      } catch (error) {
        console.log("API Error:", error.message);
      }
    };

    getUsers();
  }, []);

  return (
    <div>
      <h2>API Users</h2>

      {users.map((user) => (
        <p key={user.id}>{user.name}</p>
      ))}
    </div>
  );
}

export default ApiTest;