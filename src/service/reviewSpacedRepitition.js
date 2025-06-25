const { CONSTANTS } = require("../constant/constant");
const { UserNotesDal } = require("../dal/userNotes");
const { UserStarredDal } = require("../dal/userStarred");


class ReviewSpacedRepititionService {
    static async processReviewSpacedRepetitionQuestions({ userId, questions }) {
        return await Promise.all(
            questions.map(async (question) => {
                const [starredData, questionNotes] = await Promise.all([
                    UserStarredDal.getByUserIdAndTagId({
                        user_id: userId,
                        tag_id: question.question_id,
                        role: CONSTANTS.ROLE_SRNA
                    }),
                    UserNotesDal.getByUserIdAndTagId({
                        user_id: userId,
                        tag_id: question.question_id,
                        role: CONSTANTS.ROLE_SRNA
                    }),
                ]);

                return {
                    questionId: question.question_id,
                    questionTitle: question.question_title,
                    reference: question.reference,
                    questionType: question.question_type,
                    statement: question.statement,
                    icon: question.icon,
                    hintUrl: question.hint_url,
                    rationaleUrl: question.rationale_url,
                    metadataStatus: question.metadata_status,
                    hint: question.hint,
                    rational: question.rational,
                    options: question.options,
                    questionImage: question.icon,
                    questionVersion: question.question_version,
                    isStarred: !!starredData,
                    notes: questionNotes || [],
                    isAttempted: false,
                    isAttemptedCorrect: false,
                    xp_achieved: 0
                };
            })
        );
    }
}
module.exports = { ReviewSpacedRepititionService };