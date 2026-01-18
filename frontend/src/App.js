import React, { useState, useRef, useEffect } from 'react';
import { extractEntities, clarifyEntities, confirmData, generatePDF, downloadPDF } from './api';
import MessageList from './components/MessageList';
import MessageInput from './components/MessageInput';
import DataSummary from './components/DataSummary';
import LoadingIndicator from './components/LoadingIndicator';

function App() {
  const [messages, setMessages] = useState([]);
  const [extractedData, setExtractedData] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [pdfId, setPdfId] = useState(null);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const addMessage = (role, content) => {
    setMessages(prev => [...prev, {
      role,
      content,
      timestamp: new Date()
    }]);
  };

  const handleInitialExtract = async (userMessage) => {
    setIsLoading(true);
    setError(null);
    addMessage('user', userMessage);

    try {
      const result = await extractEntities(userMessage);
      setExtractedData(result.extracted_data);
      setShowSummary(true);

      let botMessage = result.message || 'Thank you! I\'ve extracted the following information:';
      
      // Add extracted info summary
      const extractedFields = [];
      if (result.extracted_data.client_name) {
        extractedFields.push(`- Client: ${result.extracted_data.client_name}`);
        if (result.extracted_data.client_age) extractedFields.push(`  Age: ${result.extracted_data.client_age}`);
        if (result.extracted_data.client_occupation) extractedFields.push(`  Occupation: ${result.extracted_data.client_occupation}`);
      }
      if (result.extracted_data.advocate_name) {
        extractedFields.push(`- Advocate: ${result.extracted_data.advocate_name}`);
      }
      if (result.extracted_data.court_name) {
        extractedFields.push(`- Court: ${result.extracted_data.court_name}`);
      }
      if (result.extracted_data.case_number && result.extracted_data.case_year) {
        extractedFields.push(`- Case: ${result.extracted_data.case_number} of ${result.extracted_data.case_year}`);
      }

      if (extractedFields.length > 0) {
        botMessage += '\n\n' + extractedFields.join('\n');
      }

      // Always show questions if there are missing fields or clarifying questions
      if (result.clarifying_questions && result.clarifying_questions.length > 0) {
        botMessage += '\n\nI need a few more details:\n';
        result.clarifying_questions.forEach((q, i) => {
          botMessage += `\n${i + 1}. ${q}`;
        });
      } else if (result.missing_fields && result.missing_fields.length > 0) {
        botMessage += '\n\nI need some additional information:\n';
        const fieldLabels = {
          client_name: "What is your full name?",
          advocate_name: "What is your advocate's name?",
          court_name: "Which court is handling your case?",
          case_number: "What is your case number?",
          opponent_name: "Who is the opposing party?",
          case_year: "What year was the case filed?"
        };
        result.missing_fields.slice(0, 3).forEach((field, i) => {
          const question = fieldLabels[field] || `What is the ${field.replace(/_/g, ' ')}?`;
          botMessage += `\n${i + 1}. ${question}`;
        });
      }

      addMessage('assistant', botMessage);
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to extract information. Please try again.';
      setError(errorMsg);
      addMessage('assistant', `Sorry, I encountered an error: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClarify = async (userMessage) => {
    setIsLoading(true);
    setError(null);
    addMessage('user', userMessage);

    try {
      const conversationHistory = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content
      }));

      const result = await clarifyEntities(extractedData, userMessage, conversationHistory);
      setExtractedData(result.extracted_data);

      let botMessage = result.message || 'Great! Updated information saved.';

      // Always check for missing fields and show questions
      if (result.clarifying_questions && result.clarifying_questions.length > 0) {
        botMessage += '\n\nI still need:\n';
        result.clarifying_questions.forEach((q, i) => {
          botMessage += `\n${i + 1}. ${q}`;
        });
      } else if (result.missing_fields && result.missing_fields.length > 0) {
        botMessage += '\n\nI still need some information:\n';
        const fieldLabels = {
          client_name: "What is your full name?",
          advocate_name: "What is your advocate's name?",
          court_name: "Which court is handling your case?",
          case_number: "What is your case number?",
          opponent_name: "Who is the opposing party?",
          case_year: "What year was the case filed?"
        };
        result.missing_fields.slice(0, 3).forEach((field, i) => {
          const question = fieldLabels[field] || `What is the ${field.replace(/_/g, ' ')}?`;
          botMessage += `\n${i + 1}. ${question}`;
        });
      } else if (result.missing_fields && result.missing_fields.length === 0) {
        botMessage += '\n\nPerfect! I have all the required information. Please review the summary and click "Confirm & Generate PDF" when ready.';
      }

      addMessage('assistant', botMessage);
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to process your message. Please try again.';
      setError(errorMsg);
      addMessage('assistant', `Sorry, I encountered an error: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (message) => {
    if (!message.trim()) return;

    if (messages.length === 0) {
      await handleInitialExtract(message);
    } else {
      await handleClarify(message);
    }
  };

  const handleConfirmAndGenerate = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // First confirm the data
      await confirmData(extractedData);

      // Then generate PDF
      const result = await generatePDF(extractedData);
      setPdfId(result.pdf_id);
      
      addMessage('assistant', 'Perfect! Your Vakalatnama PDF has been generated. Click the download button below to get your document.');
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to generate PDF. Please try again.';
      setError(errorMsg);
      addMessage('assistant', `Sorry, I encountered an error: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const isDataComplete = () => {
    const requiredFields = ['client_name', 'advocate_name', 'court_name', 'case_number', 'opponent_name', 'case_year'];
    return requiredFields.every(field => {
      const value = extractedData[field];
      return value && value.toString().trim() !== '';
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Vakalatnama Generator</h1>
          <p className="text-gray-600">Automated Power of Attorney form generation using AI</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Interface */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-lg h-[600px] flex flex-col">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-800">Conversation</h2>
              </div>
              
              <MessageList messages={messages} isLoading={isLoading} messagesEndRef={messagesEndRef} />
              
              {error && (
                <div className="px-4 py-2 bg-red-50 border-l-4 border-red-500">
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}

              <MessageInput onSubmit={handleSubmit} disabled={isLoading} />
            </div>

            {/* Action Buttons */}
            {isDataComplete() && !pdfId && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={handleConfirmAndGenerate}
                  disabled={isLoading}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? 'Generating...' : 'Confirm & Generate PDF'}
                </button>
              </div>
            )}

            {pdfId && (
              <div className="mt-4 flex justify-center">
                <a
                  href={downloadPDF(pdfId)}
                  download={`vakalatnama-${pdfId}.pdf`}
                  className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors"
                >
                  Download PDF
                </a>
              </div>
            )}
          </div>

          {/* Data Summary Panel */}
          <div className="lg:col-span-1">
            <DataSummary 
              data={extractedData} 
              isOpen={showSummary}
              onToggle={() => setShowSummary(!showSummary)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;

