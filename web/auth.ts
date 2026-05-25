// web/auth.ts
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { PrismaClient } from "@prisma/client"
import { Pool } from "pg"
import { PrismaPg } from "@prisma/adapter-pg"

const connectionString = process.env.DATABASE_URL || "postgresql://diocese_admin:secure_local_password@localhost:5432/accuflow?schema=public"

const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        console.log("➡️ LOGIN ATTEMPT FOR:", credentials?.email);

        if (!credentials?.email || !credentials?.password) return null

        // 1. Find the user
        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string }
        })

        if (!user) {
          console.log("❌ ERROR: User not found in database!");
          return null
        }
        console.log("✅ SUCCESS: User found in DB!");

        // 2. Verify password
        const passwordsMatch = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        )

        if (!passwordsMatch) {
          console.log("❌ ERROR: Password does not match hash!");
          return null
        }
        console.log("✅ SUCCESS: Password matched!");

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          archdioceseId: user.archdioceseId,
          foraneId: user.foraneId,
          parishId: user.parishId,
          substationId: user.substationId
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role
        token.archdioceseId = user.archdioceseId
        token.foraneId = user.foraneId
        token.parishId = user.parishId
        token.substationId = user.substationId
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.role = token.role as any
        session.user.archdioceseId = token.archdioceseId as any
        session.user.foraneId = token.foraneId as any
        session.user.parishId = token.parishId as any
        session.user.substationId = token.substationId as any
      }
      return session
    }
  },
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  }
})