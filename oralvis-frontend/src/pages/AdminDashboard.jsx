import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';

const AdminDashboard = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const canvasRef = useRef(null);
  const navigate = useNavigate();
  const imageRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lines, setLines] = useState([]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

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
        navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [navigate]);

  useEffect(() => {
    if (selectedSubmission) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = selectedSubmission.originalImage;
      imageRef.current = img;

      img.onload = () => {
        // Set canvas dimensions to match the image
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        
        // Redraw lines on top
        lines.forEach(line => {
          ctx.strokeStyle = line.color;
          ctx.lineWidth = line.width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(line.points[0], line.points[1]);
          for (let i = 2; i < line.points.length; i += 2) {
            ctx.lineTo(line.points[i], line.points[i+1]);
          }
          ctx.stroke();
        });
      };
    }
  }, [selectedSubmission, lines]);

  const handleSelectSubmission = (submission) => {
    setSelectedSubmission(submission);
    setLines([]); // Clear any previous lines
  };

  const getCanvasRelativePosition = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleMouseDown = (e) => {
    setIsDrawing(true);
    const pos = getCanvasRelativePosition(e);
    setLines([...lines, { points: [pos.x, pos.y], color: 'red', width: 5 }]);
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;
    const pos = getCanvasRelativePosition(e);
    let lastLine = lines[lines.length - 1];
    if (lastLine) {
      lastLine.points = [...lastLine.points, pos.x, pos.y];
      setLines([...lines]);
    }
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };
  
  const handleGeneratePdf = () => {
    const doc = new jsPDF();
    const submissionId = selectedSubmission._id;
    const details = selectedSubmission.details;
  
    // Add text and details to the PDF
    doc.setFontSize(16);
    doc.text('OralVis Report', 10, 15);
    doc.setFontSize(12);
    doc.text(`Submission ID: ${submissionId}`, 10, 25);
    doc.text(`Details: ${details}`, 10, 35);
  
    // Get the image data from the canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const imageData = canvas.toDataURL('image/jpeg', 1.0);
      const imgProps = doc.getImageProperties(imageData);
      const pdfWidth = doc.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      doc.addImage(imageData, 'JPEG', 10, 45, pdfWidth - 20, pdfHeight);
    }
  
    doc.save(`oralvis_report_${submissionId}.pdf`);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gray-100">
        <p className="text-lg font-medium text-gray-600">Loading submissions...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b-2 border-gray-100">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="text-sm text-gray-600">Review and annotate patient submissions</p>
            </div>
            <button 
              onClick={handleLogout} 
              className="bg-red-500 text-white font-semibold py-3 px-6 rounded-lg hover:bg-red-600 transition duration-200 shadow-md"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Stats Section */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <div className="text-2xl font-bold text-indigo-600">{submissions.length}</div>
              <div className="text-sm text-gray-600">Total Submissions</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <div className="text-2xl font-bold text-green-600">
                {submissions.filter(s => s.status === 'reviewed').length}
              </div>
              <div className="text-sm text-gray-600">Reviewed</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <div className="text-2xl font-bold text-orange-600">
                {submissions.filter(s => s.status !== 'reviewed').length}
              </div>
              <div className="text-sm text-gray-600">Pending Review</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-8 px-6 lg:px-8">
        <div className="mb-8 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-2xl font-semibold text-gray-800 mb-2">Patient Submissions</h2>
          <p className="text-gray-600">Click on any submission card to review and annotate</p>
        </div>

        {submissions.length === 0 ? (
          <div className="text-center py-24">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 max-w-md mx-auto">
              <div className="text-6xl mb-4">📋</div>
              <p className="text-gray-500 text-xl font-medium mb-2">No submissions yet</p>
              <p className="text-gray-400 text-sm">Patient submissions will appear here when uploaded</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {submissions.map((submission, index) => (
              <div
                key={submission._id}
                className={`${
                  index % 2 === 0 ? 'bg-white' : 'bg-blue-50'
                } p-6 rounded-2xl shadow-md border-2 ${
                  index % 2 === 0 ? 'border-gray-200 hover:border-indigo-300' : 'border-blue-200 hover:border-indigo-400'
                } cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2`}
                onClick={() => handleSelectSubmission(submission)}
              >
                {/* Status and Date Header */}
                <div className="flex justify-between items-start mb-6">
                  <span className={`text-xs font-semibold px-4 py-2 rounded-full ${
                    submission.status === 'reviewed' 
                      ? 'bg-green-100 text-green-700 border-2 border-green-200' 
                      : 'bg-orange-100 text-orange-700 border-2 border-orange-200'
                  }`}>
                    {submission.status === 'reviewed' ? '✅ Reviewed' : '⏳ Pending'}
                  </span>
                  <div className="text-right">
                    <div className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-lg">
                      {new Date(submission.submissionDate).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                
                {/* Patient Details Section */}
                <div className="mb-6">
                  <div className="flex items-center mb-3">
                    <span className="text-sm font-semibold text-gray-800">👤 Patient Details:</span>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-xl border-l-4 border-indigo-400">
                    <p className="text-sm text-gray-700 leading-relaxed">
                      {submission.details}
                    </p>
                  </div>
                </div>

                {/* Image Section */}
                <div className="relative group mb-6">
                  <div className="bg-gray-100 p-2 rounded-xl">
                    <img
                      src={submission.originalImage}
                      alt="Patient Submission"
                      className="w-full h-48 rounded-lg object-cover border border-gray-300"
                    />
                  </div>
                  <div className="absolute inset-2 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 rounded-lg flex items-center justify-center">
                    <span className="text-white font-semibold opacity-0 group-hover:opacity-100 bg-indigo-600 px-4 py-2 rounded-full text-sm shadow-lg">
                      🔍 Click to Review
                    </span>
                  </div>
                </div>

                {/* Action Section */}
                <div className="text-center">
                  <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border-2 border-indigo-200 rounded-xl py-4 px-6">
                    <span className="text-sm text-indigo-700 font-semibold">📋 Review & Annotate</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Annotation Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex justify-center items-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold mb-4">Annotate Submission</h3>
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-medium">Patient Details:</span> {selectedSubmission.details}
              </p>
              <p className="text-xs text-gray-500">
                <span className="font-medium">Submitted:</span> {new Date(selectedSubmission.submissionDate).toLocaleDateString()}
              </p>
            </div>
            
            <div className="mb-4 flex items-center space-x-3">
              <span className="text-sm font-medium text-gray-700">Annotation Tools:</span>
              <button
                onClick={() => setLines([])}
                className="text-xs bg-gray-100 text-gray-700 px-3 py-1 rounded-md hover:bg-gray-200 transition duration-200"
              >
                Clear All
              </button>
              <span className="text-xs text-gray-500">Draw directly on the image to annotate</span>
            </div>

            <div className="relative border border-gray-300 rounded-md bg-gray-50">
              <canvas
                ref={canvasRef}
                className="w-full h-auto rounded-md cursor-crosshair"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp} // Stop drawing if mouse leaves canvas
              ></canvas>
            </div>
            <div className="mt-6 flex justify-between items-center">
              <button
                onClick={handleGeneratePdf}
                className="bg-green-600 text-white font-semibold py-2 px-6 rounded-md hover:bg-green-700 transition duration-300 flex items-center space-x-2"
              >
                <span>📄</span>
                <span>Generate PDF Report</span>
              </button>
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
    </div>
  );
};

export default AdminDashboard;
