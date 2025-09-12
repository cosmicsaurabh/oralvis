const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const Submission = require('../models/Submission');
const { check, validationResult } = require('express-validator');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const multer = require('multer');
const multerS3 = require('multer-s3');

// Configure AWS S3 (when credentials are available)
let s3;
let useS3 = false;

if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.S3_BUCKET_NAME) {
  s3 = new S3Client({
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    region: process.env.AWS_REGION || 'ap-southeast-2',
  });
  useS3 = true;
  console.log('AWS S3 configured for file uploads');
} else {
  console.log('AWS S3 not configured - using local file storage');
}

// Configure Multer storage based on availability
const storage = useS3 
  ? multerS3({
      s3: s3,
      bucket: process.env.S3_BUCKET_NAME,
      key: function (req, file, cb) {
        cb(null, Date.now().toString() + '-' + file.originalname);
      },
    })
  : multer.diskStorage({
      destination: function (req, file, cb) {
        cb(null, './uploads/');
      },
      filename: function (req, file, cb) {
        cb(null, Date.now().toString() + '-' + file.originalname);
      }
    });

// Configure Multer for multiple files
const upload = multer({
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Accept image files only
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per file
    files: 3, // Maximum 3 files
  }
});

// Add error handling middleware for multer errors
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    console.log('Multer error:', err);
    return res.status(400).json({ errors: [{ msg: `Upload error: ${err.message}` }] });
  } else if (err) {
    console.log('Other upload error:', err);
    return res.status(400).json({ errors: [{ msg: `Upload failed: ${err.message}` }] });
  }
  next();
};

// @route   POST api/submissions
// @desc    Create a submission
// @access  Private
router.post(
  '/',
  [
    auth, 
    upload.array('photos', 3), // Accept up to 3 files with field name 'photos'
    handleMulterError,
    [
      check('name', 'Name is required').not().isEmpty(),
      check('patientId', 'Patient ID is required').not().isEmpty(),
      check('email', 'Valid email is required').isEmail(),
      check('details', 'Details are required').not().isEmpty()
    ]
  ],
  async (req, res) => {
    console.log('=== Multi-Image Submission Route Debug ===');
    console.log('req.body:', req.body);
    console.log('req.files:', req.files);
    console.log('AWS_ACCESS_KEY_ID configured:', !!process.env.AWS_ACCESS_KEY_ID);
    console.log('S3_BUCKET_NAME configured:', !!process.env.S3_BUCKET_NAME);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      console.log('No files uploaded or multer failed');
      return res.status(400).json({ errors: [{ msg: 'At least one photo is required' }] });
    }

    try {
      // Process uploaded files with their labels
      const labels = Array.isArray(req.body.labels) ? req.body.labels : [req.body.labels];
      const originalImages = [];

      req.files.forEach((file, index) => {
        // Build absolute URL for local uploads using request host/protocol
        const imageUrl = useS3 
          ? file.location  // S3 URL
          : `${req.protocol}://${req.get('host')}/uploads/${file.filename}`; // Local URL
        
        originalImages.push({
          url: imageUrl,
          label: labels[index] || 'unknown'
        });
      });

      console.log('Creating submission with files:', originalImages);
      
      // Create submission with new multi-image format
      const newSubmission = new Submission({
        patient: req.user.id,
        name: req.body.name,
        patientId: req.body.patientId,
        email: req.body.email,
        details: req.body.details,
        originalImages: originalImages,
        // Keep backward compatibility - use first image as primary
        originalImage: originalImages[0]?.url,
      });

      const submission = await newSubmission.save();
      console.log('Multi-image submission created successfully:', submission._id);
      console.log('Images saved:', originalImages.length);
      res.json(submission);
    } catch (err) {
      console.error('Error creating submission:', err.message);
      console.error('Full error:', err);
      res.status(500).send('Server Error');
    }
  }
);

// @route   GET api/submissions
// @desc    Get all submissions (Admin only) or user's own submissions (Patient)
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      // Admin can see all submissions
      const submissions = await Submission.find().sort({ submissionDate: -1 });
      res.json(submissions);
    } else if (req.user.role === 'patient') {
      // Patients can only see their own submissions
      const submissions = await Submission.find({ patient: req.user.id }).sort({ submissionDate: -1 });
      res.json(submissions);
    } else {
      return res.status(403).json({ msg: 'Authorization denied' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/submissions/:id
// @desc    Get a specific submission by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id).populate('patient', 'email');
    
    if (!submission) {
      return res.status(404).json({ msg: 'Submission not found' });
    }

    // Check if user is admin or the patient who owns this submission
    if (req.user.role !== 'admin' && submission.patient._id.toString() !== req.user.id) {
      return res.status(403).json({ msg: 'Access denied' });
    }

    res.json(submission);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Submission not found' });
    }
    res.status(500).send('Server Error');
  }
});

