import axios from "axios";

const backendApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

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