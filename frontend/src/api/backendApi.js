
import axios from "axios";

const backendApi = axios.create({
  baseURL: "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach session JWT token to every request
backendApi.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem("leadFinderToken");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default backendApi;
