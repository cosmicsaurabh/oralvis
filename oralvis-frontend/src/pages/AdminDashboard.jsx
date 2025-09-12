import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';

const AdminDashboard = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [showAnnotationSection, setShowAnnotationSection] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const canvasRef = useRef(null);
  const navigate = useNavigate();
  const imageRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [annotations, setAnnotations] = useState([]);
  const [currentTool, setCurrentTool] = useState('rectangle');
  const [currentAnnotationType, setCurrentAnnotationType] = useState('caries');
  const [startPos, setStartPos] = useState(null);
  const [imageScale, setImageScale] = useState({ scale: 1, offsetX: 0, offsetY: 0, drawWidth: 600, drawHeight: 400 });
  const [customNotes, setCustomNotes] = useState('');
  const [annotationNotes, setAnnotationNotes] = useState({});
  const [stagedAnnotatedImages, setStagedAnnotatedImages] = useState({}); // label -> {url, annotations}

  // Annotation types with colors matching the demo
  const annotationTypes = {
    caries: { color: '#FF6B6B', label: 'Caries/Decay', treatment: 'Filling or Crown treatment recommended' },
    stains: { color: '#FF8C42', label: 'Stains', treatment: 'Teeth cleaning and polishing' },
    inflammation: { color: '#8B4513', label: 'Inflamed/Red gums', treatment: 'Scaling and root planing' },
    recession: { color: '#A0522D', label: 'Receded gums', treatment: 'Gum grafting or periodontal therapy' },
    maligned: { color: '#FFD700', label: 'Maligned teeth', treatment: 'Braces or Clear Aligner' },
    attrition: { color: '#40E0D0', label: 'Attrition', treatment: 'Filing/Night Guard' },
    crowns: { color: '#FF1493', label: 'Crown issues', treatment: 'Crown replacement or repair' }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  // Helper function to get images from submission (handles both old and new formats)
  const getSubmissionImages = (submission) => {
    if (submission.originalImages && submission.originalImages.length > 0) {
      // New multi-image format
      return submission.originalImages.map(img => ({
        url: img.url,
        label: img.label,
        title: img.label === 'upper' ? 'Upper Teeth' : 
               img.label === 'front' ? 'Front View' :
               img.label === 'lower' ? 'Lower Teeth' : 'Dental Photo'
      }));
    } else if (submission.originalImage) {
      // Old single image format
      return [{
        url: submission.originalImage,
        label: 'single',
        title: 'Dental Photo'
      }];
    }
    return [];
  };

  // Get current selected image
  const getCurrentImage = () => {
    if (!selectedSubmission) return null;
    const images = getSubmissionImages(selectedSubmission);
    return images[selectedImageIndex] || images[0];
  };

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.log('No token found, redirecting to login');
          navigate('/login');
          return;
        }

        const config = {
          headers: { 'x-auth-token': token },
        };
        console.log('Fetching submissions...');
        const response = await axios.get('http://localhost:5000/api/submissions', config);
        console.log('Submissions fetched:', response.data);
        setSubmissions(response.data);
      } catch (err) {
        console.error('Failed to fetch submissions:', err.response?.data?.msg || err);
        if (err.response?.status === 401) {
        navigate('/login');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [navigate]);

  useEffect(() => {
    if (selectedSubmission && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.crossOrigin = "anonymous";
      
      const loadAndDrawImage = (image) => {
        // Canvas is fixed at 600x400, scale image to fit
        const canvasWidth = 600;
        const canvasHeight = 400;
        
        // Calculate scaling to fit image in canvas while maintaining aspect ratio
        const scaleX = canvasWidth / image.width;
        const scaleY = canvasHeight / image.height;
        const scale = Math.min(scaleX, scaleY);
        
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        const offsetX = (canvasWidth - drawWidth) / 2;
        const offsetY = (canvasHeight - drawHeight) / 2;
        
        // Store scaling information for later use
        setImageScale({ scale, offsetX, offsetY, drawWidth, drawHeight });
        
        // Clear canvas and set white background
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
        // Draw the image scaled and centered
        ctx.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
        
        // Store reference to loaded image
        imageRef.current = image;
        
        // Redraw all existing annotations
        drawAnnotations(ctx, { scale, offsetX, offsetY, drawWidth, drawHeight });
        
        console.log('Image loaded and drawn successfully');
      };

      // Get current selected image
      const currentImage = getCurrentImage();
      if (!currentImage) {
        console.error('No current image found');
        return;
      }

      // Try direct S3 URL first, fallback to proxy if CORS fails
      const directUrl = currentImage.url;
      const proxyUrl = `http://localhost:3001/proxy-image?url=${encodeURIComponent(directUrl)}`;
      
      img.src = directUrl;
      
      img.onload = () => {
        console.log('✅ Direct S3 image loaded successfully');
        loadAndDrawImage(img);
      };

      img.onerror = () => {
        console.log('Direct S3 URL failed, trying CORS proxy...');
        
        // Try loading through CORS proxy
        const proxyImg = new Image();
        proxyImg.crossOrigin = "anonymous";
        proxyImg.src = proxyUrl;
        
        proxyImg.onload = () => {
          console.log('✅ Image loaded successfully through CORS proxy');
          loadAndDrawImage(proxyImg);
        };
        
        proxyImg.onerror = () => {
          console.error('❌ Both direct S3 and proxy failed to load image');
          
          // Show error message on canvas
          const canvas = canvasRef.current;
          const ctx = canvas.getContext('2d');
          
          ctx.clearRect(0, 0, 600, 400);
          ctx.fillStyle = '#f3f4f6';
          ctx.fillRect(0, 0, 600, 400);
          
          ctx.fillStyle = '#6b7280';
          ctx.font = '16px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Image failed to load', 300, 180);
          ctx.fillText('Please check your internet connection', 300, 200);
          ctx.fillText('or start the CORS proxy server', 300, 220);
        };
      };
    }
  }, [selectedSubmission, selectedImageIndex]);

  // Helper function to draw annotations
  const drawAnnotations = (ctx, scaleInfo) => {
          annotations.forEach(annotation => {
            ctx.strokeStyle = annotation.color;
      ctx.fillStyle = annotation.color + '40'; // Semi-transparent fill
      ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            
            if (annotation.type === 'rectangle') {
              ctx.strokeRect(annotation.x, annotation.y, annotation.width, annotation.height);
              ctx.fillRect(annotation.x, annotation.y, annotation.width, annotation.height);
            } else if (annotation.type === 'circle') {
              ctx.beginPath();
              const radius = Math.sqrt(annotation.width * annotation.width + annotation.height * annotation.height) / 2;
              ctx.arc(annotation.x + annotation.width/2, annotation.y + annotation.height/2, radius, 0, 2 * Math.PI);
              ctx.stroke();
              ctx.fill();
            } else if (annotation.type === 'freehand') {
              ctx.beginPath();
        if (annotation.points && annotation.points.length >= 2) {
              ctx.moveTo(annotation.points[0], annotation.points[1]);
              for (let i = 2; i < annotation.points.length; i += 2) {
                ctx.lineTo(annotation.points[i], annotation.points[i+1]);
              }
              ctx.stroke();
        }
            }
          });
        };
        
  // Re-draw canvas when annotations change
  useEffect(() => {
    if (selectedSubmission && imageRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = imageRef.current;
      
      // Clear and redraw everything
      ctx.clearRect(0, 0, 600, 400);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 600, 400);
      
      // Redraw image with stored scaling
      ctx.drawImage(img, imageScale.offsetX, imageScale.offsetY, imageScale.drawWidth, imageScale.drawHeight);
      
      // Redraw annotations
      drawAnnotations(ctx, imageScale);
    }
  }, [annotations, imageScale]);

  const handleSelectSubmission = (submission) => {
    console.log('Opening annotation section for submission:', submission._id);
    setSelectedSubmission(submission);
    setSelectedImageIndex(0); // Start with first image
    
    // Load annotations based on format
    if (submission.originalImages && submission.originalImages.length > 0) {
      // New multi-image format - load annotations for first image
      const firstImageAnnotations = submission.annotatedImages?.find(img => 
        img.label === submission.originalImages[0].label
      )?.annotations || [];
      setAnnotations(firstImageAnnotations);
    } else {
      // Old single image format
      setAnnotations(submission.annotations || []);
    }
    
    // Load custom notes
    setCustomNotes(submission.customNotes || '');
    setAnnotationNotes(submission.annotationNotes || {});
    
    setShowAnnotationSection(true);
  };

  const handleBackToSubmissions = () => {
    setSelectedSubmission(null);
    setShowAnnotationSection(false);
    setSelectedImageIndex(0);
    setAnnotations([]);
    setCustomNotes('');
    setAnnotationNotes({});
    setStagedAnnotatedImages({});
    setIsDrawing(false);
    setStartPos(null);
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
    setStartPos(pos);

    if (currentTool === 'freehand') {
      const newAnnotation = {
        id: Date.now(),
        type: 'freehand',
        annotationType: currentAnnotationType,
        color: annotationTypes[currentAnnotationType].color,
        points: [pos.x, pos.y],
        label: annotationTypes[currentAnnotationType].label
      };
      setAnnotations([...annotations, newAnnotation]);
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;
    const pos = getCanvasRelativePosition(e);

    if (currentTool === 'freehand') {
      const newAnnotations = [...annotations];
      const lastAnnotation = newAnnotations[newAnnotations.length - 1];
      if (lastAnnotation && lastAnnotation.type === 'freehand') {
        lastAnnotation.points = [...lastAnnotation.points, pos.x, pos.y];
        setAnnotations(newAnnotations);
      }
    } else {
      // For shapes, we'll draw a preview
      redrawCanvas(pos);
    }
  };

  const handleMouseUp = (e) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    
    const pos = getCanvasRelativePosition(e);
    
    if (currentTool === 'rectangle' || currentTool === 'circle') {
      const newAnnotation = {
        id: Date.now(),
        type: currentTool,
        annotationType: currentAnnotationType,
        color: annotationTypes[currentAnnotationType].color,
        x: Math.min(startPos.x, pos.x),
        y: Math.min(startPos.y, pos.y),
        width: Math.abs(pos.x - startPos.x),
        height: Math.abs(pos.y - startPos.y),
        label: annotationTypes[currentAnnotationType].label
      };
      setAnnotations([...annotations, newAnnotation]);
    }
  };

  // Capture current canvas and annotations into a local staging map for the current image
  const stageCurrentImage = () => {
    if (!selectedSubmission) return;
    const currentImage = getCurrentImage();
    if (!currentImage) return;
    const canvas = canvasRef.current;
    // Safeguard if canvas not ready
    let dataUrl = null;
    if (canvas) {
      try {
        dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      } catch (_) {}
    }
    setStagedAnnotatedImages(prev => ({
      ...prev,
      [currentImage.label]: {
        url: dataUrl,
        label: currentImage.label,
        annotations: annotations
      }
    }));
  };

  const redrawCanvas = (currentPos) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;
    
    if (!img || !canvas) return;
    
    // Clear canvas and set white background
    ctx.clearRect(0, 0, 600, 400);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 600, 400);
    
    // Redraw image with proper scaling
    ctx.drawImage(img, imageScale.offsetX, imageScale.offsetY, imageScale.drawWidth, imageScale.drawHeight);
    
    // Redraw existing annotations
    drawAnnotations(ctx, imageScale);
    
    // Draw preview for current shape while drawing
    if (isDrawing && startPos && currentPos && (currentTool === 'rectangle' || currentTool === 'circle')) {
      ctx.strokeStyle = annotationTypes[currentAnnotationType].color;
      ctx.fillStyle = annotationTypes[currentAnnotationType].color + '40';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      const x = Math.min(startPos.x, currentPos.x);
      const y = Math.min(startPos.y, currentPos.y);
      const width = Math.abs(currentPos.x - startPos.x);
      const height = Math.abs(currentPos.y - startPos.y);
      
      if (currentTool === 'rectangle') {
        ctx.strokeRect(x, y, width, height);
        ctx.fillRect(x, y, width, height);
      } else if (currentTool === 'circle') {
        ctx.beginPath();
        const radius = Math.sqrt(width * width + height * height) / 2;
        ctx.arc(x + width/2, y + height/2, radius, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.fill();
      }
    }
  };
  
  const handleGeneratePdf = async () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // Header with purple background
    doc.setFillColor(138, 43, 226); // Purple color
    doc.rect(0, 0, pageWidth, 25, 'F');
    
    // Title
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text('Oral Health Screening Report', pageWidth/2, 16, { align: 'center' });
    
    // Patient Information
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    const currentDate = new Date().toLocaleDateString('en-GB');
    
    doc.text(`Name: ${selectedSubmission.name}`, 10, 35);
    doc.text(`Phone: ${selectedSubmission.email}`, 80, 35);
    doc.text(`Date: ${currentDate}`, 160, 35);
    
    // Screening Report Section
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text('SCREENING REPORT:', 10, 55);
    
    // Handle PDF image generation with proper canvas rendering
    const images = getSubmissionImages(selectedSubmission);
    const annotatedImages = selectedSubmission.annotatedImages || [];
    
    // Helper function to load image and draw with annotations
    const generateImageWithAnnotations = async (imageUrl, annotations) => {
      return new Promise((resolve) => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = 300;
        tempCanvas.height = 200;
        const ctx = tempCanvas.getContext('2d');
        
        const img = new Image();
        img.crossOrigin = "anonymous";
        
        img.onload = () => {
          // Clear and set white background
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
          
          // Draw scaled image
          ctx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
          
          // Draw annotations
          if (annotations && annotations.length > 0) {
            annotations.forEach(annotation => {
              ctx.strokeStyle = annotation.color;
              ctx.fillStyle = annotation.color + '40';
              ctx.lineWidth = 2;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              
              // Scale annotations to fit the temp canvas
              const scaleX = tempCanvas.width / 600; // Original canvas width
              const scaleY = tempCanvas.height / 400; // Original canvas height
              
              if (annotation.type === 'rectangle') {
                const x = annotation.x * scaleX;
                const y = annotation.y * scaleY;
                const width = annotation.width * scaleX;
                const height = annotation.height * scaleY;
                ctx.strokeRect(x, y, width, height);
                ctx.fillRect(x, y, width, height);
              } else if (annotation.type === 'circle') {
                const x = annotation.x * scaleX;
                const y = annotation.y * scaleY;
                const width = annotation.width * scaleX;
                const height = annotation.height * scaleY;
                const radius = Math.sqrt(width * width + height * height) / 2;
                ctx.beginPath();
                ctx.arc(x + width/2, y + height/2, radius, 0, 2 * Math.PI);
                ctx.stroke();
                ctx.fill();
              } else if (annotation.type === 'freehand' && annotation.points) {
                ctx.beginPath();
                if (annotation.points.length >= 2) {
                  ctx.moveTo(annotation.points[0] * scaleX, annotation.points[1] * scaleY);
                  for (let i = 2; i < annotation.points.length; i += 2) {
                    ctx.lineTo(annotation.points[i] * scaleX, annotation.points[i+1] * scaleY);
                  }
                  ctx.stroke();
                }
              }
            });
          }
          
          resolve(tempCanvas.toDataURL('image/jpeg', 0.8));
        };
        
        img.onerror = () => {
          console.error('Failed to load image for PDF');
          resolve(null);
        };
        
        // Try direct URL first, then proxy if needed
        const directUrl = imageUrl;
        const proxyUrl = `http://localhost:3001/proxy-image?url=${encodeURIComponent(directUrl)}`;
        
        img.src = directUrl;
        
        // Fallback to proxy if direct fails
        img.addEventListener('error', () => {
          console.log('Direct URL failed, trying proxy for PDF...');
          img.src = proxyUrl;
        });
      });
    };

    if (images.length > 1) {
      // Multi-image submission - generate all images with annotations
      const promises = images.map(async (img) => {
        const stored = annotatedImages.find(aImg => aImg.label === img.label);
        const staged = stagedAnnotatedImages[img.label];
        // Prefer staged data URL if available (exact preview), otherwise draw overlays
        if (staged && staged.url) {
          return staged.url;
        }
        const annos = (staged?.annotations && staged.annotations.length > 0)
          ? staged.annotations
          : (stored?.annotations || []);
        return await generateImageWithAnnotations(img.url, annos);
      });
      
      // Wait for all images to be processed
      const imageDataArray = await Promise.all(promises);
      
      // Layout images in PDF - adjusted for proper fit
      const pageWidth = doc.internal.pageSize.getWidth(); // ~210 points for A4
      const margins = 20; // Leave 10 points margin on each side  
      const availableWidth = pageWidth - margins;
      const imgWidth = Math.floor((availableWidth - 10) / 3); // 3 images + small gaps
      const imgHeight = Math.floor(imgWidth * 0.8); // Maintain aspect ratio
      const spacing = imgWidth + 5; // Image width + small gap
      const totalWidth = (imgWidth * 3) + 10; // 3 images + 2 gaps
      const startX = (pageWidth - totalWidth) / 2; // Center the images
      const startY = 75;
      
      console.log('PDF Layout Debug:', {
        pageWidth,
        availableWidth,
        imgWidth,
        imgHeight,
        totalWidth,
        startX,
        spacing,
        imagesCount: images.length
      });
      
      imageDataArray.forEach((imageData, index) => {
        if (imageData) {
          const xPos = startX + (index * spacing);
          
          console.log(`Image ${index + 1} positioning:`, {
            xPos,
            endX: xPos + imgWidth,
            pageWidth,
            withinBounds: (xPos + imgWidth) <= pageWidth
          });
          
          // Add the image
          try {
            doc.addImage(imageData, 'JPEG', xPos, startY, imgWidth, imgHeight);
          } catch (error) {
            console.error('Error adding image to PDF:', error);
          }
          
          // Add label below image - adjusted width
          doc.setFontSize(8);
          doc.setTextColor(255, 255, 255);
          doc.setFillColor(220, 53, 69);
          doc.roundedRect(xPos, startY + imgHeight + 2, imgWidth, 10, 2, 2, 'F');
          doc.text(images[index].title, xPos + imgWidth/2, startY + imgHeight + 9, { align: 'center' });
          doc.setTextColor(0, 0, 0);
        }
      });
    } else {
      // Single image submission - use current canvas
    const canvas = canvasRef.current;
    if (canvas) {
        const imageData = canvas.toDataURL('image/jpeg', 0.7);
        const imgWidth = 160;
        const imgHeight = 100;
      
      // Add the annotated image
        try {
          doc.addImage(imageData, 'JPEG', 20, 75, imgWidth, imgHeight);
        } catch (error) {
          console.error('Error adding single image to PDF:', error);
        }
      }
    }
    
    // Legend/Color coding - position after images and labels
    const legendStartY = images.length > 1 ? 140 : 185;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    
    let legendX = 10;
    Object.entries(annotationTypes).forEach(([key, value], index) => {
      if (index % 4 === 0 && index > 0) {
        legendX = 10;
      }
      
      // Draw color box - convert hex to RGB
      const hexColor = value.color.substring(1); // Remove #
      const r = parseInt(hexColor.substring(0, 2), 16);
      const g = parseInt(hexColor.substring(2, 4), 16);  
      const b = parseInt(hexColor.substring(4, 6), 16);
      doc.setFillColor(r, g, b);
      doc.rect(legendX, legendStartY + Math.floor(index / 4) * 8, 4, 4, 'F');
      
      // Add label
      doc.setTextColor(0, 0, 0);
      doc.text(value.label, legendX + 6, legendStartY + Math.floor(index / 4) * 8 + 3);
      
      legendX += 45;
    });
    
    // Treatment Recommendations (Only clinician-entered notes; no hardcoded defaults)
    let recY = legendStartY + 35;
    const typedNotesEntries = Object.entries(annotationNotes || {}).filter(([key, val]) => !!val && val.trim().length > 0);
    if (typedNotesEntries.length > 0) {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text('TREATMENT RECOMMENDATIONS:', 10, legendStartY + 25);
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0, 0, 0);
      
      typedNotesEntries.forEach(([annotationType, note]) => {
        const info = annotationTypes[annotationType];
        if (!info) return;
        const hex = info.color.substring(1);
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        doc.setFillColor(r, g, b);
        doc.rect(10, recY, 4, 4, 'F');
        const bulletText = `• ${info.label}: ${note}`;
        const lines = doc.splitTextToSize(bulletText, 180);
        lines.forEach((line, idx) => {
          doc.text(line, 15, recY + 3 + (idx * 4));
        });
        recY += Math.max(8, lines.length * 4 + 2);
      });
    }

    // Add general custom notes if available - use current state, not saved data
    if (customNotes && customNotes.trim()) {
      // Add some spacing
      recY += 8;
      
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text('ADDITIONAL OBSERVATIONS:', 10, recY);
      recY += 8;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const customNotesLines = doc.splitTextToSize(customNotes, 180);
      
      customNotesLines.forEach((line, lineIndex) => {
        doc.text(line, 10, recY + (lineIndex * 4));
      });
      
      recY += customNotesLines.length * 4 + 4;
    }
    
    // Get PDF as base64 string
    const pdfBase64 = doc.output('datauristring');
    
    // Save the PDF locally for user
    doc.save(`oralvis_report_${selectedSubmission._id}.pdf`);
    
    // Save annotations, images, and PDF to backend/S3
    await saveAnnotations(pdfBase64);
  };

  const saveAnnotations = async (pdfBase64) => {
    try {
      const token = localStorage.getItem('token');
      const config = {
        headers: { 'x-auth-token': token },
      };
      
      // Get the annotated image data with reduced quality to manage payload size
      const canvas = canvasRef.current;
      const annotatedImageData = canvas.toDataURL('image/jpeg', 0.8);
      
      const currentImage = getCurrentImage();
      const images = getSubmissionImages(selectedSubmission);
      
      let updateData;
      
      if (images.length > 1) {
        // Multi-image format - save annotations for specific image
        // Stage the current image first
        stageCurrentImage();

        // Merge server state + all staged images so all three are saved together
        const mapByLabel = {};
        (selectedSubmission.annotatedImages || []).forEach(ai => { mapByLabel[ai.label] = ai; });
        Object.keys(stagedAnnotatedImages).forEach(label => {
          mapByLabel[label] = {
            url: stagedAnnotatedImages[label].url || mapByLabel[label]?.url || annotatedImageData,
            label,
            annotations: stagedAnnotatedImages[label].annotations || mapByLabel[label]?.annotations || []
          };
        });
        // Ensure current image label is included even if not staged for some reason
        const currLabel = currentImage.label;
        mapByLabel[currLabel] = {
          url: stagedAnnotatedImages[currLabel]?.url || annotatedImageData,
          label: currLabel,
          annotations: stagedAnnotatedImages[currLabel]?.annotations || annotations
        };

        const updatedAnnotatedImages = Object.values(mapByLabel);

        updateData = {
          annotatedImages: updatedAnnotatedImages,
          status: pdfBase64 ? 'reported' : 'annotated',
          // Keep backward compatibility - use first annotated image
          annotatedImage: updatedAnnotatedImages[0]?.url || annotatedImageData,
          annotations: updatedAnnotatedImages[0]?.annotations || [],
          customNotes: customNotes,
          annotationNotes: annotationNotes
        };
      } else {
        // Single image format (backward compatibility)
        updateData = {
        annotations: annotations,
          status: pdfBase64 ? 'reported' : 'annotated',
          annotatedImage: annotatedImageData,
          customNotes: customNotes,
          annotationNotes: annotationNotes
        };
      }

      // Add PDF data if provided
      if (pdfBase64) {
        updateData.reportPdf = pdfBase64;
      }
      
      const response = await axios.put(`http://localhost:5000/api/submissions/${selectedSubmission._id}`, updateData, config);
      
      // Update local state with the response data
      setSubmissions(prev => prev.map(sub => 
        sub._id === selectedSubmission._id 
          ? response.data
          : sub
      ));
      
      // Update selected submission with new data
      setSelectedSubmission(response.data);
      
      if (pdfBase64) {
        alert('Report generated, PDF uploaded to S3, and annotations saved successfully!');
      } else {
        alert(`Annotations saved successfully for ${currentImage.title}!`);
      }
    } catch (err) {
      console.error('Failed to save annotations:', err);
      alert('Failed to save annotations. Please try again.');
    }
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
              {showAnnotationSection ? (
                <div className="flex items-center space-x-4">
                  <button
                    onClick={handleBackToSubmissions}
                    className="text-indigo-600 hover:text-indigo-800 flex items-center space-x-2 text-sm font-medium"
                  >
                    <span>←</span>
                    <span>Back to Submissions</span>
                  </button>
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">Image Annotation</h1>
                    <p className="text-sm text-gray-600">Review and annotate patient submission</p>
                  </div>
                </div>
              ) : (
                <div>
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="text-sm text-gray-600">Review and annotate patient submissions</p>
                </div>
              )}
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

      {!showAnnotationSection && (
        <>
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
                {submissions.filter(s => s.status === 'reported').length}
              </div>
              <div className="text-sm text-gray-600">Reports Generated</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <div className="text-2xl font-bold text-orange-600">
                {submissions.filter(s => s.status === 'uploaded').length}
              </div>
              <div className="text-sm text-gray-600">Pending Review</div>
            </div>
          </div>
        </div>
      </div>

          {/* Main Content - Submissions List */}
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
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 justify-center">
            {submissions.map((submission, index) => (
              <div
                key={submission._id}
                className={`${
                  index % 2 === 0 ? 'bg-white' : 'bg-blue-50'
                } p-6 rounded-2xl shadow-md border-2 ${
                  index % 2 === 0 ? 'border-gray-200 hover:border-indigo-300' : 'border-blue-200 hover:border-indigo-400'
                } cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2 mx-auto`}
                style={{ width: '540px' }}
                onClick={() => handleSelectSubmission(submission)}
              >
                {/* Status and Date Header */}
                <div className="flex justify-between items-start mb-6">
                  <span className={`text-xs font-semibold px-4 py-2 rounded-full ${
                    submission.status === 'reported' 
                      ? 'bg-green-100 text-green-700 border-2 border-green-200' 
                      : submission.status === 'annotated'
                      ? 'bg-blue-100 text-blue-700 border-2 border-blue-200'
                      : 'bg-orange-100 text-orange-700 border-2 border-orange-200'
                  }`}>
                    {submission.status === 'reported' ? '✅ Report Ready' : 
                     submission.status === 'annotated' ? '🔍 Reviewed' : '⏳ Pending'}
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

                    {/* Image Section - Show Multiple Images */}
                <div className="relative group mb-6">
                  <div className="bg-gray-100 p-2 rounded-xl">
                        {(() => {
                          const images = getSubmissionImages(submission);
                          
                          if (images.length === 1) {
                            // Single image display
                            return (
                    <div 
                      className="rounded-lg overflow-hidden border border-gray-300 bg-white mx-auto"
                      style={{ width: '500px', height: '300px' }}
                    >
                    <img
                                  src={images[0].url}
                                  alt={images[0].title}
                        className="w-full h-full object-cover"
                        style={{ width: '500px', height: '300px' }}
                    />
                    </div>
                            );
                          } else if (images.length > 1) {
                            // Multiple images display
                            return (
                              <div className="grid grid-cols-3 gap-2" style={{ width: '500px' }}>
                                {images.map((img, index) => (
                                  <div key={index} className="relative">
                                    <div 
                                      className="rounded-lg overflow-hidden border border-gray-300 bg-white"
                                      style={{ height: '140px' }}
                                    >
                                      <img
                                        src={img.url}
                                        alt={img.title}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <p className="text-xs text-center mt-1 text-gray-600">{img.title}</p>
                                  </div>
                                ))}
                              </div>
                            );
                          } else {
                            return (
                              <div 
                                className="rounded-lg border border-gray-300 bg-gray-200 mx-auto flex items-center justify-center"
                                style={{ width: '500px', height: '300px' }}
                              >
                                <p className="text-gray-500">No images available</p>
                              </div>
                            );
                          }
                        })()}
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
        </>
      )}

      {/* Annotation Section */}
      {showAnnotationSection && selectedSubmission && (
        <main className="max-w-7xl mx-auto py-8 px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column - Patient Info */}
            <div className="lg:col-span-1">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Patient Information</h3>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-600">Name:</span>
                    <p className="text-gray-900">{selectedSubmission.name}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Email:</span>
                    <p className="text-gray-900">{selectedSubmission.email}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Details:</span>
                    <p className="text-gray-900 text-sm">{selectedSubmission.details}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Status:</span>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full ml-2 ${
                      selectedSubmission.status === 'reported' 
                        ? 'bg-green-100 text-green-700' 
                        : selectedSubmission.status === 'annotated'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-orange-100 text-orange-700'
                    }`}>
                      {selectedSubmission.status === 'reported' ? '✅ Report Ready' : 
                       selectedSubmission.status === 'annotated' ? '🔍 Reviewed' : '⏳ Pending'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Image Selector (for multi-image submissions) */}
              {(() => {
                const images = getSubmissionImages(selectedSubmission);
                if (images.length > 1) {
                  return (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-4">Select Image to Annotate</h3>
                      <div className="grid grid-cols-1 gap-3">
                        {images.map((img, index) => (
                          <button
                            key={index}
                            onClick={() => {
                              // Stage current before switching
                              stageCurrentImage();
                              setSelectedImageIndex(index);
                              // Load annotations for this image
                              const imageAnnotations = selectedSubmission.annotatedImages?.find(aImg => 
                                aImg.label === img.label
                              )?.annotations || [];
                              setAnnotations(imageAnnotations);
                              
                              // Notes are global for the submission, not per image, so keep current notes
                              // This allows admin to write notes while looking at different images
                            }}
                            className={`flex items-center space-x-3 p-3 rounded-lg border-2 transition-all ${
                              selectedImageIndex === index
                                ? 'border-indigo-500 bg-indigo-50'
                                : 'border-gray-200 hover:border-indigo-300 bg-white'
                            }`}
                          >
                            <div className="flex-shrink-0">
                              <img
                                src={img.url}
                                alt={img.title}
                                className="w-16 h-16 object-cover rounded border"
                              />
                            </div>
                            <div className="flex-1 text-left">
                              <p className="font-semibold text-gray-800">{img.title}</p>
                              <p className="text-sm text-gray-600">
                                {selectedSubmission.annotatedImages?.find(aImg => aImg.label === img.label)?.annotations?.length || 0} annotations
                              </p>
                            </div>
                            {selectedImageIndex === index && (
                              <span className="text-indigo-600">✓</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Annotation Tools */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Annotation Tools</h3>
                
                {/* Tool Selection */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Drawing Tool</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['rectangle', 'circle', 'freehand'].map((tool) => (
                      <button
                        key={tool}
                        onClick={() => setCurrentTool(tool)}
                        className={`p-2 text-xs font-medium rounded-lg border-2 transition-all ${
                          currentTool === tool
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300'
                        }`}
                      >
                        {tool === 'rectangle' ? '⬛' : tool === 'circle' ? '⭕' : '✏️'} {tool}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Annotation Type Selection */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Annotation Type</label>
                  <div className="space-y-2">
                    {Object.entries(annotationTypes).map(([key, value]) => (
                      <button
                        key={key}
                        onClick={() => setCurrentAnnotationType(key)}
                        className={`w-full p-2 text-xs font-medium rounded-lg border-2 transition-all text-left flex items-center space-x-2 ${
                          currentAnnotationType === key
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300'
                        }`}
        >
          <div 
                          className="w-4 h-4 rounded"
                          style={{ backgroundColor: value.color }}
                        ></div>
                        <span>{value.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Custom Notes Section */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">📝 Custom Notes & Recommendations</h3>
                
                {/* Overall Notes */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">General Observations & Recommendations</label>
                  <textarea
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    rows={4}
                    placeholder="Write your professional observations, diagnosis, and treatment recommendations for this patient..."
                  />
                </div>

                {/* Annotation-specific Notes */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Specific Issue Notes</label>
                  {Object.entries(annotationTypes).map(([key, value]) => (
                    <div key={key} className="mb-3">
                      <div className="flex items-center space-x-2 mb-1">
                        <div 
                          className="w-3 h-3 rounded"
                          style={{ backgroundColor: value.color }}
                        ></div>
                        <label className="text-sm font-medium text-gray-700">{value.label}</label>
                      </div>
                      <textarea
                        value={annotationNotes[key] || ''}
                        onChange={(e) => setAnnotationNotes({
                          ...annotationNotes,
                          [key]: e.target.value
                        })}
                        className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-1 focus:ring-indigo-500"
                        rows={2}
                        placeholder={`Custom notes for ${value.label.toLowerCase()}...`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Actions</h3>
                <div className="space-y-3">
                  <button
                    onClick={() => saveAnnotations()}
                    className="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-700 transition duration-200"
                  >
                    💾 Save Annotations & Notes
                  </button>
              <button
                    onClick={handleGeneratePdf}
                    className="w-full bg-green-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-700 transition duration-200"
                  >
                    📄 Generate Report
                  </button>
                  <button
                    onClick={() => {
                      setAnnotations([]);
                      setCustomNotes('');
                      setAnnotationNotes({});
                    }}
                    className="w-full bg-gray-500 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 transition duration-200"
                  >
                    🗑️ Clear All
              </button>
                </div>
            </div>
          </div>
        
            {/* Right Column - Canvas */}
            <div className="lg:col-span-2">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">Image Annotation Canvas</h3>
                  {(() => {
                    const currentImage = getCurrentImage();
                    return currentImage ? (
                      <span className="text-sm bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full font-medium">
                        {currentImage.title}
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="flex justify-center">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={400}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    className="border-2 border-gray-300 rounded-lg cursor-crosshair bg-gray-50"
                    style={{ maxWidth: '100%', height: 'auto' }}
                  />
                </div>
                
                {/* Canvas Instructions */}
                <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-800">
                    <strong>Instructions:</strong> Select a tool and annotation type, then draw on the image above. 
                    Use rectangle/circle for areas, freehand for precise marking.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};

export default AdminDashboard;
