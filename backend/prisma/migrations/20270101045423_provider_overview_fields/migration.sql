-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN     "addressLine" TEXT,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "credentials" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "experienceYears" INTEGER,
ADD COLUMN     "headline" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pincode" TEXT,
ADD COLUMN     "state" TEXT;
