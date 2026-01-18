export interface ExtractedData {
  client_name?: string;
  client_age?: string;
  client_occupation?: string;
  client_address?: string;
  advocate_name?: string;
  advocate_registration_number?: string;
  advocate_contact?: string;
  court_name?: string;
  case_number?: string;
  case_year?: string;
  jurisdiction?: string;
  opponent_name?: string;
  opponent_address?: string;
  opponent_occupation?: string;
  case_type?: 'civil' | 'criminal' | 'appeal';
  agreed_fee?: string;
  case_description?: string;
}

export interface FieldConfidence {
  field: string;
  confidence: number;
  value: any;
}

export interface ExtractionResponse {
  extracted_data: ExtractedData;
  missing_fields: string[];
  confidence_scores: FieldConfidence[];
  clarifying_questions: string[];
  message: string;
}

export interface ClarifyRequest {
  previous_data: ExtractedData;
  user_message: string;
  conversation_history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface ConfirmRequest {
  extracted_data: ExtractedData;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

