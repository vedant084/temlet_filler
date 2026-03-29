import React from 'react';

const DataSummary = ({ data, isOpen, onToggle }) => {
  const requiredFields = ['client_name', 'advocate_name', 'court_name', 'case_number', 'opponent_name', 'case_year'];
  
  const getFieldStatus = (field) => {
    const value = data[field];
    const hasValue = value && value.toString().trim() !== '';
    const isRequired = requiredFields.includes(field);
    
    return {
      hasValue,
      isRequired,
      status: hasValue ? 'complete' : (isRequired ? 'missing' : 'optional')
    };
  };

  const fieldLabels = {
    client_name: 'Client Name',
    client_age: 'Client Age',
    client_occupation: 'Client Occupation',
    client_address: 'Client Address',
    advocate_name: 'Advocate Name',
    advocate_registration_number: 'Advocate Registration No.',
    advocate_contact: 'Advocate Contact',
    court_name: 'Court Name',
    case_number: 'Case Number',
    case_year: 'Case Year',
    jurisdiction: 'Jurisdiction',
    opponent_name: 'Opponent Name',
    opponent_address: 'Opponent Address',
    opponent_occupation: 'Opponent Occupation',
    case_type: 'Case Type',
    agreed_fee: 'Agreed Fee',
    case_description: 'Case Description'
  };

  const renderField = (key) => {
    const status = getFieldStatus(key);
    const value = data[key] || '';
    
    return (
      <div key={key} className="mb-3">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-gray-700">
            {fieldLabels[key] || key}
          </span>
          {status.isRequired && (
            <span className={`text-xs px-2 py-0.5 rounded ${
              status.hasValue 
                ? 'bg-green-100 text-green-700' 
                : 'bg-red-100 text-red-700'
            }`}>
              {status.hasValue ? '✓' : 'Required'}
            </span>
          )}
        </div>
        <div className={`text-sm p-2 rounded border ${
          status.hasValue 
            ? 'bg-gray-50 border-gray-200 text-gray-800' 
            : 'bg-yellow-50 border-yellow-200 text-gray-500'
        }`}>
          {value || (status.isRequired ? 'Missing' : 'Not provided')}
        </div>
      </div>
    );
  };

  const completedFields = Object.keys(data).filter(key => getFieldStatus(key).hasValue).length;
  const totalRequiredFields = requiredFields.length;
  const completedRequiredFields = requiredFields.filter(key => getFieldStatus(key).hasValue).length;

  return (
    <div className="bg-white rounded-lg shadow-lg">
      <button
        onClick={onToggle}
        className="w-full p-4 border-b border-gray-200 flex items-center justify-between hover:bg-gray-50 transition-colors"
      >
        <h2 className="text-xl font-semibold text-gray-800">Data Summary</h2>
        <span className="text-gray-500">
          {isOpen ? '▼' : '▶'}
        </span>
      </button>
      
      {isOpen && (
        <div className="p-4">
          {/* Progress Indicator */}
          <div className="mb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Required Fields</span>
              <span className="font-semibold">
                {completedRequiredFields} / {totalRequiredFields}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${(completedRequiredFields / totalRequiredFields) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* Fields */}
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {Object.keys(fieldLabels).map(renderField)}
          </div>
        </div>
      )}
    </div>
  );
};

export default DataSummary;


