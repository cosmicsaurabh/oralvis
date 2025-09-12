import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const PatientDashboard = () => {
  const [formData, setFormData] = useState({
    name: '',
    patientId: '',
    email: '',
    details: ''
  });
  const [files, setFiles] = useState({
    upper: null,
    front: null,
    lower: null
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [activeTab, setActiveTab] = useState('submit'); // 'submit' or 'history'
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  // Fetch user's submissions on component mount
  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/login');
          return;
        }

        const config = {
          headers: { 'x-auth-token': token },
        };
        const response = await axios.get('http://localhost:5000/api/submissions', config);
        setSubmissions(response.data);
      } catch (err) {
        console.error('Failed to fetch submissions:', err.response?.data?.msg || err);
        if (err.response?.status === 401) {
          navigate('/login');
        }
      } finally {
        setSubmissionsLoading(false);
      }
    };
    fetchSubmissions();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    
    // Check if at least one image is uploaded
    const uploadedFiles = Object.values(files).filter(file => file !== null);
    if (uploadedFiles.length === 0) {
      setMessage('Please upload at least one dental photo.');
      setLoading(false);
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      
      // Create a FormData object to send both files and text data
      const submitFormData = new FormData();
      
      // Append files with their labels
      Object.entries(files).forEach(([label, file]) => {
        if (file) {
          submitFormData.append('photos', file);
          submitFormData.append('labels', label);
        }
      });
      
      submitFormData.append('name', formData.name);
      submitFormData.append('patientId', formData.patientId);
      submitFormData.append('email', formData.email);
      submitFormData.append('details', formData.details);

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data',
          'x-auth-token': token,
        },
      };

      const response = await axios.post('http://localhost:5000/api/submissions', submitFormData, config);
      setMessage(`Submission successful! ${uploadedFiles.length} photo(s) uploaded and under review.`);
      setFormData({
        name: '',
        patientId: '',
        email: '',
        details: ''
      });
      setFiles({
        upper: null,
        front: null,
        lower: null
      });
      
      // Add the new submission to the list
      setSubmissions([response.data, ...submissions]);
      
      // Reset file inputs
      const fileInputs = document.querySelectorAll('input[type="file"]');
      fileInputs.forEach(input => {
        input.value = '';
      });
      
    } catch (err) {
      console.error(err);
      setMessage('Submission failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-lg border-b-2 border-indigo-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Patient Dashboard</h1>
              <p className="text-sm text-gray-600 mt-1">Upload and track your dental submissions</p>
            </div>
            <button
              onClick={handleLogout}
              className="bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600 transition duration-200 shadow-md font-semibold"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('submit')}
              className={`flex-1 px-6 py-4 text-center font-semibold transition-colors ${
                activeTab === 'submit'
                  ? 'bg-indigo-50 text-indigo-700 border-b-2 border-indigo-500'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              📸 Submit New Photo
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 px-6 py-4 text-center font-semibold transition-colors ${
                activeTab === 'history'
                  ? 'bg-indigo-50 text-indigo-700 border-b-2 border-indigo-500'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              📋 Submission History ({submissions.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {activeTab === 'submit' ? (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
            {/* Form Header */}
            <div className="bg-gradient-to-r from-indigo-500 to-blue-600 px-8 py-6">
              <h2 className="text-2xl font-bold text-white">Submit Your Dental Photo</h2>
              <p className="text-indigo-100 mt-1">Upload a clear photo for professional analysis</p>
            </div>
          
          <div className="p-8">
            {message && (
              <div className={`mb-8 p-6 rounded-xl border-2 ${
                message.includes('successful') 
                  ? 'bg-green-50 text-green-800 border-green-200' 
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}>
                <div className="flex items-center">
                  <span className="text-2xl mr-3">
                    {message.includes('successful') ? '✅' : '❌'}
                  </span>
                  <p className="font-medium">{message}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Patient Information Section */}
              <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">👤 Patient Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="name" className="block text-sm font-semibold text-gray-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      id="name"
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      required
                      placeholder="Enter your full name"
                      className="block w-full px-4 py-3 border-2 border-indigo-200 rounded-lg shadow-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent sm:text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="patientId" className="block text-sm font-semibold text-gray-700 mb-2">
                      Patient ID *
                    </label>
                    <input
                      id="patientId"
                      type="text"
                      value={formData.patientId}
                      onChange={(e) => setFormData({...formData, patientId: e.target.value})}
                      required
                      placeholder="Enter patient ID"
                      className="block w-full px-4 py-3 border-2 border-indigo-200 rounded-lg shadow-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent sm:text-sm bg-white"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address *
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    required
                    placeholder="Enter your email address"
                    className="block w-full px-4 py-3 border-2 border-indigo-200 rounded-lg shadow-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent sm:text-sm bg-white"
                  />
                </div>
              </div>

              {/* Multi-Photo Upload Section */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border-2 border-indigo-200">
                <div className="flex items-center mb-4">
                  <span className="text-2xl mr-2">📸</span>
                  <h3 className="text-lg font-semibold text-gray-800">Upload Dental Photos</h3>
                </div>
                <p className="text-sm text-gray-600 mb-6">Upload 1-3 photos showing different angles (at least 1 required)</p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Upper Teeth */}
                  <div className="bg-white p-4 rounded-lg border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors">
                    <div className="text-center mb-3">
                      <span className="text-3xl">🦷</span>
                      <p className="text-sm font-semibold text-gray-700 mt-1">Upper Teeth</p>
                    </div>
                    <input
                      id="upper"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setFiles({...files, upper: e.target.files[0]})}
                      className="block w-full text-xs text-gray-600 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-500 file:text-white hover:file:bg-indigo-600 border border-gray-300 rounded p-2"
                    />
                    {files.upper && (
                      <div className="mt-2 text-center">
                        <p className="text-xs text-green-600">✅ Uploaded</p>
                      </div>
                    )}
                  </div>

                  {/* Front Teeth */}
                  <div className="bg-white p-4 rounded-lg border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors">
                    <div className="text-center mb-3">
                      <span className="text-3xl">😁</span>
                      <p className="text-sm font-semibold text-gray-700 mt-1">Front View</p>
                    </div>
                    <input
                      id="front"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setFiles({...files, front: e.target.files[0]})}
                      className="block w-full text-xs text-gray-600 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-500 file:text-white hover:file:bg-indigo-600 border border-gray-300 rounded p-2"
                    />
                    {files.front && (
                      <div className="mt-2 text-center">
                        <p className="text-xs text-green-600">✅ Uploaded</p>
                      </div>
                    )}
                  </div>

                  {/* Lower Teeth */}
                  <div className="bg-white p-4 rounded-lg border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors">
                    <div className="text-center mb-3">
                      <span className="text-3xl">🦷</span>
                      <p className="text-sm font-semibold text-gray-700 mt-1">Lower Teeth</p>
                    </div>
                    <input
                      id="lower"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setFiles({...files, lower: e.target.files[0]})}
                      className="block w-full text-xs text-gray-600 file:mr-2 file:py-2 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-500 file:text-white hover:file:bg-indigo-600 border border-gray-300 rounded p-2"
                    />
                    {files.lower && (
                      <div className="mt-2 text-center">
                        <p className="text-xs text-green-600">✅ Uploaded</p>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="mt-4 flex items-start space-x-2">
                  <span className="text-indigo-500 mt-0.5">💡</span>
                  <p className="text-sm text-gray-600">
                    Upload clear, well-lit photos from different angles. This helps dentists provide comprehensive assessments.
                  </p>
                </div>
              </div>

              {/* Details Section */}
              <div className="bg-blue-50 p-6 rounded-xl border border-blue-200">
                <label htmlFor="details" className="block text-lg font-semibold text-gray-800 mb-3">
                  📝 Clinical Notes & Concerns *
                </label>
                <textarea
                  id="details"
                  value={formData.details}
                  onChange={(e) => setFormData({...formData, details: e.target.value})}
                  required
                  rows="5"
                  placeholder="Please describe your dental concern, symptoms, pain level, duration, or any relevant details that will help our professionals provide better analysis..."
                  className="block w-full px-4 py-3 border-2 border-blue-200 rounded-lg shadow-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent sm:text-sm resize-none bg-white"
                />
                <p className="text-sm text-blue-600 mt-2 flex items-center">
                  <span className="mr-2">ℹ️</span>
                  Be as detailed as possible to get the most accurate analysis
                </p>
              </div>

              {/* Submit Section */}
              <div className="bg-gradient-to-r from-indigo-50 to-blue-50 p-6 rounded-xl border border-indigo-200">
                <div className="text-center">
                  <button
                    type="submit"
                    disabled={loading || Object.values(files).every(f => f === null) || !formData.name || !formData.patientId || !formData.email || !formData.details}
                    className="px-12 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-blue-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg transform hover:scale-105 text-lg"
                  >
                    {loading ? (
                      <span className="flex items-center justify-center">
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Submitting...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center">
                        <span className="mr-2">🚀</span>
                        Submit for Professional Review
                      </span>
                    )}
                  </button>
                  <p className="text-sm text-gray-600 mt-3">
                    Your submission will be securely processed and reviewed
                  </p>
                </div>
              </div>
            </form>

            {/* Info Section */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-green-50 p-6 rounded-xl border border-green-200 text-center">
                <div className="text-3xl mb-3">🔒</div>
                <h3 className="text-lg font-semibold text-green-800 mb-2">Secure & Private</h3>
                <p className="text-sm text-green-700">Your data is encrypted and protected</p>
              </div>
              
              <div className="bg-blue-50 p-6 rounded-xl border border-blue-200 text-center">
                <div className="text-3xl mb-3">👨‍⚕️</div>
                <h3 className="text-lg font-semibold text-blue-800 mb-2">Expert Review</h3>
                <p className="text-sm text-blue-700">Reviewed by qualified dental professionals</p>
              </div>
              
              <div className="bg-purple-50 p-6 rounded-xl border border-purple-200 text-center">
                <div className="text-3xl mb-3">⚡</div>
                <h3 className="text-lg font-semibold text-purple-800 mb-2">Quick Turnaround</h3>
                <p className="text-sm text-purple-700">Results typically within 24-48 hours</p>
              </div>
            </div>
          </div>
        </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
            {/* History Header */}
            <div className="bg-gradient-to-r from-green-500 to-blue-600 px-8 py-6">
              <h2 className="text-2xl font-bold text-white">Your Submission History</h2>
              <p className="text-green-100 mt-1">View all your past dental submissions and their status</p>
            </div>
            
            <div className="p-8">
              {submissionsLoading ? (
                <div className="flex justify-center items-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading your submissions...</p>
                  </div>
                </div>
              ) : submissions.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">📋</div>
                  <p className="text-gray-500 text-xl font-medium mb-2">No submissions yet</p>
                  <p className="text-gray-400 text-sm">Your dental submissions will appear here</p>
                  <button
                    onClick={() => setActiveTab('submit')}
                    className="mt-4 bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition duration-200"
                  >
                    Submit Your First Photo
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {submissions.map((submission, index) => (
                    <div
                      key={submission._id}
                      className={`${
                        index % 2 === 0 ? 'bg-white' : 'bg-blue-50'
                      } p-6 rounded-2xl shadow-md border-2 ${
                        index % 2 === 0 ? 'border-gray-200 hover:border-indigo-300' : 'border-blue-200 hover:border-indigo-400'
                      } cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1`}
                      onClick={() => setSelectedSubmission(submission)}
                    >
                      {/* Status and Date Header */}
                      <div className="flex justify-between items-start mb-4">
                        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                          submission.status === 'reported' 
                            ? 'bg-green-100 text-green-700 border border-green-200' 
                            : submission.status === 'annotated'
                            ? 'bg-blue-100 text-blue-700 border border-blue-200'
                            : 'bg-orange-100 text-orange-700 border border-orange-200'
                        }`}>
                          {submission.status === 'reported' ? '✅ Report Ready' : 
                           submission.status === 'annotated' ? '🔍 Reviewed' : '⏳ Pending'}
                        </span>
                        <div className="text-right">
                          <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                            {new Date(submission.submissionDate).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      
                      {/* Image Preview */}
                      <div className="mb-4">
                        <img
                          src={submission.originalImage}
                          alt="Submission"
                          className="w-full h-32 rounded-lg object-cover border border-gray-300"
                        />
                      </div>

                      {/* Details Preview */}
                      <div className="mb-4">
                        <p className="text-sm text-gray-700 line-clamp-3">
                          {submission.details}
                        </p>
                      </div>

                      {/* Action Button */}
                      <div className="text-center space-y-2">
                        <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-lg py-2 px-4">
                          <span className="text-sm text-indigo-700 font-semibold">👁️ View Details</span>
                        </div>
                        {submission.status === 'reported' && submission.reportPdf && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(submission.reportPdf, '_blank');
                            }}
                            className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white text-sm font-semibold py-2 px-4 rounded-lg hover:from-green-600 hover:to-green-700 transition duration-200 shadow-md"
                          >
                            📄 Download Report
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Submission Detail Modal */}
        {selectedSubmission && (
          <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex justify-center items-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <h3 className="text-2xl font-bold mb-4">Submission Details</h3>
              
              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className={`text-sm font-semibold px-3 py-1 rounded-full ${
                    selectedSubmission.status === 'reported' 
                      ? 'bg-green-100 text-green-700' 
                      : selectedSubmission.status === 'annotated'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-orange-100 text-orange-700'
                  }`}>
                    {selectedSubmission.status === 'reported' ? '✅ Report Ready' : 
                     selectedSubmission.status === 'annotated' ? '🔍 Reviewed' : '⏳ Pending Review'}
                  </span>
                  <span className="text-sm text-gray-500">
                    {new Date(selectedSubmission.submissionDate).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <h4 className="text-lg font-semibold text-gray-800 mb-2">Your Details:</h4>
                <p className="text-gray-700 bg-gray-50 p-4 rounded-lg">
                  {selectedSubmission.details}
                </p>
              </div>

              <div className="mb-6">
                <h4 className="text-lg font-semibold text-gray-800 mb-2">
                  {selectedSubmission.status === 'annotated' || selectedSubmission.status === 'reported' 
                    ? 'Images:' : 'Submitted Image:'}
                </h4>
                <div className={`grid ${selectedSubmission.annotatedImage ? 'grid-cols-1 md:grid-cols-2 gap-4' : 'grid-cols-1'}`}>
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Original Image:</p>
                    <img
                      src={selectedSubmission.originalImage}
                      alt="Original Submission"
                      className="w-full rounded-lg border border-gray-300"
                    />
                  </div>
                  {selectedSubmission.annotatedImage && (
                    <div>
                      <p className="text-sm text-gray-600 mb-2">Annotated Image:</p>
                      <img
                        src={selectedSubmission.annotatedImage}
                        alt="Annotated Submission"
                        className="w-full rounded-lg border border-gray-300"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div className="space-x-3">
                  {selectedSubmission.status === 'reported' && selectedSubmission.reportPdf && (
                    <button
                      onClick={() => window.open(selectedSubmission.reportPdf, '_blank')}
                      className="bg-green-600 text-white font-semibold py-2 px-6 rounded-md hover:bg-green-700 transition duration-300 shadow-md"
                    >
                      📄 Download Report
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setSelectedSubmission(null)}
                  className="bg-gray-500 text-white font-semibold py-2 px-6 rounded-md hover:bg-gray-600 transition duration-300"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PatientDashboard;
