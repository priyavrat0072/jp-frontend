import axios from "axios";

const api = axios.create({
    baseURL : import.meta.env.VITE_API_URL || "http://localhost:8000/api",
    withCredentials : true
});

api.interceptors.request.use((config)=>{
    const token = localStorage.getItem("token")
    if(token && config.headers){
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
},
(error) => Promise.reject(error)
)

api.interceptors.response.use(
    (response) => response,
    (error)=>{
    const requestUrl = error.config?.url || "";
    const isCredentialCheck =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/update-password");

    if (error.response?.status === 401 && !isCredentialCheck) {
      localStorage.removeItem("token");
    }
        return Promise.reject(error)
    }
)
export default api