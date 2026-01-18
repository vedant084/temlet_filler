import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';
import { ExtractedData, ExtractionResponse, ClarifyRequest, FieldConfidence } from './types';

// Ensure .env is loaded before reading env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const MISTRAL_API_URL = process.env.MISTRAL_API_URL || 'https://api.mistral.ai/v1/chat/completions';
const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY;

const SYSTEM_PROMPT = `You are an expert legal document information extraction assistant. Your task is to carefully read user input and extract ALL available information about their legal case and Power of Attorney document.

EXTRACTION RULES:
1. Read the ENTIRE user message carefully - do not skip any details
2. Extract information even if it's mentioned casually or in different formats
3. Look for synonyms and variations (e.g., "lawyer" = advocate, "case no" = case_number)
4. Extract partial information if full details aren't available
5. Be thorough - extract EVERY piece of information you can find

FIELDS TO EXTRACT:

CLIENT INFORMATION:
- client_name: Full name of the client (look for "My name is", "I am", "name", etc.)
- client_age: Age in years (look for "I'm 45", "age 45", "45 years old", etc.)
- client_occupation: Job or profession (look for "businessman", "engineer", "teacher", etc.)
- client_address: Complete address (look for street, city, state, etc.)

ADVOCATE INFORMATION:
- advocate_name: Lawyer's name (look for "lawyer", "advocate", "attorney", "counsel")
- advocate_registration_number: Bar Council registration number (look for "registration", "bar council", "reg no")
- advocate_contact: Phone or email (look for phone numbers, email addresses)

COURT INFORMATION:
- court_name: Name of the court (look for "District Court", "High Court", "Supreme Court", etc.)
- case_number: Case number (look for "case 456", "case no 456", "case number 456", etc.)
- case_year: Year the case was filed (look for "2024", "of 2024", "case 456/2024")
- jurisdiction: Court jurisdiction if mentioned

OPPONENT INFORMATION:
- opponent_name: Name of opposing party (look for "defendant", "respondent", "opponent", "against")
- opponent_address: Opponent's address if mentioned
- opponent_occupation: Opponent's occupation if mentioned

CASE DETAILS:
- case_type: Type of case - must be one of: "civil", "criminal", or "appeal"
- agreed_fee: Fee amount (look for "fee", "₹", "rupees", "amount")
- case_description: Brief description of the case

REQUIRED FIELDS: client_name, advocate_name, court_name, case_number, opponent_name, case_year

EXAMPLES OF EXTRACTION:
- "My name is Rajesh Sharma" → client_name: "Rajesh Sharma"
- "I'm 45" → client_age: "45"
- "case 456 of 2024" → case_number: "456", case_year: "2024"
- "District Court Bangalore" → court_name: "District Court Bangalore"
- "lawyer Vikram Singh" → advocate_name: "Vikram Singh"
- "defendant is Priya Sharma" → opponent_name: "Priya Sharma"

CRITICAL: Extract EVERY detail you can find. Do not leave any information unextracted. If information is present in the text, you MUST extract it.

Always respond with valid JSON in this exact format:
{
  "extracted_data": {
    "client_name": "...",
    "client_age": "...",
    "advocate_name": "...",
    "court_name": "...",
    "case_number": "...",
    "case_year": "...",
    "opponent_name": "...",
    ... (include ALL fields you extract, even if empty)
  },
  "missing_fields": ["field1", "field2"],
  "confidence_scores": [{"field": "client_name", "confidence": 0.95, "value": "Rajesh Sharma"}],
  "clarifying_questions": ["Question 1", "Question 2"],
  "message": "Human-readable response summarizing what was extracted"
}`;

