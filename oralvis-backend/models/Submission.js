const mongoose = require('mongoose');

const SubmissionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  patientId: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  details: {
    type: String,
    required: true,
  },
  originalImage: {
    type: String, // URL to the image
    required: true,
  },
  annotatedImage: {
    type: String, // URL to the annotated image
  },
  annotations: {
    type: Array, // Store annotation data
    default: []
  },
  reportPdf: {
    type: String, // URL to the generated PDF
  },
  submissionDate: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['uploaded', 'annotated', 'reported'],
    default: 'uploaded',
  }
});

module.exports = mongoose.model('Submission', SubmissionSchema);