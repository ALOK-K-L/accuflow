// prisma/seed.ts
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

// Initialize the Postgres Pool and Adapter for Prisma
const connectionString = process.env.DATABASE_URL || "postgresql://diocese_admin:secure_local_password@localhost:5432/accuflow?schema=public";
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Clean the database (Reverse order to avoid foreign key constraints)
  await prisma.expense.deleteMany();
  await prisma.income.deleteMany();
  await prisma.user.deleteMany();
  await prisma.substation.deleteMany();
  await prisma.parish.deleteMany();
  await prisma.forane.deleteMany();
  await prisma.archdiocese.deleteMany();

  console.log('🧹 Cleaned existing database.');

  const defaultPassword = await bcrypt.hash('password123', 10);

  // 2. Create Master Admin
  await prisma.user.create({
    data: {
      name: 'System Administrator',
      email: 'admin@accuflow.com',
      passwordHash: defaultPassword,
      role: Role.ADMIN,
    },
  });

  // 3. Create Basic 5-Tier Hierarchy
  const archdiocese = await prisma.archdiocese.create({
    data: { name: 'Latin Archdiocese of Trivandrum' },
  });

  const forane = await prisma.forane.create({
    data: { name: 'Kazhakkoottam Forane', archdioceseId: archdiocese.id },
  });

  const parish = await prisma.parish.create({
    data: { name: 'St. Marys Church', foraneId: forane.id, address: 'Kazhakkoottam' },
  });

  const substation = await prisma.substation.create({
    data: { name: 'St. George Mission', parishId: parish.id },
  });

  console.log('🏛️ Hierarchy built successfully.');

  // 4. Create a Parish Priest Account
  await prisma.user.create({
    data: {
      name: 'Fr. Thomas',
      email: 'parish@accuflow.com',
      passwordHash: defaultPassword,
      role: Role.PARISH_ADMIN,
      parishId: parish.id,
    },
  });

  console.log('👤 Role-based users created.');

  // 5. Inject Excel-Ready Financial Dummy Data
  const demoGroupId = "demo-bulk-001";

  await prisma.income.create({
    data: {
      groupId: demoGroupId,
      financialYear: '2025-26',
      category: 'Sunday Collection', 
      amount: 15000.50,
      date: new Date(),
      description: 'First Sunday of the month',
      voucherNumber: 'VCH-001',
      transactionMode: 'Cash',      
      status: 'SUBMITTED',          
      parishId: parish.id,
    },
  });

  await prisma.expense.create({
    data: {
      groupId: demoGroupId,
      financialYear: '2025-26',
      category: 'Electricity & Water',
      amount: 4500.00,
      date: new Date(),
      description: 'KSEB monthly payment',
      voucherNumber: 'VCH-001',
      transactionMode: 'Bank Transfer', 
      status: 'SUBMITTED',              
      parishId: parish.id,
    },
  });

  console.log('💰 Dummy financial ledger seeded successfully.');
  console.log('-----------------------------------');
  console.log(`👑 Admin Email:  admin@accuflow.com`);
  console.log(`⛪ Parish Email: parish@accuflow.com`);
  console.log(`🔑 Password:     password123`);
  console.log('-----------------------------------');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });