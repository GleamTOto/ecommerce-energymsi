ALTER TABLE "orders"
  ALTER COLUMN "userId" DROP NOT NULL,
  ALTER COLUMN "addressId" DROP NOT NULL,
  ADD COLUMN "guestName" TEXT,
  ADD COLUMN "guestEmail" TEXT,
  ADD COLUMN "guestPhone" TEXT,
  ADD COLUMN "guestAddress" TEXT,
  ADD COLUMN "guestCity" TEXT,
  ADD COLUMN "guestState" TEXT,
  ADD COLUMN "guestZipCode" TEXT,
  ADD COLUMN "guestAccessTokenHash" TEXT;

CREATE UNIQUE INDEX "orders_guestAccessTokenHash_key" ON "orders"("guestAccessTokenHash");
