const express = require('express');
const path = require('path');
const multer = require('multer');
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Setup multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'public/uploads'));
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Storage for pet data
let petDatabase = {};
let petCounter = 1000;

// Routes
app.get('/', (req, res) => {
    res.render('home');
});

app.get('/order', (req, res) => {
    res.render('order-form');
});

// API endpoint to create a pet order
app.post('/api/orders/create', upload.single('petPhoto'), (req, res) => {
    try {
        const { petName, ownerName, phone, email, medicalInfo } = req.body;

        // Validation
        if (!petName || !ownerName || !phone || !email) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }

        // Generate unique pet ID
        const petId = `pet_${petCounter++}`;

        // Get photo URL
        let photoURL = 'https://via.placeholder.com/300?text=' + encodeURIComponent(petName);
        if (req.file) {
            photoURL = `/uploads/${req.file.filename}`;
        }

        // Store pet data
        petDatabase[petId] = {
            id: petId,
            name: petName,
            ownerName: ownerName,
            phone: phone,
            email: email,
            medicalInfo: medicalInfo || 'No medical information provided',
            photoURL: photoURL,
            createdAt: new Date().toISOString(),
            recoveryUrl: `${process.env.RAILWAY_PUBLIC_DOMAIN || 'http://localhost:3000'}/pets/${petId}`
        };

        console.log(`✅ Pet registered: ${petId} - ${petName}`);

        // Return success response
        return res.json({
            success: true,
            message: 'Pet registration successful!',
            petId: petId,
            recoveryUrl: petDatabase[petId].recoveryUrl
        });

    } catch (error) {
        console.error('Error creating order:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// API endpoint to retrieve pet information by ID
app.get('/api/pets/:petId', (req, res) => {
    const { petId } = req.params;
    
    if (petDatabase[petId]) {
        return res.json({
            success: true,
            data: petDatabase[petId]
        });
    } else {
        return res.status(404).json({
            success: false,
            message: 'Pet not found'
        });
    }
});

// Web route to view pet recovery page
app.get('/pets/:petId', (req, res) => {
    const { petId } = req.params;
    
    if (petDatabase[petId]) {
        res.render('pet-detail', { pet: petDatabase[petId] });
    } else {
        res.status(404).send('Pet not found');
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: err.message
    });
});

// Start server - THIS IS THE CRITICAL PART!
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 TAPnFlow Server Running!`);
    console.log(`📍 http://localhost:${PORT}`);
    console.log(`✅ Server is ready to accept connections...`);
});
