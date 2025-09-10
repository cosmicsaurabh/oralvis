const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const Submission = require('../models/Submission');
const { check, validationResult } = require('express-validator');
const { S3Client } = require('@aws-sdk/client-s3');
const multer = require('multer');
const multerS3 = require('multer-s3');

// Configure AWS S3
const s3 = new S3Client({
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  region: 'ap-southeast-2', // Sydney region where the bucket is located
});

// Configure Multer for S3 uploads
const upload = multer({
  storage: multerS3({
    s3: s3,
    bucket: process.env.S3_BUCKET_NAME,
    key: function (req, file, cb) {
      cb(null, Date.now().toString() + '-' + file.originalname);
    },
  }),
});

// @route   POST api/submissions
// @desc    Create a submission
// @access  Private
router.post(
  '/',
  [auth, upload.single('photo'), [check('details', 'Details are required').not().isEmpty()]],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const newSubmission = new Submission({
        patient: req.user.id,
        details: req.body.details,
        originalImage: req.file.location, // S3 file URL
      });

      const submission = await newSubmission.save();
      res.json(submission);
    } catch (err) {
      console.error(err.message);
      res.status(500).send('Server Error');
    }
  }
);

// @route   GET api/submissions
// @desc    Get all submissions (Admin only)
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Authorization denied' });
    }
    const submissions = await Submission.find().sort({ submissionDate: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