// @route   PUT api/submissions/:id
// @desc    Update a submission with annotations (Admin only)
// @access  Private
router.put('/:id', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Access denied. Admin required.' });
    }

    const { annotations, status, annotatedImage, annotatedImages, reportPdf, customNotes, annotationNotes } = req.body;
    
    // Find the submission
    let submission = await Submission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ msg: 'Submission not found' });
    }

    // Handle annotated image upload to S3 (single - backward compatibility)
    let annotatedImageUrl = null;
    if (annotatedImage && annotatedImage.startsWith('data:image')) {
      if (useS3) {
        try {
          const base64Data = annotatedImage.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');
          const key = `annotated-images/${Date.now()}-${req.params.id}-annotated.jpg`;
          const uploadParams = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
            Body: buffer,
            ContentType: 'image/jpeg'
          };
          const command = new PutObjectCommand(uploadParams);
          await s3.send(command);
          annotatedImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'ap-southeast-2'}.amazonaws.com/${key}`;
        } catch (uploadError) {
          console.error('Failed to upload annotated image to S3:', uploadError);
          return res.status(500).json({ msg: 'Failed to upload annotated image' });
        }
      } else {
        // If S3 not configured, persist base64 directly
        annotatedImageUrl = annotatedImage;
      }
    }

    // Handle multiple annotated images (upper/front/lower)
    let processedAnnotatedImages = null;
    if (Array.isArray(annotatedImages) && annotatedImages.length > 0) {
      processedAnnotatedImages = [];
      for (let i = 0; i < annotatedImages.length; i++) {
        const img = annotatedImages[i] || {};
        let url = img.url;
        if (url && url.startsWith('data:image')) {
          if (useS3) {
            try {
              const base64 = url.replace(/^data:image\/\w+;base64,/, '');
              const buffer = Buffer.from(base64, 'base64');
              const key = `annotated-images/${Date.now()}-${req.params.id}-${img.label || i}.jpg`;
              const uploadParams = {
                Bucket: process.env.S3_BUCKET_NAME,
                Key: key,
                Body: buffer,
                ContentType: 'image/jpeg'
              };
              const command = new PutObjectCommand(uploadParams);
              await s3.send(command);
              url = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'ap-southeast-2'}.amazonaws.com/${key}`;
            } catch (errUpload) {
              console.error('Failed to upload one of the annotated images:', errUpload);
              return res.status(500).json({ msg: 'Failed to upload annotated images' });
            }
          } // else keep base64 url as-is when S3 disabled
        }
        processedAnnotatedImages.push({
          url,
          label: img.label,
          annotations: Array.isArray(img.annotations) ? img.annotations : []
        });
      }
    }

    // Handle PDF upload to S3 if provided
    let reportPdfUrl = null;
    if (reportPdf && reportPdf.startsWith('data:application/pdf')) {
      if (useS3) {
        try {
          const base64Data = reportPdf.replace(/^data:application\/pdf;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');
          const key = `reports/${Date.now()}-${req.params.id}-report.pdf`;
          const uploadParams = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
            Body: buffer,
            ContentType: 'application/pdf'
          };
          const command = new PutObjectCommand(uploadParams);
          await s3.send(command);
          reportPdfUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'ap-southeast-2'}.amazonaws.com/${key}`;
        } catch (uploadError) {
          console.error('Failed to upload PDF to S3:', uploadError);
          return res.status(500).json({ msg: 'Failed to upload PDF report' });
        }
      } else {
        reportPdfUrl = reportPdf;
      }
    }

    // Update the submission fields
    if (annotations) submission.annotations = annotations; // backward compatibility
    if (status) submission.status = status;
    if (annotatedImageUrl) submission.annotatedImage = annotatedImageUrl; // backward compatibility
    if (processedAnnotatedImages) submission.annotatedImages = processedAnnotatedImages;
    if (typeof customNotes === 'string') submission.customNotes = customNotes;
    if (annotationNotes && typeof annotationNotes === 'object') submission.annotationNotes = annotationNotes;
    if (reportPdfUrl) submission.reportPdf = reportPdfUrl;

    await submission.save();
    res.json(submission);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
