# Vakalatnama Generator

A full-stack web application for automated Vakalatnama (Power of Attorney) form generation using Mistral 7B API.

## Features

- **Conversational UI**: Chat-like interface for natural interaction
- **AI-Powered Extraction**: Uses Mistral 7B API to extract legal case information
- **Smart Validation**: Identifies missing required fields and asks clarifying questions
- **PDF Generation**: Automatically generates professional, court-ready Vakalatnama documents
- **Real-time Updates**: See extracted data in real-time with confidence indicators

## Technology Stack

- **Frontend**: React with Tailwind CSS
- **Backend**: Node.js/Express with TypeScript
- **LLM**: Mistral 7B API
- **PDF**: PDFKit

## Setup Instructions

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Mistral API key

### Installation

1. **Install dependencies for both frontend and backend:**

```bash
npm run install:all
```

Or manually:

```bash
cd backend && npm install
cd ../frontend && npm install
```

2. **Configure environment variables:**

Create a `.env` file in the `backend` directory:

```env
PORT=3001
MISTRAL_API_KEY=your_mistral_api_key_here
MISTRAL_API_URL=https://api.mistral.ai/v1/chat/completions
NODE_ENV=development
```

3. **Start the development servers:**

```bash
npm run dev
```

This will start both backend (port 3001) and frontend (port 3000) servers concurrently.

Or start them separately:

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```

## Usage

1. Open your browser to `http://localhost:3000`
2. Start by describing your legal case in natural language
3. The AI will extract information and ask clarifying questions
4. Continue the conversation until all required fields are filled
5. Review the data summary panel
6. Click "Confirm & Generate PDF" when ready
7. Download your generated Vakalatnama PDF

### Example Conversation

**User:** "My name is Rajesh Sharma, I'm 45, a businessman. My case is at District Court Bangalore, case 456 of 2024. My lawyer is Vikram Singh."

**Bot:** "Thank you! I've extracted the following information:
- Client: Rajesh Sharma (Age: 45, Occupation: Businessman)
- Advocate: Vikram Singh
- Court: District Court, Bangalore
- Case: 456 of 2024

I need a few more details:
1. What is your complete address?
2. Who is the opposing party (defendant/respondent) in this case?"

## API Endpoints

### POST /api/extract
Initial entity extraction from user text.

**Request:**
```json
{
  "message": "User's case description"
}
```

**Response:**
```json
{
  "extracted_data": { ... },
  "missing_fields": ["field1", "field2"],
  "confidence_scores": [ ... ],
  "clarifying_questions": [ ... ],
  "message": "Human-readable response"
}
```

### POST /api/clarify
Send follow-up user response, get updated data + questions.

**Request:**
```json
{
  "previous_data": { ... },
  "user_message": "User's response",
  "conversation_history": [ ... ]
}
```

### POST /api/confirm
Confirm final data before PDF generation.

### POST /api/generate-pdf
Generate PDF from confirmed data.

**Response:**
```json
{
  "success": true,
  "pdf_id": "uuid",
  "message": "PDF generated successfully"
}
```

### GET /api/pdf/:id
Download generated PDF.

## Project Structure

```
vakalatnama-generator/
├── backend/
│   ├── src/
│   │   ├── index.ts          # Express server
│   │   ├── mistral.ts        # Mistral API integration
│   │   ├── pdfGenerator.ts   # PDF generation logic
│   │   └── types.ts          # TypeScript types
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.js            # Main app component
│   │   ├── api.js            # API client
│   │   └── components/       # React components
│   ├── package.json
│   └── tailwind.config.js
└── README.md
```

## Required Fields

The following fields are required for PDF generation:

- `client_name` - Name of the client
- `advocate_name` - Name of the advocate
- `court_name` - Name of the court
- `case_number` - Case number
- `opponent_name` - Name of the opposing party
- `case_year` - Year of the case

## Optional Fields

- Client age, occupation, address
- Advocate registration number, contact
- Jurisdiction
- Opponent address, occupation
- Case type (civil/criminal/appeal)
- Agreed fee
- Case description

## Error Handling

The application includes comprehensive error handling:

- API failures are caught and displayed to users
- Validation errors prevent PDF generation with missing data
- User-friendly error messages guide users to correct issues
- Manual data correction is possible through the chat interface

## Production Build

To build for production:

```bash
npm run build
```

This will create optimized builds in:
- `backend/dist/` - Compiled TypeScript
- `frontend/build/` - Optimized React app

## License

MIT

