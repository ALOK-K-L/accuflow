'use server'

import { prisma } from '@/lib/prisma'

export async function getChurchHierarchy() {
  try {
    // Fetch all Foranes and include their nested child Parishes automatically!
    const hierarchy = await prisma.forane.findMany({
      include: {
        parishes: true,
      },
      orderBy: {
        name: 'asc',
      },
    })
    
    return { success: true, data: hierarchy }
  } catch (error) {
    console.error('Failed to fetch church hierarchy:', error)
    return { success: false, error: 'Database query failed' }
  }
}