const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

const seedUsers = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB Connected...');

    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users...');

    // Create admin user
    const adminUser = new User({
      email: 'admin@oralvis.com',
      password: 'admin123',
      role: 'admin'
    });
    await adminUser.save();
    console.log('Admin user created: admin@oralvis.com / admin123');

    // Create patient user
    const patientUser = new User({
      email: 'patient@oralvis.com',
      password: 'patient123',
      role: 'patient'
    });
    await patientUser.save();
    console.log('Patient user created: patient@oralvis.com / patient123');

    console.log('Demo users created successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedUsers();