export async function extractEntities(userMessage: string): Promise<ExtractionResponse> {
  if (!MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY is not configured');
  }

  try {
    const response = await axios.post(
      MISTRAL_API_URL,
      {
        model: 'mistral-small',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `Carefully extract ALL information from this message:\n\n${userMessage}\n\nRemember: Extract EVERY detail you can find. Be thorough and do not miss any information.` }
        ],
        temperature: 0.1,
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
    const normalized = normalizeExtractionResponse(parsed);
    
    // Post-process: Try to extract missing information using pattern matching
    const enhanced = enhanceExtractionWithPatterns(normalized, userMessage);
    
    return enhanced;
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
        model: 'mistral-small',
        messages,
        temperature: 0.1,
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

    // Post-process: Try to extract missing information using pattern matching
    const enhanced = enhanceExtractionWithPatterns(result, request.user_message);

    return enhanced;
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

function enhanceExtractionWithPatterns(response: ExtractionResponse, originalText: string): ExtractionResponse {
  const text = originalText.toLowerCase();
  const extracted = { ...response.extracted_data };
  let updated = false;

  // Extract case number patterns: "case 456", "case no 456", "case number 456", "456/2024"
  if (!extracted.case_number) {
    const casePatterns = [
      /case\s+(?:no|number)?\s*:?\s*(\d+)/i,
      /case\s+(\d+)/i,
      /(\d+)\s+of\s+\d{4}/i,
      /(\d+)\/\d{4}/i
    ];
    for (const pattern of casePatterns) {
      const match = originalText.match(pattern);
      if (match) {
        extracted.case_number = match[1];
        updated = true;
        break;
      }
    }
  }

  // Extract case year patterns: "2024", "of 2024", "case 456/2024"
  if (!extracted.case_year) {
    const yearPatterns = [
      /(\d{4})/,
      /of\s+(\d{4})/i,
      /\/(\d{4})/,
      /case\s+\d+\s+of\s+(\d{4})/i
    ];
    for (const pattern of yearPatterns) {
      const match = originalText.match(pattern);
      if (match && parseInt(match[1]) >= 2000 && parseInt(match[1]) <= 2100) {
        extracted.case_year = match[1];
        updated = true;
        break;
      }
    }
  }

  // Extract age patterns: "I'm 45", "age 45", "45 years", "45 years old"
  if (!extracted.client_age) {
    const agePatterns = [
      /(?:i'?m|i am|age|aged)\s+(\d+)/i,
      /(\d+)\s+years?\s+(?:old)?/i
    ];
    for (const pattern of agePatterns) {
      const match = originalText.match(pattern);
      if (match && parseInt(match[1]) >= 18 && parseInt(match[1]) <= 120) {
        extracted.client_age = match[1];
        updated = true;
        break;
      }
    }
  }

  // Extract names after common phrases
  if (!extracted.client_name) {
    const namePatterns = [
      /(?:my name is|i am|i'm|name is|i'm called)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /(?:client|plaintiff|appellant):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i
    ];
    for (const pattern of namePatterns) {
      const match = originalText.match(pattern);
      if (match && match[1].split(' ').length >= 2) {
        extracted.client_name = match[1].trim();
        updated = true;
        break;
      }
    }
  }

  if (!extracted.advocate_name) {
    const advocatePatterns = [
      /(?:lawyer|advocate|attorney|counsel|my lawyer|my advocate)\s+(?:is|name is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /(?:advocate|lawyer):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i
    ];
    for (const pattern of advocatePatterns) {
      const match = originalText.match(pattern);
      if (match && match[1].split(' ').length >= 2) {
        extracted.advocate_name = match[1].trim();
        updated = true;
        break;
      }
    }
  }

  if (!extracted.opponent_name) {
    const opponentPatterns = [
      /(?:defendant|respondent|opponent|opposing party|against)\s+(?:is|name is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /(?:defendant|respondent):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i
    ];
    for (const pattern of opponentPatterns) {
      const match = originalText.match(pattern);
      if (match && match[1].split(' ').length >= 2) {
        extracted.opponent_name = match[1].trim();
        updated = true;
        break;
      }
    }
  }

  // Extract court name patterns
  if (!extracted.court_name) {
    const courtPatterns = [
      /(?:court of|in the court of|at|court)\s+([A-Z][^,\.]+(?:Court|court)[^,\.]*)/i,
      /([A-Z][^,\.]*(?:District|High|Supreme|Session|Magistrate)\s+Court[^,\.]*)/i
    ];
    for (const pattern of courtPatterns) {
      const match = originalText.match(pattern);
      if (match && match[1].includes('Court')) {
        extracted.court_name = match[1].trim();
        updated = true;
        break;
      }
    }
  }

  // Extract fee patterns: "₹5000", "5000 rupees", "fee is 5000"
  if (!extracted.agreed_fee) {
    const feePatterns = [
      /(?:fee|amount|rupees?|₹|rs\.?)\s*(?:is|of)?\s*:?\s*(\d+(?:,\d+)*(?:\.\d+)?)/i,
      /(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:rupees?|₹|rs\.?)/i
    ];
    for (const pattern of feePatterns) {
      const match = originalText.match(pattern);
      if (match) {
        extracted.agreed_fee = match[1].replace(/,/g, '');
        updated = true;
        break;
      }
    }
  }

  // Extract case type
  if (!extracted.case_type) {
    if (/\b(civil)\b/i.test(originalText)) {
      extracted.case_type = 'civil';
      updated = true;
    } else if (/\b(criminal)\b/i.test(originalText)) {
      extracted.case_type = 'criminal';
      updated = true;
    } else if (/\b(appeal)\b/i.test(originalText)) {
      extracted.case_type = 'appeal';
      updated = true;
    }
  }

  // Recalculate missing fields if we updated anything
  if (updated) {
    const requiredFields = ['client_name', 'advocate_name', 'court_name', 'case_number', 'opponent_name', 'case_year'];
    const missing_fields = requiredFields.filter(field => {
      const value = extracted[field as keyof ExtractedData];
      return !value || value.toString().trim() === '';
    });

    return {
      ...response,
      extracted_data: extracted,
      missing_fields
    };
  }

  return response;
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

