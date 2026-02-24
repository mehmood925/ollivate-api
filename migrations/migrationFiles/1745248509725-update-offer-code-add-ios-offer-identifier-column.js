module.exports = {
    up: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns WHERE table_name = 'offer_code'
          ) AND NOT EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'offer_code' AND column_name = 'ios_offer_identifier'
          ) THEN
              ALTER TABLE "offer_code" ADD COLUMN "ios_offer_identifier" VARCHAR(50);
          END IF;
      END $$;
    `,
  
    down: `
      DO $$
      BEGIN
          IF EXISTS (
              SELECT 1 FROM information_schema.columns 
              WHERE table_name = 'offer_code' AND column_name = 'ios_offer_identifier'
          ) THEN
              ALTER TABLE "offer_code" DROP COLUMN "ios_offer_identifier";
          END IF;
      END $$;
    `,
};
  