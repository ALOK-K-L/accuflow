import { PrismaClient, Role, EntryStatus, IncomeCategory, ExpenseCategory } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

// 1. Setup the connection and Driver Adapter
const connectionString = process.env.DATABASE_URL || "postgresql://diocese_admin:secure_local_password@localhost:5432/accuflow?schema=public"
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('🌱 Starting database seed...')

  // 1. Wipe existing data
  await prisma.user.deleteMany()
  await prisma.income.deleteMany()
  await prisma.expense.deleteMany()
  await prisma.substation.deleteMany()
  await prisma.parish.deleteMany()
  await prisma.forane.deleteMany()
  await prisma.archdiocese.deleteMany()

  console.log('🧹 Cleaned existing database.')

  const defaultPassword = await bcrypt.hash('password123', 10)

  // 2. CREATE THE MASTER ADMIN
  await prisma.user.create({
    data: {
      name: 'System Admin',
      email: 'admin@accuflow.com',
      passwordHash: defaultPassword,
      role: Role.ADMIN,
    },
  })

  // 3. BUILD THE HIERARCHY
  const archdiocese = await prisma.archdiocese.create({
    data: {
      name: 'Latin Archdiocese of Trivandrum',
      foranes: {
        create: [
          {
            name: 'Thiruvananthapuram Forane',
            parishes: {
              create: [
                {
                  name: 'St. Joseph\'s Metropolitan Cathedral',
                  address: 'Palayam, Thiruvananthapuram',
                  substations: {
                    create: [
                      { name: 'St. Peter\'s Chapel, Vanchiyoor' }
                    ]
                  }
                },
                {
                  name: 'St. Mary\'s Church, Pettah',
                  address: 'Pettah, Thiruvananthapuram',
                }
              ]
            }
          },
          {
            name: 'Kazhakkoottam Forane',
            parishes: {
              create: [
                {
                  name: 'St. Sebastian\'s Church',
                  address: 'Kazhakkoottam',
                }
              ]
            }
          }
        ]
      }
    },
    include: {
      foranes: {
        include: {
          parishes: {
            include: { substations: true }
          }
        }
      }
    }
  })

  console.log('🏛️ Hierarchy built successfully.')

  const tvmForane = archdiocese.foranes.find(f => f.name === 'Thiruvananthapuram Forane')!
  const stJosephs = tvmForane.parishes.find(p => p.name === 'St. Joseph\'s Metropolitan Cathedral')!
  const stPeters = stJosephs.substations[0]!

  // 4. CREATE ROLE-BASED USERS
  await prisma.user.createMany({
    data: [
      {
        name: 'Archdiocese Bishop',
        email: 'archdiocese@accuflow.com',
        passwordHash: defaultPassword,
        role: Role.ARCHDIOCESE_ADMIN,
        archdioceseId: archdiocese.id,
      },
      {
        name: 'TVM Forane Vicar',
        email: 'tvm@accuflow.com',
        passwordHash: defaultPassword,
        role: Role.FORANE_ADMIN,
        foraneId: tvmForane.id,
      },
      {
        name: 'St. Joseph Parish Priest',
        email: 'stjoseph@accuflow.com',
        passwordHash: defaultPassword,
        role: Role.PARISH_ADMIN,
        parishId: stJosephs.id,
      },
      {
        name: 'St. Peter Substation Lead',
        email: 'stpeter@accuflow.com',
        passwordHash: defaultPassword,
        role: Role.SUBSTATION_ADMIN,
        substationId: stPeters.id,
      }
    ]
  })

  console.log('👤 Role-based users created.')

  // 5. INJECT FINANCIAL DATA
  await prisma.income.create({
    data: {
      category: IncomeCategory.OFFERINGS,
      description: 'Sunday Mass Collection',
      amount: 15000.00,
      date: new Date(),
      status: EntryStatus.SUBMITTED,
      parishId: stJosephs.id,
    }
  })

  await prisma.expense.create({
    data: {
      category: ExpenseCategory.MAINTENANCE,
      description: 'Church Roof Repair',
      amount: 45000.50,
      date: new Date(),
      paymentMode: 'Bank Transfer',
      status: EntryStatus.DRAFT,
      parishId: stJosephs.id,
    }
  })

  await prisma.income.create({
    data: {
      category: IncomeCategory.DONATIONS,
      description: 'Chapel Feast Donation',
      amount: 5000.00,
      date: new Date(),
      status: EntryStatus.SUBMITTED,
      substationId: stPeters.id,
    }
  })

  console.log('💰 Financial ledgers populated.')
  console.log('✅ Seeding complete! You can log in using any of the generated emails with password: password123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })