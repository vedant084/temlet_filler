import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import PDFKit from 'pdfkit';
import { ExtractedData } from './types';
import fs from 'fs';
import path from 'path';

const PDF_STORAGE_DIR = path.join(__dirname, '../pdfs');
const TEMPLATE_PATH = path.join(__dirname, '../../vakalatnama.pdf');

// Ensure PDF storage directory exists
if (!fs.existsSync(PDF_STORAGE_DIR)) {
  fs.mkdirSync(PDF_STORAGE_DIR, { recursive: true });
}

/**
 * Fill the existing Vakalatnama PDF template with extracted data
 * Falls back to PDFKit generation if template doesn't exist
 */
export async function generateVakalatnamaPDF(data: ExtractedData): Promise<Buffer> {
  // Try to use the template PDF if it exists
  if (fs.existsSync(TEMPLATE_PATH)) {
    try {
      return await fillTemplatePDF(data);
    } catch (error) {
      console.warn('Failed to fill template PDF, falling back to PDFKit generation:', error);
      return generateWithPDFKit(data);
    }
  } else {
    console.warn('Template PDF not found, using PDFKit generation');
    return generateWithPDFKit(data);
  }
}

/**
 * Fill the existing PDF template using pdf-lib
 */
async function fillTemplatePDF(data: ExtractedData): Promise<Buffer> {
  const templateBytes = fs.readFileSync(TEMPLATE_PATH);
  const pdfDoc = await PDFDocument.load(templateBytes);
  
  const pages = pdfDoc.getPages();
  const firstPage = pages[0];
  const { width, height } = firstPage.getSize();
  
  // Get fonts
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  // Calculate positions (PDF coordinates: bottom-left is origin)
  // Adjust these coordinates based on your actual template layout
  const fontSize = 10;
  const lineHeight = 12;
  let yPosition = height - 100; // Start from top
  
  // Court Name (adjust x, y based on template)
  if (data.court_name) {
    firstPage.drawText(data.court_name, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Case Number and Year
  if (data.case_number && data.case_year) {
    const caseText = `${data.case_number} of ${data.case_year}`;
    firstPage.drawText(caseText, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight * 2;
  
  // Client Name
  if (data.client_name) {
    firstPage.drawText(data.client_name, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Client Age
  if (data.client_age) {
    firstPage.drawText(`Age: ${data.client_age}`, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Client Occupation
  if (data.client_occupation) {
    firstPage.drawText(`Occupation: ${data.client_occupation}`, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Client Address (may need multiple lines)
  if (data.client_address) {
    const addressLines = wrapText(data.client_address, 60);
    addressLines.forEach((line) => {
      firstPage.drawText(line, {
        x: 150,
        y: yPosition,
        size: fontSize,
        font: helveticaFont,
      });
      yPosition -= lineHeight;
    });
  }
  
  yPosition -= lineHeight;
  
  // Opponent Name
  if (data.opponent_name) {
    firstPage.drawText(data.opponent_name, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Opponent Address
  if (data.opponent_address) {
    const addressLines = wrapText(data.opponent_address, 60);
    addressLines.forEach((line) => {
      firstPage.drawText(line, {
        x: 150,
        y: yPosition,
        size: fontSize,
        font: helveticaFont,
      });
      yPosition -= lineHeight;
    });
  }
  
  yPosition -= lineHeight * 2;
  
  // Advocate Name
  if (data.advocate_name) {
    firstPage.drawText(data.advocate_name, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Advocate Registration Number
  if (data.advocate_registration_number) {
    firstPage.drawText(`Bar Council Reg. No: ${data.advocate_registration_number}`, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight;
  
  // Advocate Contact
  if (data.advocate_contact) {
    firstPage.drawText(`Contact: ${data.advocate_contact}`, {
      x: 150,
      y: yPosition,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  yPosition -= lineHeight * 2;
  
  // Case Description (if space allows)
  if (data.case_description && yPosition > 100) {
    const descLines = wrapText(data.case_description, 60);
    descLines.forEach((line) => {
      if (yPosition > 100) {
        firstPage.drawText(line, {
          x: 50,
          y: yPosition,
          size: fontSize - 1,
          font: helveticaFont,
        });
        yPosition -= lineHeight;
      }
    });
  }
  
  // Fee Agreement (near bottom)
  if (data.agreed_fee) {
    firstPage.drawText(`Agreed Fee: ₹${data.agreed_fee}`, {
      x: 150,
      y: 150,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  // Client Signature area (bottom left)
  if (data.client_name) {
    firstPage.drawText(data.client_name, {
      x: 50,
      y: 100,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  // Advocate Signature area (bottom right)
  if (data.advocate_name) {
    firstPage.drawText(data.advocate_name, {
      x: width - 200,
      y: 100,
      size: fontSize,
      font: helveticaFont,
    });
  }
  
  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

/**
 * Helper function to wrap text to fit within a width
 */
function wrapText(text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  
  words.forEach((word) => {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    // Simple estimation: ~6 pixels per character for fontSize 10
    if (testLine.length * 6 <= maxWidth || !currentLine) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  });
  
  if (currentLine) {
    lines.push(currentLine);
  }
  
  return lines;
}

/**
 * Fallback: Generate PDF using PDFKit (original implementation)
 */
function generateWithPDFKit(data: ExtractedData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFKit({
        size: 'A4',
        margins: { top: 50, bottom: 50, left: 50, right: 50 }
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });
      doc.on('error', reject);

      // Header
      doc.fontSize(16).font('Helvetica-Bold').text('VAKALATNAMA', { align: 'center' });
      doc.moveDown(0.5);

      // Court and Case Information
      doc.fontSize(12).font('Helvetica-Bold').text('IN THE COURT OF:', { continued: false });
      doc.font('Helvetica').text(data.court_name || '_________________', { indent: 20 });
      doc.moveDown(0.3);

      doc.font('Helvetica-Bold').text('CASE NO:', { continued: true });
      doc.font('Helvetica').text(` ${data.case_number || '_________________'}`, { continued: true });
      doc.font('Helvetica-Bold').text(' OF ', { continued: true });
      doc.font('Helvetica').text(`${data.case_year || '_________________'}`);
      
      if (data.jurisdiction) {
        doc.font('Helvetica-Bold').text('JURISDICTION:', { continued: true });
        doc.font('Helvetica').text(` ${data.jurisdiction}`);
      }
      doc.moveDown(0.5);

      // Parties Section
      doc.fontSize(12).font('Helvetica-Bold').text('BETWEEN:', { continued: false });
      doc.moveDown(0.2);
      
      doc.font('Helvetica-Bold').text('PLAINTIFF/APPELLANT:', { indent: 20 });
      doc.font('Helvetica').text(data.client_name || '_________________', { indent: 40 });
      if (data.client_age) {
        doc.font('Helvetica').text(`Age: ${data.client_age}`, { indent: 40 });
      }
      if (data.client_occupation) {
        doc.font('Helvetica').text(`Occupation: ${data.client_occupation}`, { indent: 40 });
      }
      if (data.client_address) {
        doc.font('Helvetica').text(`Address: ${data.client_address}`, { indent: 40 });
      }
      doc.moveDown(0.3);

      doc.font('Helvetica-Bold').text('DEFENDANT/RESPONDENT:', { indent: 20 });
      doc.font('Helvetica').text(data.opponent_name || '_________________', { indent: 40 });
      if (data.opponent_occupation) {
        doc.font('Helvetica').text(`Occupation: ${data.opponent_occupation}`, { indent: 40 });
      }
      if (data.opponent_address) {
        doc.font('Helvetica').text(`Address: ${data.opponent_address}`, { indent: 40 });
      }
      doc.moveDown(0.5);

      // Authorization Clause
      doc.fontSize(12).font('Helvetica-Bold').text('AUTHORIZATION', { continued: false });
      doc.moveDown(0.3);
      
      const authText = `I, ${data.client_name || '_________________'}, the ${data.case_type === 'appeal' ? 'Appellant' : data.case_type === 'criminal' ? 'Accused' : 'Plaintiff'} in the above case, do hereby appoint and retain ${data.advocate_name || '_________________'}${data.advocate_registration_number ? ` (Bar Council Registration No: ${data.advocate_registration_number})` : ''} as my Advocate/Attorney to act, appear, and plead for me in the above case and all matters connected therewith.`;

      doc.font('Helvetica').fontSize(11).text(authText, {
        align: 'justify',
        lineGap: 2
      });
      doc.moveDown(0.5);

      // Powers Granted
      doc.fontSize(12).font('Helvetica-Bold').text('POWERS GRANTED:', { continued: false });
      doc.moveDown(0.3);
      
      const powers = [
        'To act, appear, and plead on my behalf in the above case',
        'To sign, verify, and file all necessary documents, pleadings, and applications',
        'To compromise, settle, or withdraw the case with my consent',
        'To receive notices, summons, and other documents on my behalf',
        'To engage and instruct other advocates if necessary',
        'To do all acts, deeds, and things necessary for the conduct of the case'
      ];

      doc.font('Helvetica').fontSize(10);
      powers.forEach((power, index) => {
        doc.text(`${index + 1}. ${power}`, { indent: 20 });
      });
      doc.moveDown(0.5);

      // Case Description
      if (data.case_description) {
        doc.fontSize(12).font('Helvetica-Bold').text('CASE DESCRIPTION:', { continued: false });
        doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(11).text(data.case_description, {
          align: 'justify',
          lineGap: 2
        });
        doc.moveDown(0.5);
      }

      // Fee Agreement
      doc.fontSize(12).font('Helvetica-Bold').text('FEE AGREEMENT:', { continued: false });
      doc.moveDown(0.3);
      
      const feeText = data.agreed_fee 
        ? `The agreed fee for this case is ₹${data.agreed_fee}.`
        : 'The fee for this case shall be as per mutual agreement.';
      
      doc.font('Helvetica').fontSize(11).text(feeText, {
        align: 'justify'
      });
      doc.moveDown(0.5);

      // Signature Blocks
      doc.moveDown(1);
      doc.fontSize(11).font('Helvetica-Bold').text('CLIENT:', { continued: false });
      doc.moveDown(2);
      doc.font('Helvetica').text('_________________________', { indent: 20 });
      doc.font('Helvetica').text(data.client_name || '_________________', { indent: 20 });
      doc.text('Date: _______________', { indent: 20 });
      doc.text('Place: _______________', { indent: 20 });
      
      doc.moveDown(1);
      doc.font('Helvetica-Bold').text('ADVOCATE:', { continued: false });
      doc.moveDown(2);
      doc.font('Helvetica').text('_________________________', { indent: 20 });
      doc.font('Helvetica').text(data.advocate_name || '_________________', { indent: 20 });
      if (data.advocate_registration_number) {
        doc.text(`Bar Council Reg. No: ${data.advocate_registration_number}`, { indent: 20 });
      }
      if (data.advocate_contact) {
        doc.text(`Contact: ${data.advocate_contact}`, { indent: 20 });
      }
      doc.text('Date: _______________', { indent: 20 });
      doc.text('Place: _______________', { indent: 20 });

      // Footer
      doc.fontSize(8).font('Helvetica').text(
        'This Vakalatnama is executed voluntarily and without any coercion.',
        { align: 'center' }
      );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export function savePDF(pdfBuffer: Buffer, filename: string): string {
  const filepath = path.join(PDF_STORAGE_DIR, filename);
  fs.writeFileSync(filepath, pdfBuffer);
  return filepath;
}

export function getPDFPath(filename: string): string {
  return path.join(PDF_STORAGE_DIR, filename);
}

