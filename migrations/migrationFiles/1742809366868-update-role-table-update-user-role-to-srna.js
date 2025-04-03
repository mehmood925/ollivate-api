const { CONSTANTS } = require("../../src/constant/constant")

module.exports = {
    up: `
      DO $$
      BEGIN
          -- Replace 'user' with 'srna' in the role table
          UPDATE "role" 
          SET title = '${CONSTANTS.ROLE_SRNA}' 
          WHERE title = '${CONSTANTS.ROLE_USER}';
      END $$;
    `,

    down: `
      -- No rollback action needed
      DO $$ 
      BEGIN 
          -- Intentionally left blank 
      END $$;
    `,
};