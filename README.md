# OralVis Healthcare - Full Stack MERN Application

A full-stack MERN (MongoDB, Express, React, Node.js) application for dental health screening and reporting.

## Features

- **Patient Portal**: Upload dental photos with patient details
- **Admin Portal**: Review submissions, annotate images, generate PDF reports
- **Annotation System**: Rectangle, circle, and freehand drawing tools with medical condition labeling
- **PDF Reports**: Professional medical reports matching the demo format
- **AWS S3 Integration**: Store original images, annotated images, and PDF reports
- **Role-based Authentication**: JWT-based auth with patient and admin roles

## Demo Credentials

### Admin Account
- Email: `admin@oralvis.com`
- Password: `admin123`

### Patient Account  
- Email: `patient@oralvis.com`
- Password: `patient123`

## Setup Instructions

### Prerequisites
- Node.js (v14+)
- MongoDB (local or cloud)
- AWS S3 bucket (for file storage)

### Backend Setup

1. Navigate to backend directory:
```bash
cd oralvis-backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file with the following variables:
```env
# Database
MONGO_URI=mongodb://localhost:27017/oralvis

# JWT Secret
JWT_SECRET=your_jwt_secret_here_please_change_this_in_production

# AWS S3 Configuration
AWS_ACCESS_KEY_ID=your_aws_access_key_id
AWS_SECRET_ACCESS_KEY=your_aws_secret_access_key
AWS_REGION=ap-southeast-2
S3_BUCKET_NAME=your_s3_bucket_name

# Server Port
PORT=5000
```

4. **Configure S3 CORS Policy** (IMPORTANT):
   - Go to your AWS S3 Console
   - Select your bucket
   - Go to **Permissions** → **Cross-origin resource sharing (CORS)**
   - Add this configuration:
   ```json
   [
       {
           "AllowedHeaders": ["*"],
           "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
           "AllowedOrigins": [
               "http://localhost:5173",
               "http://localhost:3000", 
               "https://your-production-domain.com"
           ],
           "ExposeHeaders": ["ETag"]
       }
   ]
   ```

5. Seed database with demo users:
```bash
node seed.js
```

6. Start the backend server:
```bash
npm run dev
```

**Optional: CORS Proxy (if S3 CORS doesn't work)**
```bash
npm run cors-proxy
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd oralvis-frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open browser and navigate to `http://localhost:5173`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Submissions
- `POST /api/submissions` - Create new submission (Patient)
- `GET /api/submissions` - Get all submissions (Admin) or user's submissions (Patient)
- `GET /api/submissions/:id` - Get specific submission
- `PUT /api/submissions/:id` - Update submission with annotations (Admin)

## Application Flow

1. **Patient Workflow**:
   - Register/Login as patient
   - Upload dental photo with details
   - View submission history
   - Download PDF reports when ready

2. **Admin Workflow**:
   - Login as admin
   - View all patient submissions
   - Annotate images with medical conditions
   - Generate professional PDF reports
   - Reports automatically uploaded to S3

## Technology Stack

### Backend
- Node.js with Express.js
- MongoDB with Mongoose
- JWT Authentication
- AWS S3 SDK
- Multer for file uploads
- Express Validator

### Frontend
- React 18 with Vite
- React Router for navigation
- Axios for API calls
- Tailwind CSS for styling
- HTML5 Canvas for annotations
- jsPDF for report generation

## File Structure

```
oralvis/
├── oralvis-backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── server.js
│   └── seed.js
├── oralvis-frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── App.jsx
│   └── public/
└── README.md
```

## Deployment

### Backend Deployment
- Set environment variables on your hosting platform
- Ensure MongoDB connection string is configured
- Configure AWS S3 credentials

### Frontend Deployment
- Update API endpoints in frontend code
- Build the project: `npm run build`
- Deploy the `dist/` folder to your hosting platform

## Security Features

- JWT token authentication
- Role-based access control
- File upload validation
- CORS configuration
- Environment variable protection

## Demo Report Features

The generated PDF reports include:
- Professional header with OralVis branding
- Patient information section
- Annotated dental images
- Color-coded condition legend
- Treatment recommendations based on findings
- Structured medical format matching demo requirements

---

**Note**: This application was built as part of the OralVis Healthcare internship assessment task.
