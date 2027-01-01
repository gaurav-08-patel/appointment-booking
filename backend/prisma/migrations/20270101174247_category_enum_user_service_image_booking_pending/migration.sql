/*
  Warnings:

  - The `category` column on the `ProviderProfile` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "ProviderCategory" AS ENUM ('HAIR_BEAUTY', 'DENTAL', 'HEALTH', 'WELLNESS', 'FITNESS', 'PET_CARE', 'EDUCATION', 'HOME_SERVICES', 'AUTOMOTIVE', 'LEGAL_FINANCE', 'PHOTOGRAPHY', 'EVENTS', 'KIDS_FAMILY', 'OTHER');

-- AlterTable
ALTER TABLE "Booking" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "ProviderProfile" DROP COLUMN "category",
ADD COLUMN     "category" "ProviderCategory";

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "city" TEXT,
ADD COLUMN     "imageUrl" TEXT;
