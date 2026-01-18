import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { extractEntities, clarifyEntities } from './mistral';
import { generateVakalatnamaPDF, savePDF, getPDFPath } from './pdfGenerator';
import { ExtractedData, ClarifyRequest } from './types';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';

// Load .env file from backend directory
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory storage for PDFs (in production, use a database)
const pdfStorage: Map<string, Buffer> = new Map();

// Validation helper
function validateRequiredFields(data: ExtractedData): { valid: boolean; missing: string[] } {
  const requiredFields: (keyof ExtractedData)[] = [
    'client_name',
    'advocate_name',
    'court_name',
    'case_number',
    'opponent_name',
    'case_year'
  ];

  const missing = requiredFields.filter(field => {
    const value = data[field];
    return !value || value.toString().trim() === '';
  });

  return {
    valid: missing.length === 0,
    missing
  };
}

// API Routes

// POST /api/extract - Initial entity extraction
app.post('/api/extract', async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    const result = await extractEntities(message);
    res.json(result);
  } catch (error: any) {
    console.error('Extract error:', error);
    res.status(500).json({ 
      error: 'Failed to extract entities',
      message: error.message 
    });
  }
});

// POST /api/clarify - Follow-up clarification
app.post('/api/clarify', async (req, res) => {
  try {
    const { previous_data, user_message, conversation_history } = req.body;

    if (!previous_data || !user_message) {
      return res.status(400).json({ 
        error: 'previous_data and user_message are required' 
      });
    }

    const clarifyRequest: ClarifyRequest = {
      previous_data,
      user_message,
      conversation_history
    };

    const result = await clarifyEntities(clarifyRequest);
    res.json(result);
  } catch (error: any) {
    console.error('Clarify error:', error);
    res.status(500).json({ 
      error: 'Failed to clarify entities',
      message: error.message 
    });
  }
});

// POST /api/confirm - Confirm final data
app.post('/api/confirm', async (req, res) => {
  try {
    const { extracted_data } = req.body;

    if (!extracted_data) {
      return res.status(400).json({ error: 'extracted_data is required' });
    }

    const validation = validateRequiredFields(extracted_data);
    
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Missing required fields',
        missing_fields: validation.missing
      });
    }

    res.json({
      success: true,
      message: 'Data confirmed successfully',
      data: extracted_data
    });
  } catch (error: any) {
    console.error('Confirm error:', error);
    res.status(500).json({ 
      error: 'Failed to confirm data',
      message: error.message 
    });
  }
});

// POST /api/generate-pdf - Generate PDF
app.post('/api/generate-pdf', async (req, res) => {
  try {
    const { extracted_data } = req.body;

    if (!extracted_data) {
      return res.status(400).json({ error: 'extracted_data is required' });
    }

    const validation = validateRequiredFields(extracted_data);
    
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Missing required fields',
        missing_fields: validation.missing
      });
    }

    const pdfBuffer = await generateVakalatnamaPDF(extracted_data);
    const pdfId = uuidv4();
    pdfStorage.set(pdfId, pdfBuffer);

    res.json({
      success: true,
      pdf_id: pdfId,
      message: 'PDF generated successfully'
    });
  } catch (error: any) {
    console.error('PDF generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate PDF',
      message: error.message 
    });
  }
});

// GET /api/pdf/:id - Download PDF
app.get('/api/pdf/:id', (req, res) => {
  try {
    const { id } = req.params;
    const pdfBuffer = pdfStorage.get(id);

    if (!pdfBuffer) {
      return res.status(404).json({ error: 'PDF not found' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="vakalatnama-${id}.pdf"`);
    res.send(pdfBuffer);
  } catch (error: any) {
    console.error('PDF download error:', error);
    res.status(500).json({ 
      error: 'Failed to download PDF',
      message: error.message 
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

