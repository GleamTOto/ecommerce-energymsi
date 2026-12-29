ALTER TABLE "orders"
  ADD COLUMN "paymentStatus" TEXT,
  ADD COLUMN "boldPaymentLink" TEXT,
  ADD COLUMN "boldPaymentId" TEXT,
  ADD COLUMN "boldPaymentAmount" DECIMAL(12,2),
  ADD COLUMN "boldPaymentCurrency" TEXT;

CREATE UNIQUE INDEX "orders_boldPaymentLink_key" ON "orders"("boldPaymentLink");
