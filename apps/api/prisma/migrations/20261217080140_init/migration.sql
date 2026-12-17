-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('PENDING', 'QUOTED', 'CLOSED');

-- CreateTable
CREATE TABLE "inquiries" (
    "id" SERIAL NOT NULL,
    "product_name" TEXT NOT NULL,
    "spec" TEXT,
    "quantity" INTEGER,
    "contact" TEXT,
    "remark" TEXT,
    "price" DECIMAL(12,2),
    "quote_note" TEXT,
    "status" "InquiryStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);
