import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';
import { ExtractedData, ExtractionResponse, ClarifyRequest, FieldConfidence } from './types';

// Ensure .env is loaded before reading env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const MISTRAL_API_URL = process.env.MISTRAL_API_URL || 'https://api.mistral.ai/v1/chat/completions';
const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY;

const SYSTEM_PROMPT = `You are a legal case information extraction assistant. Extract structured information from user input about legal cases and Power of Attorney documents.

You must extract the following fields:
- client_name, client_age, client_occupation, client_address
- advocate_name, advocate_registration_number, advocate_contact
- court_name, case_number, case_year, jurisdiction
- opponent_name, opponent_address, opponent_occupation
- case_type (civil/criminal/appeal), agreed_fee
- case_description

Required fields: client_name, advocate_name, court_name, case_number, opponent_name, case_year

CRITICAL: You MUST always generate clarifying_questions for ANY missing required fields. Ask natural, conversational questions to gather the missing information.

Always respond with valid JSON in this exact format:
{
  "extracted_data": { ... },
  "missing_fields": ["field1", "field2"],
  "confidence_scores": [{"field": "client_name", "confidence": 0.95, "value": "..."}],
  "clarifying_questions": ["Question 1", "Question 2"],
  "message": "Human-readable response"
}`;

export async function extractEntities(userMessage: string): Promise<ExtractionResponse> {
  if (!MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY is not configured');
  }

  try {
    const response = await axios.post(
      MISTRAL_API_URL,
      {
        model: 'mistral-tiny',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage }
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' }
      },
      {
        headers: {
          'Authorization': `Bearer ${MISTRAL_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const content = response.data.choices[0].message.content;
    
    // Try to parse JSON (Mistral may return JSON even without response_format)
    let parsed;
    try {
      parsed = typeof content === 'string' ? JSON.parse(content) : content;
    } catch (parseError) {
      // If parsing fails, try to extract JSON from text
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Failed to parse JSON response from Mistral API');
      }
    }

    // Validate and normalize the response
    return normalizeExtractionResponse(parsed);
  } catch (error: any) {
    console.error('Mistral API error:', error.response?.data || error.message);
    throw new Error(`Failed to extract entities: ${error.message}`);
  }
}

export async function clarifyEntities(request: ClarifyRequest): Promise<ExtractionResponse> {
  if (!MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY is not configured');
  }

  const clarifyPrompt = `Previous extracted data: ${JSON.stringify(request.previous_data)}

User's new message: ${request.user_message}

Analyze the new message and:
1. Extract any new information and merge with previous data
2. Update confidence scores
3. Identify ALL remaining missing required fields
4. Generate 2-3 natural, conversational clarifying questions for the most important missing fields
5. Make questions specific and easy to answer

IMPORTANT: If there are ANY missing required fields, you MUST generate clarifying_questions. Do not skip this step.

Respond with JSON in the same format as before.`;

  try {
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...(request.conversation_history || []),
      { role: 'user', content: clarifyPrompt }
    ];

    const response = await axios.post(
      MISTRAL_API_URL,
      {
        model: 'mistral-tiny',
        messages,
        temperature: 0.3,
        response_format: { type: 'json_object' }
      },
      {
        headers: {
          'Authorization': `Bearer ${MISTRAL_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const content = response.data.choices[0].message.content;
    
    // Try to parse JSON (Mistral may return JSON even without response_format)
    let parsed;
    try {
      parsed = typeof content === 'string' ? JSON.parse(content) : content;
    } catch (parseError) {
      // If parsing fails, try to extract JSON from text
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Failed to parse JSON response from Mistral API');
      }
    }

    // Merge with previous data
    const merged = {
      ...request.previous_data,
      ...parsed.extracted_data
    };

    const result = normalizeExtractionResponse({
      ...parsed,
      extracted_data: merged
    });

    return result;
  } catch (error: any) {
    console.error('Mistral API error:', error.response?.data || error.message);
    throw new Error(`Failed to clarify entities: ${error.message}`);
  }
}

function normalizeExtractionResponse(data: any): ExtractionResponse {
  const requiredFields = ['client_name', 'advocate_name', 'court_name', 'case_number', 'opponent_name', 'case_year'];
  
  const extracted_data: ExtractedData = {
    client_name: data.extracted_data?.client_name || '',
    client_age: data.extracted_data?.client_age || '',
    client_occupation: data.extracted_data?.client_occupation || '',
    client_address: data.extracted_data?.client_address || '',
    advocate_name: data.extracted_data?.advocate_name || '',
    advocate_registration_number: data.extracted_data?.advocate_registration_number || '',
    advocate_contact: data.extracted_data?.advocate_contact || '',
    court_name: data.extracted_data?.court_name || '',
    case_number: data.extracted_data?.case_number || '',
    case_year: data.extracted_data?.case_year || '',
    jurisdiction: data.extracted_data?.jurisdiction || '',
    opponent_name: data.extracted_data?.opponent_name || '',
    opponent_address: data.extracted_data?.opponent_address || '',
    opponent_occupation: data.extracted_data?.opponent_occupation || '',
    case_type: data.extracted_data?.case_type || undefined,
    agreed_fee: data.extracted_data?.agreed_fee || '',
    case_description: data.extracted_data?.case_description || ''
  };

  // Calculate missing fields
  const missing_fields = requiredFields.filter(field => {
    const value = extracted_data[field as keyof ExtractedData];
    return !value || value.toString().trim() === '';
  });

  // Normalize confidence scores
  const confidence_scores: FieldConfidence[] = (data.confidence_scores || []).map((item: any) => ({
    field: item.field || '',
    confidence: typeof item.confidence === 'number' ? item.confidence : 0.5,
    value: item.value || ''
  }));

  // Ensure clarifying questions is an array
  let clarifying_questions = Array.isArray(data.clarifying_questions) 
    ? data.clarifying_questions 
    : (data.clarifying_questions ? [data.clarifying_questions] : []);

  // If no questions provided but there are missing fields, generate them automatically
  if (clarifying_questions.length === 0 && missing_fields.length > 0) {
    clarifying_questions = generateQuestionsForMissingFields(missing_fields, extracted_data);
  }

  return {
    extracted_data,
    missing_fields,
    confidence_scores,
    clarifying_questions,
    message: data.message || 'Information extracted successfully.'
  };
}

function generateQuestionsForMissingFields(missingFields: string[], currentData: ExtractedData): string[] {
  const fieldQuestions: Record<string, string> = {
    client_name: "What is your full name?",
    client_age: "What is your age?",
    client_address: "What is your complete address?",
    advocate_name: "What is your advocate's or lawyer's name?",
    advocate_registration_number: "Do you have your advocate's Bar Council registration number?",
    advocate_contact: "What is your advocate's contact information (phone or email)?",
    court_name: "Which court is handling your case?",
    case_number: "What is your case number?",
    case_year: "What year was the case filed?",
    opponent_name: "Who is the opposing party (defendant/respondent) in this case?",
    opponent_address: "What is the opposing party's address?",
    jurisdiction: "What is the jurisdiction of the court?",
    case_type: "What type of case is this? (civil/criminal/appeal)",
    agreed_fee: "What is the agreed fee amount for this case?",
    case_description: "Can you briefly describe the nature of your case?"
  };

  const questions: string[] = [];
  const priorityOrder = ['client_name', 'advocate_name', 'court_name', 'case_number', 'opponent_name', 'case_year'];
  
  // First, ask about required fields in priority order
  for (const field of priorityOrder) {
    if (missingFields.includes(field) && questions.length < 3) {
      questions.push(fieldQuestions[field] || `What is the ${field.replace(/_/g, ' ')}?`);
    }
  }
  
  // Then ask about other missing fields if we have space
  for (const field of missingFields) {
    if (!priorityOrder.includes(field) && questions.length < 3 && fieldQuestions[field]) {
      questions.push(fieldQuestions[field]);
    }
  }

  return questions.length > 0 ? questions : ["Please provide the missing information."];
}

