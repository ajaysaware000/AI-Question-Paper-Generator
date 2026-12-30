
import axios from "axios";

const API = axios.create({
  baseURL: "https://ai-question-paper-generator-azy0.onrender.com",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 180000,
});


// ==========================================
// ATTACH AUTHENTICATION TOKEN TO API REQUESTS
// ==========================================

API.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem("access_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);


// ==========================================
// USER REGISTRATION
// ==========================================

export const registerUser = async (data) => {
  try {
    const response = await API.post("/auth/register", data);
    return response.data;
  } catch (error) {
    console.error(
      "Registration Error:",
      error.response?.data || error.message
    );
    throw error;
  }
};


// ==========================================
// USER LOGIN
// ==========================================

export const loginUser = async (data) => {
  try {
    const response = await API.post("/auth/login", data);

    // Store JWT token for subsequent API requests
    sessionStorage.setItem(
      "access_token",
      response.data.access_token
    );

    // Store basic user information
    sessionStorage.setItem(
      "user",
      JSON.stringify(response.data.user)
    );

    return response.data;

  } catch (error) {
    console.error(
      "Login Error:",
      error.response?.data || error.message
    );
    throw error;
  }
};


// ==========================================
// USER LOGOUT
// ==========================================

export const logoutUser = () => {
  sessionStorage.removeItem("access_token");
  sessionStorage.removeItem("user");
};


// ==========================================
// GET CURRENT USER
// ==========================================

export const getCurrentUser = () => {
  const user = sessionStorage.getItem("user");

  return user ? JSON.parse(user) : null;
};


// ==========================================
// CHECK LOGIN STATUS
// ==========================================

export const isAuthenticated = () => {
  return Boolean(sessionStorage.getItem("access_token"));
};


// ==========================================
// GENERATE QUESTION PAPER
// ==========================================

export const generateQuestionPaper = async (data) => {
  try {
    console.log("Sending request:", data);

    const response = await API.post("/generate-paper", data);

    console.log("Question paper response:", response.data);

    return response;

  } catch (error) {
    console.error(
      "Question Paper Generation Error:",
      error.response?.data || error.message
    );

    throw error;
  }
};


// ==========================================
// GET ALL GENERATED QUESTION PAPERS
// ==========================================

export const getQuestionPapers = async () => {
  try {
    const response = await API.get("/question-papers");
    return response.data;

  } catch (error) {
    console.error(
      "Fetch History Error:",
      error.response?.data || error.message
    );

    throw error;
  }
};


export default API;
