const { TagDal } = require('../src/dal');
const { uploadFileToS3 } = require('../src/utils/s3BucketConfig');

async function fetchImage(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
  
    const contentType = response.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
  
    const file = {
      buffer,
      originalname: url.split("/").pop(), // Extract filename from URL
      mimetype: contentType,
    };
  
    return file;
}
const wikimediaImages = async (params) => {
  try {
    const { client } = params;
    const query = `select id, images_url->>'rationaleUrl' AS rationale_url from tag where images_url->>'rationaleUrl'  like '%wikimedia%'`;
    const queryExec = await client.query(query);
    const questions = queryExec.rows;

    const size = questions.length;
    for (let indx = 0; indx < size; indx++ ) {
      try {
        const file = await fetchImage(questions[indx].rationale_url?.trim());
        const updatedUrl = await uploadFileToS3(file);
 
        if(updatedUrl){
            await TagDal.updateJSONById(questions[indx].id, [
                {
                    column: 'images_url',
                    nested: 'rationaleUrl',
                    value: updatedUrl.trim(),
                },
            ]);
        }
      } catch (error) {
        console.error(`Error Seeding wikimedia Images:`, error);
      }
      
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { wikimediaImages };
