const mongoose = require('mongoose');

const SubmissionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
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
  reportPdf: {
    type: String, // URL to the generated PDF
  },
  submissionDate: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['pending', 'reviewed'],
    default: 'pending',
  }
});

module.exports = mongoose.model('Submission', SubmissionSchema);