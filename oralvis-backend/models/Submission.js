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
  originalImages: [{
    url: {
      type: String,
      required: true
    },
    label: {
      type: String,
      enum: ['upper', 'front', 'lower'],
      required: true
    }
  }],
  annotatedImages: [{
    url: {
      type: String
    },
    label: {
      type: String,
      enum: ['upper', 'front', 'lower']
    },
    annotations: {
      type: Array,
      default: []
    }
  }],
  // Keep backward compatibility with old single image format
  originalImage: {
    type: String, // URL to the image
  },
  annotatedImage: {
    type: String, // URL to the annotated image
  },
  annotations: {
    type: Array, // Store annotation data
    default: []
  },
  customNotes: {
    type: String, // Custom notes from admin
    default: ''
  },
  annotationNotes: {
    type: Object, // Custom notes for each annotation type
    default: {}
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