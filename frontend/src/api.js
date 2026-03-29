import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

export const extractEntities = async (message) => {
  const response = await axios.post(`${API_BASE_URL}/extract`, { message });
  return response.data;
};

export const clarifyEntities = async (previousData, userMessage, conversationHistory) => {
  const response = await axios.post(`${API_BASE_URL}/clarify`, {
    previous_data: previousData,
    user_message: userMessage,
    conversation_history: conversationHistory
  });
  return response.data;
};

export const confirmData = async (extractedData) => {
  const response = await axios.post(`${API_BASE_URL}/confirm`, {
    extracted_data: extractedData
  });
  return response.data;
};

export const generatePDF = async (extractedData) => {
  const response = await axios.post(`${API_BASE_URL}/generate-pdf`, {
    extracted_data: extractedData
  });
  return response.data;
};

export const downloadPDF = (pdfId) => {
  return `${API_BASE_URL}/pdf/${pdfId}`;
};


