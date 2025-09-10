import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const PatientDashboard = () => {
  const [details, setDetails] = useState('');
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    
    try {
      const token = localStorage.getItem('token');
      
      // Create a FormData object to send both the file and text data
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('details', details);

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data',
          'x-auth-token': token,
        },
      };

      await axios.post('http://localhost:5000/api/submissions', formData, config);
      setMessage('Submission successful! Your photo is under review.');
      setDetails('');
      setFile(null);
      
      // Reset file input
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = '';
      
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

      {/* Main Content */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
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
              {/* Photo Upload Section */}
              <div className="bg-gray-50 p-6 rounded-xl border-2 border-dashed border-gray-300 hover:border-indigo-400 transition-colors">
                <label htmlFor="photo" className="block text-lg font-semibold text-gray-800 mb-3">
                  📸 Upload Photo *
                </label>
                <input
                  id="photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files[0])}
                  required
                  className="block w-full text-sm text-gray-600 file:mr-4 file:py-3 file:px-6 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-500 file:text-white hover:file:bg-indigo-600 border border-gray-300 rounded-lg p-3 bg-white"
                />
                <div className="mt-3 flex items-start space-x-2">
                  <span className="text-indigo-500 mt-0.5">💡</span>
                  <p className="text-sm text-gray-600">Please upload a clear, well-lit photo of your teeth or dental concern (JPG, PNG formats accepted)</p>
                </div>
              </div>

              {/* Details Section */}
              <div className="bg-blue-50 p-6 rounded-xl border border-blue-200">
                <label htmlFor="details" className="block text-lg font-semibold text-gray-800 mb-3">
                  📝 Describe Your Concern *
                </label>
                <textarea
                  id="details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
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
                    disabled={loading || !file || !details}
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
      </main>
    </div>
  );
};

export default PatientDashboard;
