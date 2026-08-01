-- AlterTable
ALTER TABLE "businesses" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'AUD',
ADD COLUMN     "gst_rate" DECIMAL(5,4) NOT NULL DEFAULT 0.1,
ADD COLUMN     "gst_registered" BOOLEAN NOT NULL DEFAULT true;
