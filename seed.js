const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Country = require('./models/Country');
const Company = require('./models/Company');

dotenv.config();

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB Connected for seeding...');

    // 1. Create Super Admin
    let superAdmin = await User.findOne({ email: 'admin@geoestate.com' });
    if (!superAdmin) {
      superAdmin = await User.create({
        name: 'Super Admin',
        email: 'admin@geoestate.com',
        password: 'Admin@123',
        role: 'super_admin',
      });
      console.log('Default super_admin created:');
      console.log('  Email: admin@geoestate.com');
      console.log('  Password: Admin@123');
    } else {
      console.log('Super admin already exists. Skipping.');
    }

    // 2. Seed Countries
    const countriesData = [
      { name: 'India', code: 'IN', currency: 'INR', timezone: 'Asia/Kolkata' },
      { name: 'United States', code: 'US', currency: 'USD', timezone: 'America/New_York' },
      { name: 'United Arab Emirates', code: 'AE', currency: 'AED', timezone: 'Asia/Dubai' },
    ];

    const seededCountries = [];
    for (const c of countriesData) {
      let country = await Country.findOne({ code: c.code });
      if (!country) {
        country = await Country.create({ ...c, createdBy: superAdmin._id });
        console.log(`Country created: ${country.name} (${country.code})`);
      } else {
        console.log(`Country already exists: ${country.name}. Skipping.`);
      }
      seededCountries.push(country);
    }

    // 3. Seed a default Company
    let company = await Company.findOne({ name: 'GeoEstate Realty' });
    if (!company) {
      company = await Company.create({
        name: 'GeoEstate Realty',
        email: 'info@geoestate.com',
        description: 'Default real estate company',
        countries: seededCountries.map((c) => c._id),
        createdBy: superAdmin._id,
      });
      console.log(`Company created: ${company.name}`);
    } else {
      console.log('Default company already exists. Skipping.');
    }

    // 4. Seed Admin user
    let adminUser = await User.findOne({ email: 'manager@geoestate.com' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Ravi Kumar',
        email: 'manager@geoestate.com',
        password: 'Manager@123',
        role: 'admin',
        company: company._id,
        countries: [seededCountries[0]._id], // India
      });
      console.log('Admin user created:');
      console.log('  Email: manager@geoestate.com');
      console.log('  Password: Manager@123');
    } else {
      console.log('Admin user already exists. Skipping.');
    }

    // 5. Seed Sales person
    let salesUser = await User.findOne({ email: 'sales@geoestate.com' });
    if (!salesUser) {
      salesUser = await User.create({
        name: 'Priya Sharma',
        email: 'sales@geoestate.com',
        password: 'Sales@123',
        role: 'sales',
        company: company._id,
        countries: [seededCountries[0]._id], // India
      });
      console.log('Sales user created:');
      console.log('  Email: sales@geoestate.com');
      console.log('  Password: Sales@123');
    } else {
      console.log('Sales user already exists. Skipping.');
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

seedDatabase();
