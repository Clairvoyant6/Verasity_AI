import "dotenv/config";
//import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from "@prisma/adapter-pg";
declare global {
    // allow global `var` declarations
    // eslint-disable-next-line no-var
    var prisma: PrismaClient | undefined;
}
const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
});

export const prisma =
    global.prisma ||
    new PrismaClient({
        log: ['query'],
        adapter
    });

if (process.env.NODE_ENV !== 'production') global.prisma = prisma;
