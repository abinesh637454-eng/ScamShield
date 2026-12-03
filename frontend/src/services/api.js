import axios from "axios";

// Use Vite env variable when available, otherwise fall back to local backend URL
const API_BASE_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000/api";

// Reusable Axios instance for all ScamShield API calls
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the saved JWT token to outgoing requests when the user is logged in
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
