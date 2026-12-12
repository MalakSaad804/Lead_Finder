
import axios from "axios";

// Separate Local and Production Backend URLs
const API_URL = import.meta.env.DEV
  ? "http://localhost:5000/api"
  : import.meta.env.VITE_API_URL ||
    "https://lead-finder-backend-cjh9.onrender.com/api";

const backendApi = axios.create({
  baseURL: API_URL,

  timeout: 60000,

  headers: {
    "Content-Type": "application/json",
  },
});

// Authentication Token Interceptor
backendApi.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem(
      "leadFinderToken"
    );

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },

  (error) => Promise.reject(error)
);

export default backendApi;
