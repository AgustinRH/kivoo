import { Prisma, PrismaClient } from "@prisma/client";
import { ApiError } from "@/server/http";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function mapPrismaError(error: unknown): unknown {
  if (error instanceof ApiError) return error;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return new ApiError(409, "Ya existe un registro con esos datos", "CONFLICT");
    }
    if (error.code === "P2025") {
      return new ApiError(404, "No encontrado", "NOT_FOUND");
    }
    if (error.code === "P2003") {
      return new ApiError(400, "La referencia no es válida", "INVALID_REFERENCE");
    }
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return new ApiError(503, "No se pudo conectar con la base de datos", "DB_UNAVAILABLE");
  }
  return error;
}

export async function db<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw mapPrismaError(error);
  }
}
