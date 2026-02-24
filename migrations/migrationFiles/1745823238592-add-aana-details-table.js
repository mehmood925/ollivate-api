module.exports = {
    up: `
      CREATE TABLE IF NOT EXISTS "aana_details" (
        "id" SERIAL PRIMARY KEY,
        "topic_id" INT NOT NULL,
        "course_id" INT NOT NULL,
        "class_id" INT NOT NULL,
        "course_start_date" DATE NOT NULL,
        "course_end_date" DATE NOT NULL,
        "max_ce_credits" INT NOT NULL,
        "ap_record_id" INT NOT NULL,
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
  
        CONSTRAINT "fk_aana_details_topic"
          FOREIGN KEY ("topic_id")
          REFERENCES "crna_tag"("id")
          ON DELETE CASCADE
          ON UPDATE CASCADE,
  
        CONSTRAINT "uq_aana_details_topic_course_class" 
          UNIQUE ("topic_id", "course_id", "class_id")
      );
    `,
    down: `
      DROP TABLE IF EXISTS "aana_details";
    `,
  };
  